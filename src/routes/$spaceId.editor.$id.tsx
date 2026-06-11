import * as React from "react";
import { lazy, Suspense, useCallback, useEffect, useMemo, useRef, useState } from "react";
import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { Maximize2, Sparkles, Search, Replace, Layers, History as HistoryIcon, ChevronUp, ChevronDown, X, LayoutGrid, Map as MapIcon, PanelLeft, PanelRight, Type as TypeIcon, LayoutDashboard, Edit2, Home, ChevronRight, Check, MessagesSquare, Palette, Library, FileText, MoreHorizontal, RefreshCw } from "lucide-react";
import { 
  DropdownMenu, 
  DropdownMenuContent, 
  DropdownMenuItem, 
  DropdownMenuTrigger,
  DropdownMenuSeparator,
  DropdownMenuLabel,
} from "@/components/ui/dropdown-menu";
import { getCurrent, fetchLibrary, renameLibraryItem, downloadPdf, loadSource, type PdfSource } from "@/lib/pdf-store";
import {
  loadDoc, fetchDocState, saveDoc, markSaved, makeId,
  type Anno, type Bookmark, type Note, type Tool, type NoteAnno, type Version, type TextAnno,
} from "@/lib/annotation-store";
import { EditorSidebar } from "@/components/editor/EditorSidebar";
import { RibbonToolbar, type RibbonCategory } from "@/components/editor/RibbonToolbar";
import { EditorToolbar } from "@/components/editor/EditorToolbar";
import { PropertiesPanel } from "@/components/editor/PropertiesPanel";
import { TextPropertiesPanel } from "@/components/editor/TextPropertiesPanel";
import { ContextMenu, type ContextAction } from "@/components/editor/ContextMenu";
import { LayersPanel } from "@/components/editor/LayersPanel";
import { VersionHistory } from "@/components/editor/VersionHistory";
import { MiniMap } from "@/components/editor/MiniMap";
import { AiPanel } from "@/components/editor/AiPanel";
import { StickyNoteEditor } from "@/components/editor/StickyNoteEditor";
import { type SaveState } from "@/components/editor/RibbonToolbar";

import { FloatingToolPalette } from "@/components/editor/FloatingToolPalette";
import { VisualModePanel } from "@/components/editor/VisualModePanel";
import { Input } from "@/components/ui/input";
import { Dialog, DialogContent } from "@/components/ui/dialog";
import { Hint } from "@/components/ui/hint";
import { exportAnnotatedPdf } from "@/lib/pdf-export";
import { getSettings } from "@/lib/settings-store";
import { useLayout, setLayout } from "@/lib/layout-store";
import { askAI, extractPdfText } from "@/lib/ai-chat-store";
import { toast } from "sonner";
import { EditorBootLoader, PageSkeleton } from "@/components/loading";
import { useEditorMode, setEditorMode, type EditorMode } from "@/lib/editor-mode-store";
import { usePowerMode, setPowerMode } from "@/lib/power-mode-store";

import { EditorModeSwitcher } from "@/components/editor/EditorModeSwitcher";
import { ThumbnailRail } from "@/components/editor/ThumbnailRail";
import { NotesContinuousView } from "@/components/editor/NotesContinuousView";
import { GalleryView } from "@/components/editor/GalleryView";
import { useIsMobile } from "@/hooks/use-mobile";
import { useSpaceStore } from "@/lib/spaces-store";
import { SpaceIcon } from "@/components/SpaceIcon";
import { cn } from "@/lib/utils";
import { ThemeSwitcher } from "@/components/editor/ThemeSwitcher";
import { OrganizePagesModal } from "@/components/editor/modals/OrganizePagesModal";
import { SecurityModal } from "@/components/editor/modals/SecurityModal";
import { ConvertModal } from "@/components/editor/modals/ConvertModal";

const PdfPage = lazy(() => import("@/components/editor/PdfPage").then((m) => ({ default: m.PdfPage })));

type EditorSearch = { page?: number; q?: string };

export const Route = createFileRoute("/$spaceId/editor/$id")({
  validateSearch: (raw: Record<string, unknown>): EditorSearch => {
    const page = Number(raw.page);
    const q = typeof raw.q === "string" ? raw.q : undefined;
    return {
      page: Number.isFinite(page) && page > 0 ? page : undefined,
      q,
    };
  },
  head: () => ({
    meta: [
      { title: "Editor — Inkwell" },
      { name: "description", content: "Annotate, highlight, and mark up PDFs in a focused workspace." },
    ],
  }),
  component: EditorPage,
});

function EditorPage() {
  const { id, spaceId } = Route.useParams();
  const search = Route.useSearch();
  const initialSettings = getSettings();

  const [pdf, setPdf] = useState<any>(null);
  const [pdfSourceUrl, setPdfSourceUrl] = useState<string>("");
  const [pageCount, setPageCount] = useState(0);
  const [page, setPage] = useState(search.page || 1);
  const [zoom, setZoom] = useState(initialSettings.defaultZoom || 1);
  const [activeTab, setActiveTab] = useState<RibbonCategory>("EDIT");
  const [tool, setTool] = useState<Tool>("select");
  const [color, setColor] = useState("#ef4444");
  const [size, setSize] = useState(3);
  const [opacity, setOpacity] = useState(1);
  const [snap, setSnap] = useState(initialSettings.snap);
  const [focusMode, setFocusMode] = useState(false);
  const [splitView, setSplitView] = useState(false);
  const [collapsed, setCollapsed] = useState(false);
  const [docName, setDocName] = useState("Untitled.pdf");
  const [loadError, setLoadError] = useState<string | null>(null);
  const [library, setLibrary] = useState<any[]>([]);

  const [annotations, setAnnotations] = useState<Anno[]>([]);
  const [bookmarks, setBookmarks] = useState<Bookmark[]>([]);
  const [notes, setNotes] = useState<Note[]>([]);
  const [versions, setVersions] = useState<Version[]>([]);
  const [selectedIds, setSelectedIds] = useState<string[]>([]);
  const selectedId = selectedIds[0] || null;
  const setSelectedId = (id: string | null) => setSelectedIds(id ? [id] : []);

  const [searchOpen, setSearchOpen] = useState(!!search.q);
  const [searchQ, setSearchQ] = useState(search.q || "");
  const [replaceQ, setReplaceQ] = useState("");
  const [matchCount, setMatchCount] = useState(0);
  const [activeMatch, setActiveMatch] = useState(0);
  const [isAiOpen, setIsAiOpen] = useState(false);
  const [rightTab, setRightTab] = useState<"props" | "layers" | "history" | "text">("props");
  const [ctxMenu, setCtxMenu] = useState<{ x: number; y: number; annoId: string | null } | null>(null);
  const [activeNoteId, setActiveNoteId] = useState<string | null>(null);
  const [visualMode, setVisualMode] = useState(false);
  const styleClipboard = useRef<{
    color?: string;
    size?: number;
    opacity?: number;
    fontSize?: number;
    fontFamily?: string;
    fill?: string;
    fontWeight?: number;
    align?: string;
  } | null>(null);
  const layout = useLayout();
  const mode = useEditorMode();
  const powerMode = usePowerMode();
  const isMobile = useIsMobile();

  const [isSaving, setIsSaving] = useState(false);
  const [hasUnsavedChanges, setHasUnsavedChanges] = useState(false);

  // Computed Properties
  const selected = selectedId ? (annotations.find((a) => a.id === selectedId) || null) : null;
  const activeNote = activeNoteId ? (annotations.find((a) => a.id === activeNoteId) as NoteAnno | undefined) : undefined;
  const pageAnnos = useMemo(() => annotations.filter((a) => a.page === page), [annotations, page]);
  const nextPageAnnos = useMemo(() => annotations.filter((a) => a.page === page + 1), [annotations, page]);
  const saveState: SaveState = isSaving ? "saving" : hasUnsavedChanges ? "unsaved" : "saved";
  const [pageOrder, setPageOrder] = useState<number[]>([]);
  const [mobileLeftOpen, setMobileLeftOpen] = useState(false);
  const [compactRightOpen, setCompactRightOpen] = useState(false);
  const [isCompactShell, setIsCompactShell] = useState(false);
  const { spaces, currentSpaceId, setCurrentSpaceId } = useSpaceStore();
  const currentSpace = spaces.find(s => s.id === currentSpaceId);

  // Sync space ID from URL
  useEffect(() => {
    if (spaceId && spaceId !== currentSpaceId) {
      setCurrentSpaceId(spaceId);
    }
  }, [spaceId, currentSpaceId, setCurrentSpaceId]);
  const [isEditingName, setIsEditingName] = useState(false);
  const [editNameDraft, setEditNameDraft] = useState("");

  const [organizeModalOpen, setOrganizeModalOpen] = useState(false);
  const [securityModalOpen, setSecurityModalOpen] = useState(false);
  const [convertModalOpen, setConvertModalOpen] = useState(false);
  const [convertMode, setConvertMode] = useState<"word" | "image">("image");

  const pdfTextCache = useRef<string>("");
  const [aiWidth, setAiWidth] = useState(() => {
    if (typeof window !== "undefined") {
      const saved = localStorage.getItem("ai_sidebar_width");
      return saved ? parseInt(saved, 10) : 380;
    }
    return 380;
  });
  const [isAiResizing, setIsAiResizing] = useState(false);
  const [aiPrompt, setAiPrompt] = useState<string | undefined>(undefined);
  const [aiScope, setAiScope] = useState<"page" | "doc">("page");
  const [layersVisible, setLayersVisible] = useState(true);

  const editorMainRef = useRef<HTMLElement>(null);

  useEffect(() => {
    localStorage.setItem("ai_sidebar_width", aiWidth.toString());
  }, [aiWidth]);

  const startAiResize = useCallback((e: React.MouseEvent) => {
    e.preventDefault();
    setIsAiResizing(true);
  }, []);

  const resetAiWidth = useCallback(() => {
    setAiWidth(380);
  }, []);

  useEffect(() => {
    if (!isAiResizing) return;
    const handleMove = (e: MouseEvent) => {
      const newWidth = window.innerWidth - e.clientX;
      if (newWidth > 280 && newWidth < Math.min(800, window.innerWidth - 400)) {
        setAiWidth(newWidth);
      }
    };
    const handleUp = () => setIsAiResizing(false);
    window.addEventListener("mousemove", handleMove);
    window.addEventListener("mouseup", handleUp);
    return () => {
      window.removeEventListener("mousemove", handleMove);
      window.removeEventListener("mouseup", handleUp);
    };
  }, [isAiResizing]);

  const [isSidebarResizing, setIsSidebarResizing] = useState(false);
  const startSidebarResize = useCallback((e: React.MouseEvent) => {
    e.preventDefault();
    setIsSidebarResizing(true);
  }, []);

  useEffect(() => {
    if (!isSidebarResizing) return;
    const handleMove = (e: MouseEvent) => {
      const newWidth = e.clientX;
      if (newWidth >= 60 && newWidth <= 450) {
        setLayout({ sidebarWidth: newWidth });
      }
    };
    const handleUp = () => setIsSidebarResizing(false);
    window.addEventListener("mousemove", handleMove);
    window.addEventListener("mouseup", handleUp);
    return () => {
      window.removeEventListener("mousemove", handleMove);
      window.removeEventListener("mouseup", handleUp);
    };
  }, [isSidebarResizing]);

  // Reset active match index when query or page changes
  useEffect(() => { setActiveMatch(0); }, [searchQ, page]);

  // Reset pageOrder when document changes
  useEffect(() => {
    if (pageCount > 0) setPageOrder(Array.from({ length: pageCount }, (_, i) => i + 1));
  }, [pageCount, id]);


  // Undo/redo stacks
  const past = useRef<Anno[][]>([]);
  const future = useRef<Anno[][]>([]);
  const [, force] = useState(0);

  // Load PDF + saved state
  useEffect(() => {
    let cancelled = false;
    
    // Immediately clear current document state to show loading UI
    setPdf(null);
    setLoadError(null);
    setAnnotations([]);
    setBookmarks([]);
    setNotes([]);
    setVersions([]);
    
    let recent: any = null;
    const generate = async () => {
      const src = await loadSource(id);
      const { pdfjsLib } = await import("@/lib/pdfjs");
      let url: string | null = null;
      if (src?.kind === "file") url = src.objectUrl;
      else if (src?.kind === "url") url = src.url;

      // Start fetching library in the background so it doesn't block PDF rendering
      const libPromise = fetchLibrary().then(lib => {
        if (!cancelled) {
          setLibrary(lib);
          const r = lib.find(x => x.id === id);
          if (r) {
             setDocName(r.name);
             setEditNameDraft(r.name);
          }
        }
        return lib;
      });

      if (!url) {
        // We really need the url, so we must wait for lib to figure it out
        const lib = await libPromise;
        recent = lib.find((r) => r.id === id);
        if (recent?.url) url = recent.url;
      }

      const name = src?.name || recent?.name || "Untitled.pdf";
      setDocName(name);
      setEditNameDraft(name);

      if (!url) {
        setLoadError("This PDF isn't loaded in the current session. Open it again from the homepage.");
        return;
      }
      try {
        const authenticatedUrl = await downloadPdf(url);
        setPdfSourceUrl(authenticatedUrl);
        const doc = await pdfjsLib.getDocument(authenticatedUrl).promise;
        if (cancelled) return;
        setPdf(doc); setPageCount(doc.numPages);
      } catch (e: any) {
        setLoadError(e?.message || "Couldn't open PDF.");
        toast.error("Couldn't load PDF (invalid file or CORS).");
      }

      // Fetch edits after loading the PDF
      const stored = await fetchDocState(id);
      if (cancelled) return;
      setAnnotations(stored.annotations);
      setBookmarks(stored.bookmarks);
      setNotes(stored.notes);
      setVersions(stored.versions || []);
    };
    generate();
    return () => { cancelled = true; };
  }, [id, currentSpaceId]);

  // History
  const pushHistory = useCallback((next: Anno[]) => {
    past.current.push(annotations);
    future.current = [];
    setAnnotations(next);
  }, [annotations]);
  const undo = () => { const p = past.current.pop(); if (!p) return; future.current.push(annotations); setAnnotations(p); force((n) => n + 1); };
  const redo = () => { const n = future.current.pop(); if (!n) return; past.current.push(annotations); setAnnotations(n); force((k) => k + 1); };

  const addAnno = (a: Anno) => pushHistory([...annotations, a]);
  const addAnnos = (as: Anno[]) => pushHistory([...annotations, ...as]);
  const updateAnno = (aid: string, patch: Partial<Anno>, useHistory = false) => {
    if (useHistory) past.current.push(annotations);
    setAnnotations((prev) => prev.map((x) => (x.id === aid ? ({ ...x, ...patch } as Anno) : x)));
    if (useHistory) future.current = [];
  };
  const deleteAnno = (aid: string) => pushHistory(annotations.filter((x) => x.id !== aid));
  const moveAnno = (ids: string[], dir: "up" | "down" | "top" | "bottom") => {
    const pageAnnos = annotations.filter(a => a.page === page);
    const otherAnnos = annotations.filter(a => a.page !== page);

    const arr = [...pageAnnos];
    const sortedIds = [...ids].sort((a, b) => {
      return arr.findIndex(x => x.id === a) - arr.findIndex(x => x.id === b);
    });

    if (dir === "up" || dir === "top") {
      sortedIds.reverse();
    }

    sortedIds.forEach(id => {
      const idx = arr.findIndex((a) => a.id === id);
      if (idx < 0) return;
      const [item] = arr.splice(idx, 1);
      if (dir === "top") arr.push(item);
      else if (dir === "bottom") arr.unshift(item);
      else {
        const j = dir === "up" ? Math.min(arr.length, idx + 1) : Math.max(0, idx - 1);
        arr.splice(j, 0, item);
      }
    });

    pushHistory([...otherAnnos, ...arr]);
  };

  const handleInsertImage = (type: "image" | "signature" | "stamp") => {
    const input = document.createElement("input");
    input.type = "file";
    input.accept = "image/png, image/jpeg, image/svg+xml, image/webp";
    input.onchange = (e) => {
      const file = (e.target as HTMLInputElement).files?.[0];
      if (!file) return;
      const reader = new FileReader();
      reader.onload = (re) => {
        const src = re.target?.result as string;
        const img = new window.Image();
        img.onload = () => {
          let w = img.width;
          let h = img.height;
          // Scale down if too large
          if (w > 400) { h = h * (400 / w); w = 400; }
          addAnno({
            id: makeId(),
            page,
            type,
            x: 100, y: 100, w, h,
            src
          } as any);
          toast.success(`${type} inserted! Drag to move or resize.`);
        };
        img.src = src;
      };
      reader.readAsDataURL(file);
    };
    input.click();
  };
  const reorderLayers = (newOrderIdsTopFirst: string[]) => {
    // newOrderIdsTopFirst lists current-page items from top → bottom z
    const newPageOrder = [...newOrderIdsTopFirst].reverse(); // bottom → top
    const otherPages = annotations.filter((a) => a.page !== page);
    const pageMap = new Map(annotations.filter((a) => a.page === page).map((a) => [a.id, a]));
    const reordered = newPageOrder.map((id) => pageMap.get(id)!).filter(Boolean);
    pushHistory([...otherPages, ...reordered]);
  };

  const deleteAnnosAt = (x: number, y: number) => {
    const remaining = annotations.filter((a) => {
      if (a.page !== page) return true;
      if (a.type === "rect" || a.type === "circle") {
        const x1 = Math.min(a.x, a.x + a.w), x2 = Math.max(a.x, a.x + a.w);
        const y1 = Math.min(a.y, a.y + a.h), y2 = Math.max(a.y, a.y + a.h);
        return !(x >= x1 - 6 && x <= x2 + 6 && y >= y1 - 6 && y <= y2 + 6);
      }
      if (a.type === "text") return !(x >= a.x - 4 && x <= a.x + 240 && y >= a.y - 4 && y <= a.y + a.fontSize + 4);
      if (a.type === "note") return !(x >= a.x && x <= a.x + 28 && y >= a.y && y <= a.y + 28);
      if (a.type === "line" || a.type === "arrow") {
        const dx = a.x2 - a.x1, dy = a.y2 - a.y1;
        const len = Math.hypot(dx, dy) || 1;
        const t = Math.max(0, Math.min(1, ((x - a.x1) * dx + (y - a.y1) * dy) / (len * len)));
        const px = a.x1 + t * dx, py = a.y1 + t * dy;
        return Math.hypot(x - px, y - py) > Math.max(8, a.size + 4);
      }
      const pts = (a as any).points as number[];
      for (let i = 0; i < pts.length; i += 2) {
        if (Math.hypot(pts[i] - x, pts[i + 1] - y) < Math.max(10, (a as any).size + 6)) return false;
      }
      return true;
    });
    if (remaining.length !== annotations.length) pushHistory(remaining);
  };



  // Auto-surface the Text tab whenever the text tool is active or a text
  // annotation is selected — keeps Word/Docs-style contextual controls.
  useEffect(() => {
    if (tool === "text" || selected?.type === "text") {
      setRightTab("text");
    } else if (rightTab === "text") {
      setRightTab("props");
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [tool, selected?.type]);
  const updateSelected = (patch: Partial<Anno>) => selected && updateAnno(selected.id, patch);
  const bringForward = () => selected && moveAnno([selected.id], "up");
  const sendBackward = () => selected && moveAnno([selected.id], "down");
  const bringFront = () => selected && moveAnno([selected.id], "top");
  const sendBottom = () => selected && moveAnno([selected.id], "bottom");
  const deleteSelected = () => { if (selected) { deleteAnno(selected.id); setSelectedId(null); } };

  // Auto-save with state indicator
  const isFirstSaveRef = useRef(true);
  useEffect(() => {
    if (isFirstSaveRef.current) return;
    setHasUnsavedChanges(true);
  }, [annotations, bookmarks, notes, versions]);

  useEffect(() => {
    if (isFirstSaveRef.current) { isFirstSaveRef.current = false; return; }
    setIsSaving(true);
    const t = setTimeout(() => {
      saveDoc(id, { annotations, bookmarks, notes, versions });
      setIsSaving(false);
      setHasUnsavedChanges(false);
    }, 1000);
    return () => clearTimeout(t);
  }, [id, annotations, bookmarks, notes, versions]);

  const handleSave = () => {
    setIsSaving(true);
    saveDoc(id, { annotations, bookmarks, notes, versions });
    markSaved(id);
    setIsSaving(false);
    setHasUnsavedChanges(false);
    toast.success("Saved to this device");
  };

  const addBookmark = () => {
    const bm: Bookmark = { id: makeId(), page, label: `Page ${page}`, createdAt: Date.now() };
    setBookmarks((b) => [bm, ...b]);
    toast.success(`Bookmarked page ${page}`);
  };

  const handleExport = async (fileName?: string) => {
    if (!pdfSourceUrl) { toast.error("PDF not loaded"); return; }
    const name = fileName || `${docName.replace(/\.pdf$/i, "")}-annotated.pdf`;
    toast.loading("Exporting annotated PDF…", { id: "export" });
    try {
      await exportAnnotatedPdf({ sourceUrl: pdfSourceUrl, annotations, fileName: name });
      toast.success("Downloaded annotated PDF", { id: "export" });
    } catch (e: any) {
      toast.error("Export failed: " + (e?.message || "unknown"), { id: "export" });
    }
  };

  const exportProject = () => {
    const blob = new Blob([JSON.stringify({ id, name: docName, annotations, bookmarks, notes, versions }, null, 2)], { type: "application/json" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url; a.download = `${docName.replace(/\.pdf$/i, "")}.inkwell.json`; a.click();
    URL.revokeObjectURL(url);
  };

  const snapshotVersion = () => {
    const v: Version = { id: makeId(), label: `Snapshot ${versions.length + 1}`, createdAt: Date.now(), annotations: JSON.parse(JSON.stringify(annotations)) };
    setVersions((vs) => [...vs, v]);
    toast.success("Version saved");
  };
  const restoreVersion = (v: Version) => { pushHistory(JSON.parse(JSON.stringify(v.annotations))); toast.success(`Restored ${v.label}`); };

  // Context-menu actions
  const handleCtxAction = (a: ContextAction) => {
    const target = ctxMenu?.annoId ? annotations.find((x) => x.id === ctxMenu.annoId) : selected;
    if (!target) return;
    switch (a) {
      case "duplicate": {
        const copy = JSON.parse(JSON.stringify(target));
        copy.id = makeId();
        if ("x" in copy) { copy.x += 16; copy.y += 16; }
        if ("x1" in copy) { copy.x1 += 16; copy.x2 += 16; copy.y1 += 16; copy.y2 += 16; }
        if ("points" in copy) copy.points = copy.points.map((p: number) => p + 16);
        addAnno(copy); setSelectedId(copy.id); break;
      }
      case "delete": deleteAnno(target.id); setSelectedId(null); break;
      case "copyStyle":
        styleClipboard.current = {
          color: (target as any).color,
          size: (target as any).size,
          opacity: target.opacity,
          fontSize: (target as any).fontSize,
          fontFamily: (target as any).fontFamily,
          fill: (target as any).fill
        };
        toast.success("Style copied"); break;
      case "pasteStyle": {
        if (!styleClipboard.current) return;
        const s = styleClipboard.current;
        updateAnno(target.id, {
          color: s.color,
          size: s.size,
          opacity: s.opacity,
          fontSize: s.fontSize,
          fontFamily: s.fontFamily,
          fill: s.fill
        } as any);
        toast.success("Style pasted"); break;
      }
      case "forward": moveAnno([target.id], "up"); toast.success("Brought forward"); break;
      case "back": moveAnno([target.id], "down"); break;
      case "front": moveAnno([target.id], "top"); toast.success("Brought to front"); break;
      case "bottom": moveAnno([target.id], "bottom"); break;
      case "lock": {
        const isLocked = !!target.locked;
        updateAnno(target.id, { locked: !isLocked } as any, true);
        toast.success(!isLocked ? "Element pinned & locked" : "Element unpinned & unlocked");
        break;
      }
      case "toggleVisible": updateAnno(target.id, { hidden: !target.hidden } as any, true); break;
      // Alignments - relative to standard page width (~600)
      case "alignLeft": updateAnno(target.id, { x: 20 } as any, true); break;
      case "alignCenter": {
        const w = (target as any).width || (target as any).w || 100;
        updateAnno(target.id, { x: (600 - w) / 2 } as any, true);
        break;
      }
      case "alignRight": {
        const w = (target as any).width || (target as any).w || 100;
        updateAnno(target.id, { x: 600 - w - 20 } as any, true);
        break;
      }
    }
  };

  // Quick-bar actions for the floating toolbar
  const handleQuickAction = (a: string) => {
    if (selectedIds.length === 0) return;

    if (a === "duplicateAll") {
      const news: Anno[] = [];
      selectedIds.forEach(id => {
        const target = annotations.find(x => x.id === id);
        if (target) {
          const nid = Math.random().toString(36).substr(2, 9);
          const copy = JSON.parse(JSON.stringify(target));
          copy.id = nid;
          if (["pen", "highlighter", "pencil", "brush", "calligraphy"].includes(copy.type)) {
            copy.points = copy.points.map((p: number, i: number) => p + 20);
          } else if (copy.type === "line" || copy.type === "arrow") {
            copy.x1 += 20; copy.y1 += 20; copy.x2 += 20; copy.y2 += 20;
          } else {
            copy.x = (copy.x || 0) + 20;
            copy.y = (copy.y || 0) + 20;
          }
          news.push(copy);
        }
      });
      setAnnotations(prev => [...prev, ...news]);
      setSelectedIds(news.map(n => n.id));
      pushHistory([...annotations, ...news]);
      toast.success(`Duplicated ${news.length} items`);
    } else if (a === "lockAll") {
      const next = annotations.map(x => selectedIds.includes(x.id) ? { ...x, locked: true } : x);
      setAnnotations(next);
      pushHistory(next);
      toast.success(`Locked ${selectedIds.length} items`);
    } else if (a === "unlockAll") {
      const next = annotations.map(x => selectedIds.includes(x.id) ? { ...x, locked: false } : x);
      setAnnotations(next);
      pushHistory(next);
      toast.success(`Unlocked ${selectedIds.length} items`);
    } else if (a === "deleteAll") {
      const remaining = annotations.filter(x => !selectedIds.includes(x.id));
      setAnnotations(remaining);
      setSelectedIds([]);
      pushHistory(remaining);
      toast.success(`Deleted ${selectedIds.length} items`);
    } else if (a === "group") {
      const gid = "g_" + Math.random().toString(36).substr(2, 7);
      const next = annotations.map(x => selectedIds.includes(x.id) ? { ...x, groupId: gid } : x);
      setAnnotations(next);
      pushHistory(next);
      toast.success("Items grouped");
    } else if (a === "ungroup") {
      const next = annotations.map(x => selectedIds.includes(x.id) ? { ...x, groupId: undefined } : x);
      setAnnotations(next);
      pushHistory(next);
      toast.success("Items ungrouped");
    } else if (a === "forward") {
      moveAnno(selectedIds, "up"); toast.success("Brought forward");
    } else if (a === "back") {
      moveAnno(selectedIds, "down");
    } else if (a === "front") {
      moveAnno(selectedIds, "top"); toast.success("Brought to front");
    } else if (a === "bottom") {
      moveAnno(selectedIds, "bottom");
    } else {
      // Fallback for single actions
      if (selectedIds.length === 1) handleCtxAction(a as any);
    }
  };


  // Keyboard shortcuts
  useEffect(() => {
    const handler = (e: KeyboardEvent) => {
      const tag = (e.target as HTMLElement).tagName;
      if (tag === "INPUT" || tag === "TEXTAREA") return;
      const ctrl = e.ctrlKey || e.metaKey;
      if (ctrl && e.key.toLowerCase() === "z" && !e.shiftKey) { e.preventDefault(); undo(); }
      else if ((ctrl && e.key.toLowerCase() === "y") || (ctrl && e.shiftKey && e.key.toLowerCase() === "z")) { e.preventDefault(); redo(); }
      else if (ctrl && e.key.toLowerCase() === "s") { e.preventDefault(); handleSave(); }
      else if (ctrl && e.key.toLowerCase() === "i") { e.preventDefault(); setIsAiOpen((v) => !v); }
      else if (ctrl && e.key.toLowerCase() === "f") { e.preventDefault(); setSearchOpen((v) => !v); }
      else if (e.key === "v" || e.key === "V") setTool("select");
      else if (e.key === "s" || e.key === "S") setTool("text-select");
      else if (e.key === "p" || e.key === "P") setTool("pen");
      else if (e.key === "h" || e.key === "H") setTool("highlighter");
      else if (e.key === "t" || e.key === "T") setTool("text");
      else if (e.key === "n" || e.key === "N") setTool("note");
      else if (e.key === "ArrowLeft" && !ctrl) setPage((p: number) => Math.max(1, p - 1));
      else if (e.key === "ArrowRight" && !ctrl) setPage((p: number) => Math.min(pageCount, p + 1));
    };
    window.addEventListener("keydown", handler);
    return () => window.removeEventListener("keydown", handler);
  }, [annotations, pageCount]);

  // Non-passive wheel listener to prevent browser zoom and implement focal zoom
  const pendingFocalScroll = useRef<{ x: number; y: number } | null>(null);

  useEffect(() => {
    const el = editorMainRef.current;
    if (!el) return;
    const handleWheel = (e: WheelEvent) => {
      if (e.ctrlKey || e.metaKey) {
        e.preventDefault();

        const wrap = el.querySelector(".canvas-wrapper") as HTMLElement | null;
        const canvasEl = el.querySelector(".pdf-canvas") as HTMLElement | null;
        if (!wrap || !canvasEl) return;

        const canvasRect = canvasEl.getBoundingClientRect();
        const mouseXCanvas = e.clientX - canvasRect.left;
        const mouseYCanvas = e.clientY - canvasRect.top;

        const delta = e.deltaY > 0 ? -0.1 : 0.1;
        const nextZoom = Math.min(5, Math.max(0.25, +(zoom + delta).toFixed(2)));

        if (nextZoom !== zoom) {
          const ratio = nextZoom / zoom;
          pendingFocalScroll.current = {
            x: e.clientX,
            y: e.clientY,
            targetX: mouseXCanvas * ratio,
            targetY: mouseYCanvas * ratio
          } as any;
          setZoom(nextZoom);
        }
      } else if (e.shiftKey && e.deltaY !== 0) {
        const wrap = el.querySelector(".canvas-wrapper") as HTMLElement | null;
        if (wrap) {
          wrap.scrollLeft += e.deltaY;
          e.preventDefault();
        }
      }
    };
    el.addEventListener("wheel", handleWheel, { passive: false });
    return () => el.removeEventListener("wheel", handleWheel);
  }, [zoom]);

  // AI hooks — provide page-level + full-doc text extractors to the panel.
  const ensurePdfText = async () => {
    if (pdfTextCache.current) return pdfTextCache.current;
    if (!pdfSourceUrl) return "";
    try { pdfTextCache.current = await extractPdfText(pdfSourceUrl, 30); } catch { }
    return pdfTextCache.current;
  };
  const getPageText = async () => {
    if (!pdf) return "";
    try {
      const p = await pdf.getPage(page);
      const tc = await p.getTextContent();
      return (tc.items as any[]).map((it) => ("str" in it ? it.str : "")).join(" ");
    } catch { return ""; }
  };


  // Page-order operations (for thumbnail / gallery modes)
  const duplicatePages = (pageNums: number[]) => {
    const arr = [...(pageOrder.length ? pageOrder : Array.from({ length: pageCount }, (_, i) => i + 1))];
    pageNums.forEach((n) => {
      const idx = arr.indexOf(n);
      if (idx >= 0) arr.splice(idx + 1, 0, n);
    });
    setPageOrder(arr);
    toast.success(`Duplicated ${pageNums.length} page${pageNums.length > 1 ? "s" : ""}`);
  };
  const removePages = (pageNums: number[]) => {
    const arr = (pageOrder.length ? pageOrder : Array.from({ length: pageCount }, (_, i) => i + 1))
      .filter((n) => !pageNums.includes(n));
    setPageOrder(arr);
    toast.success(`Removed ${pageNums.length} page${pageNums.length > 1 ? "s" : ""} from order`);
  };

  const detectTextOnCurrentPage = async () => {
    if (!pdf || !page) return;
    toast.loading("Parsing text layer...", { id: "detect" });
    try {
      const p = await pdf.getPage(page);
      const tc = await p.getTextContent();
      const viewport = p.getViewport({ scale: 1.0 }); // Use base scale for store coords

      const newAnnos: Anno[] = [];
      for (const item of tc.items as any[]) {
        if (!item.str.trim()) continue;

        // item.transform: [a, b, c, d, e, f]
        // e, f are coordinates
        const id = makeId();
        const fontHeight = Math.hypot(item.transform[2], item.transform[3]);

        newAnnos.push({
          id,
          page,
          type: "text",
          x: item.transform[4],
          y: (viewport.height - item.transform[5] - fontHeight),
          text: item.str,
          fontSize: fontHeight,
          color: "#000000",
          fontFamily: "Inter, sans-serif",
          width: item.width,
          opacity: 1,
          fontWeight: 400,
        } as TextAnno);
      }

      if (newAnnos.length > 0) {
        addAnnos(newAnnos);
        toast.success(`Converted ${newAnnos.length} text blocks to editable objects`, { id: "detect" });
      } else {
        toast.error("No extractable text found on this page", { id: "detect" });
      }
    } catch (e) {
      console.error(e);
      toast.error("Failed to parse text layer", { id: "detect" });
    }
  };

  const handleRename = async () => {
    if (!editNameDraft.trim() || editNameDraft === docName) {
      setIsEditingName(false);
      setEditNameDraft(docName);
      return;
    }
    try {
      await renameLibraryItem(id, editNameDraft.trim());
      setDocName(editNameDraft.trim());
      setIsEditingName(false);
      toast.success("Document renamed");
    } catch {
      toast.error("Failed to rename document");
    }
  };


  // Mode-aware UI flags
  const isDefault = mode === "default";
  const isThumb = mode === "thumbnail";
  const isNotes = mode === "notes";
  const isGallery = mode === "gallery";
  const showLeftSidebar = !focusMode && (isDefault || isThumb);
  const showToolbar = !focusMode && !isGallery;
  const showRightPanel = !focusMode && isDefault;
  const showMiniMap = !focusMode && isDefault && pdf && layout.miniMapVisible;
  const rightPanelVisible = showRightPanel && (isCompactShell ? compactRightOpen : layout.rightPanelOpen);

  useEffect(() => {
    if (!isMobile) setMobileLeftOpen(false);
  }, [isMobile]);

  useEffect(() => {
    if (typeof window === "undefined") return;
    const mq = window.matchMedia("(max-width: 1024px)");
    const sync = () => setIsCompactShell(mq.matches);
    sync();
    mq.addEventListener("change", sync);
    return () => mq.removeEventListener("change", sync);
  }, []);

  useEffect(() => {
    if (!isCompactShell) {
      setMobileLeftOpen(false);
      setCompactRightOpen(false);
    }
  }, [isCompactShell]);

  return (
    <>
      <div className={cn(
        "flex h-dvh w-full flex-col overflow-hidden bg-background select-none",
        (isAiResizing || isSidebarResizing) && "cursor-col-resize"
      )}>
        {(isAiResizing || isSidebarResizing) && (
          <style dangerouslySetInnerHTML={{ __html: `* { cursor: col-resize !important; }` }} />
        )}
        <div className={cn("contents", !isAiResizing && "pointer-events-auto select-auto")}>


          {/* Top editor header — sits ABOVE both sidebars, full viewport width */}
          {!focusMode && (
            <div className="flex h-12 w-full min-w-0 shrink-0 items-center gap-2 border-b border-border bg-card/70 px-2 sm:px-3 backdrop-blur shadow-sm">
              {/* Extreme Left: Fixed Nav Toggle */}
              {showLeftSidebar && (
                <Hint label="Open navigation" side="right">
                  <button
                    onClick={() => (isCompactShell ? setMobileLeftOpen(true) : setCollapsed((c) => !c))}
                    className="flex h-8 w-8 shrink-0 items-center justify-center rounded-md text-muted-foreground transition-all hover:bg-muted hover:text-foreground active:scale-95"
                  >
                    <PanelLeft className="h-4 w-4" />
                  </button>
                </Hint>
              )}

              {/* Left/Middle: Breadcrumb + Mode + Tools (Scrollable on mobile) */}
              <div className="flex min-w-0 flex-1 items-center gap-3 overflow-x-auto overflow-y-hidden [scrollbar-width:none] [&::-webkit-scrollbar]:hidden py-0.5">
                {/* Title/Breadcrumb */}
                <div className="flex shrink-0 items-center gap-1.5">
                  <Link to="/$spaceId/dashboard" params={{ spaceId: spaceId || currentSpaceId || "default" } as any} className="group flex shrink-0 items-center gap-1.5 rounded-md px-2 py-1 text-xs font-medium text-muted-foreground transition-colors hover:bg-muted hover:text-foreground">
                    <LayoutDashboard className="h-3.5 w-3.5 text-muted-foreground group-hover:text-primary transition-colors" />
                    <span className="hidden sm:inline">Dashboard</span>
                  </Link>
                  <ChevronRight className="h-3 w-3 shrink-0 text-muted-foreground/40" />

                  {currentSpace && (
                    <>
                      <DropdownMenu>
                        <DropdownMenuTrigger asChild>
                          <button className="group flex shrink-0 items-center gap-1.5 rounded-md px-2 py-1 text-xs font-medium text-muted-foreground transition-colors hover:bg-muted hover:text-foreground">
                            <SpaceIcon icon={currentSpace.icon} name={currentSpace.name} className="h-4 w-4 text-[9px]" iconClassName="h-2.5 w-2.5" />
                            <span className="hidden sm:inline">{currentSpace.name}</span>
                            <ChevronDown className="h-3 w-3 opacity-40 group-hover:opacity-100 transition-opacity" />
                          </button>
                        </DropdownMenuTrigger>
                        <DropdownMenuContent align="start" className="w-64 max-h-[400px] overflow-y-auto p-1.5 shadow-2xl rounded-xl">
                          <DropdownMenuLabel className="px-2.5 pb-2 pt-1 text-[10px] font-bold uppercase tracking-widest text-muted-foreground/50">
                            Switch Document
                          </DropdownMenuLabel>
                          {library.length === 0 ? (
                            <div className="py-6 text-center">
                              <p className="text-[11px] font-bold text-muted-foreground/20">No other PDFs</p>
                            </div>
                          ) : (
                            library.map((item) => (
                              <Link 
                                key={item.id} 
                                to="/$spaceId/editor/$id" 
                                params={{ spaceId: spaceId || "default", id: item.id } as any}
                              >
                                <DropdownMenuItem className={cn(
                                  "flex items-center gap-2.5 rounded-lg p-2 transition-colors cursor-pointer",
                                  item.id === id ? "bg-primary/5 text-primary" : "hover:bg-muted"
                                )}>
                                  <div className="flex h-6 w-6 shrink-0 items-center justify-center rounded bg-muted text-muted-foreground/40">
                                    <FileText className="h-3.5 w-3.5" />
                                  </div>
                                  <span className="flex-1 truncate font-medium text-xs">{item.name}</span>
                                  {item.id === id && <Check className="h-3.5 w-3.5" />}
                                </DropdownMenuItem>
                              </Link>
                            ))
                          )}
                          <DropdownMenuSeparator className="my-1.5 opacity-50" />
                          <Link to="/$spaceId/dashboard" params={{ spaceId: spaceId || "default" } as any}>
                            <DropdownMenuItem className="flex items-center gap-2.5 rounded-lg p-2 cursor-pointer hover:bg-muted">
                              <Library className="h-3.5 w-3.5 text-muted-foreground" />
                              <span className="text-xs font-bold">Go to Dashboard</span>
                            </DropdownMenuItem>
                          </Link>
                        </DropdownMenuContent>
                      </DropdownMenu>
                      <ChevronRight className="h-3 w-3 shrink-0 text-muted-foreground/40" />
                    </>
                  )}

                  <div className="group relative flex shrink-0 items-center gap-1">
                    {isEditingName ? (
                      <div className="flex items-center gap-1">
                        <input
                          autoFocus
                          value={editNameDraft}
                          onChange={(e) => setEditNameDraft(e.target.value)}
                          onBlur={handleRename}
                          onKeyDown={(e) => {
                            if (e.key === "Enter") handleRename();
                            if (e.key === "Escape") { setIsEditingName(false); setEditNameDraft(docName); }
                          }}
                          className="h-7 w-32 rounded border border-primary bg-background px-1.5 text-xs font-medium outline-none focus:ring-2 focus:ring-primary/20 sm:w-48 lg:w-64"
                        />
                        <button onClick={handleRename} className="rounded p-1 text-primary hover:bg-primary/10">
                          <Check className="h-3 w-3" />
                        </button>
                      </div>
                    ) : (
                      <Hint label="Rename document" side="bottom">
                        <button
                          onClick={() => setIsEditingName(true)}
                          className="flex shrink-0 items-center gap-1.5 rounded px-1.5 py-0.5 hover:bg-muted/50 transition-colors"
                        >
                          <span className="max-w-[120px] sm:max-w-none truncate text-xs font-semibold text-foreground/90">{docName}</span>
                          <Edit2 className="h-2.5 w-2.5 opacity-0 group-hover:opacity-100 text-muted-foreground transition-opacity" />
                        </button>
                      </Hint>
                    )}
                  </div>
                </div>

                <div className="h-4 w-px shrink-0 bg-border/60" />

                {/* Actions area (Part of the same scroll container now) */}
                <div className="flex shrink-0 items-center gap-1.5">
                  <div className="shrink-0">
                    <EditorModeSwitcher mode={mode} onChange={(m: EditorMode) => setEditorMode(m)} compact={isCompactShell} />
                  </div>
                  <div className="mx-1 h-6 w-px shrink-0 bg-border/50" />
                  <div className="flex shrink-0 items-center gap-0.5">
                    {isDefault && (
                      <>
                        <HeaderActionBtn active={visualMode} onClick={() => setVisualMode((v) => !v)} icon={LayoutGrid} label="Visual" title="Visual mode" compact={isCompactShell} iconOnly={isCompactShell} />
                        <HeaderActionBtn active={layout.miniMapVisible} onClick={() => setLayout({ miniMapVisible: !layout.miniMapVisible })} icon={MapIcon} label="Map" title="Mini-map" compact={isCompactShell} iconOnly />
                      </>
                    )}
                    <HeaderActionBtn
                      active={isAiOpen}
                      onClick={() => setIsAiOpen(!isAiOpen)}
                      icon={Sparkles} label="AI Assistant" title="Open AI assistant (Ctrl+I)" compact={isCompactShell} iconOnly={isCompactShell}
                    />
                    <Hint label="Open full AI Chat" side="bottom">
                      <Link to="/$spaceId/ai-chat" params={{ spaceId: spaceId || currentSpaceId || "default" } as any} search={{ pdfId: id } as any} className="inline-flex h-8 shrink-0 items-center justify-center gap-1.5 rounded-md px-2 text-xs font-medium text-muted-foreground transition-all hover:bg-muted hover:text-foreground active:scale-95">
                        <MessagesSquare className="h-3.5 w-3.5" />
                        {!isCompactShell && <span>AI Chat</span>}
                      </Link>
                    </Hint>
                    <HeaderActionBtn onClick={() => setSearchOpen((v) => !v)} icon={Search} label="Search" title="Search (Ctrl+F)" compact={isCompactShell} iconOnly={isCompactShell} />
                    <ThemeSwitcher compact={isCompactShell} />
                  </div>
                </div>
              </div>

              {/* Extreme Right: Fixed Panel Toggle */}
              {showRightPanel && (
                <div className="flex shrink-0 items-center ml-1 pl-1 border-l border-border/50">
                  <HeaderActionBtn
                    active={rightPanelVisible}
                    onClick={() => (isCompactShell ? setCompactRightOpen((v) => !v) : setLayout({ rightPanelOpen: !layout.rightPanelOpen }))}
                    icon={PanelRight} label="Panel" title="Toggle properties panel" compact={isCompactShell} iconOnly={isCompactShell}
                  />
                </div>
              )}
            </div>
          )}

          {/* Below header: sidebar | main | right panel */}
          <div className="flex min-h-0 w-full flex-1 overflow-hidden">
            {showLeftSidebar && isCompactShell && mobileLeftOpen && (
              <button
                aria-label="Close navigation panel"
                onClick={() => setMobileLeftOpen(false)}
                className="fixed inset-0 z-40 bg-background/70 backdrop-blur-sm animate-fade-in"
              />
            )}

            {showLeftSidebar && (
              <>
                <div
                  style={{ width: !isCompactShell && !collapsed ? layout.sidebarWidth : undefined }}
                  className={cn(
                    "h-full transition-[width,transform] duration-300 shrink-0 relative",
                    isCompactShell
                      ? "fixed inset-y-0 left-0 z-50 w-[min(88vw,300px)] border-r border-border bg-card shadow-2xl"
                      : collapsed
                        ? "w-14"
                        : "",
                    !mobileLeftOpen && isCompactShell ? "-translate-x-full" : "translate-x-0"
                  )}
                >
                  {isThumb ? (
                    <ThumbnailRail
                      pdf={pdf} pageCount={pageCount} page={page} setPage={setPage}
                      pageOrder={pageOrder} setPageOrder={setPageOrder}
                      onDuplicate={duplicatePages} onDelete={removePages}
                    />
                  ) : (
                    <EditorSidebar
                      collapsed={isCompactShell ? false : collapsed}
                      onToggle={() => {
                        if (isCompactShell) setMobileLeftOpen(false);
                        else setCollapsed((c) => !c);
                      }}
                      bookmarks={bookmarks}
                      notes={notes}
                      currentId={id}
                      onJumpPage={(p) => { setPage(p); if (isCompactShell) setMobileLeftOpen(false); }}
                      isMobile={isCompactShell}
                    />
                  )}

                  {/* Resizer Handle */}
                  {!isCompactShell && !collapsed && (
                    <Hint label="Drag to resize sidebar" side="right">
                      <div
                        onMouseDown={startSidebarResize}
                        className={cn(
                          "absolute -right-1 inset-y-0 w-2 cursor-col-resize z-50 group",
                          "before:absolute before:inset-y-0 before:left-1/2 before:-translate-x-1/2 before:w-[1px] before:bg-border/30 before:transition-all",
                          "hover:before:bg-primary hover:before:w-[2px] hover:before:shadow-[0_0_8px_rgba(59,130,246,0.4)]",
                          isSidebarResizing && "before:bg-primary before:w-[3px] before:shadow-[0_0_12px_rgba(59,130,246,0.6)]"
                        )}
                      />
                    </Hint>
                  )}
                </div>
              </>
            )}

            <div className="relative flex min-w-0 flex-1 flex-col">

              {showToolbar && (powerMode ? (
                <RibbonToolbar
                  activeTab={activeTab} setActiveTab={setActiveTab}
                  tool={tool} setTool={setTool}
                  onUndo={undo} onRedo={redo}
                  canUndo={past.current.length > 0} canRedo={future.current.length > 0}
                  zoom={zoom} setZoom={setZoom}
                  page={page} pageCount={pageCount} setPage={setPage}
                  focusMode={focusMode} toggleFocus={() => setFocusMode((f) => !f)}
                  splitView={splitView} toggleSplit={() => setSplitView((s) => !s)}
                  snap={snap} toggleSnap={() => setSnap((s) => !s)}
                  onBookmark={addBookmark} onSave={handleSave} onExport={handleExport}
                  saveState={saveState} docName={docName}
                  shareUrl={typeof window !== "undefined" ? window.location.href : undefined}
                  onAction={(action) => {
                    if (action === "organize-pages") setOrganizeModalOpen(true);
                    else if (action === "split-pdf") setOrganizeModalOpen(true);
                    else if (action === "merge-pdf") setOrganizeModalOpen(true);
                    else if (action === "find-replace") setSearchOpen(true);
                    else if (action === "password-protect") setSecurityModalOpen(true);
                    else if (action === "convert-word") { setConvertMode("word"); setConvertModalOpen(true); }
                    else if (action === "convert-image") { setConvertMode("image"); setConvertModalOpen(true); }
                    else if (action === "ai-summarize") { setAiPrompt("Summarize this document"); setAiScope("doc"); setIsAiOpen(true); }
                    else if (action === "ai-explain") { setAiPrompt("Explain the current page"); setAiScope("page"); setIsAiOpen(true); }
                    else if (action === "detect-text") detectTextOnCurrentPage();
                    else toast.info(`${action} is coming soon!`);
                  }}
                  onInsertImage={handleInsertImage}
                  selected={selected}
                  updateAnno={updateAnno}
                  showLayers={layersVisible}
                  onToggleLayers={() => setLayersVisible(v => !v)}
                  spaceId={spaceId}
                  pdfId={id}
                />
              ) : (
                <EditorToolbar
                  tool={tool} setTool={setTool}
                  onUndo={undo} onRedo={redo}
                  canUndo={past.current.length > 0} canRedo={future.current.length > 0}
                  zoom={zoom} setZoom={setZoom}
                  page={page} pageCount={pageCount} setPage={setPage}
                  focusMode={focusMode} toggleFocus={() => setFocusMode((f) => !f)}
                  splitView={splitView} toggleSplit={() => setSplitView((s) => !s)}
                  snap={snap} toggleSnap={() => setSnap((s) => !s)}
                  onBookmark={addBookmark} onSave={handleSave} onExport={handleExport}
                  saveState={saveState} docName={docName}
                  shareUrl={typeof window !== "undefined" ? window.location.href : undefined}
                  spaceId={spaceId}
                  pdfId={id}
                />
              ))}


              {!focusMode && (
                <Dialog open={searchOpen} onOpenChange={(o) => { setSearchOpen(o); if (!o) { setSearchQ(""); setReplaceQ(""); } }}>
                  <DialogContent hideClose className="top-[20%] translate-y-0 max-w-xl gap-0 overflow-hidden p-0 shadow-2xl ring-1 ring-border/50">
                    <div className="flex flex-col">
                      {/* Find Row */}
                      <div className="flex items-center gap-3 border-b border-border px-4 py-3">
                        <Search className="h-4 w-4 text-muted-foreground" />
                        <input
                          autoFocus
                          value={searchQ}
                          onChange={(e) => setSearchQ(e.target.value)}
                          placeholder="Find text…"
                          className="h-9 flex-1 bg-transparent text-sm outline-none placeholder:text-muted-foreground font-medium"
                        />
                        <div className="flex items-center gap-1.5 px-2 py-1 rounded bg-muted/50 text-[10px] font-bold text-muted-foreground uppercase tracking-wider">
                          {matchCount > 0 ? `${activeMatch + 1} / ${matchCount}` : "0 matches"}
                        </div>
                      </div>

                      {/* Replace Row */}
                      <div className="flex items-center gap-3 border-b border-border bg-muted/5 px-4 py-3">
                        <Replace className="h-4 w-4 text-muted-foreground/60" />
                        <input
                          value={replaceQ}
                          onChange={(e) => setReplaceQ(e.target.value)}
                          placeholder="Replace with…"
                          className="h-9 flex-1 bg-transparent text-sm outline-none placeholder:text-muted-foreground"
                        />
                        <div className="flex items-center gap-2">
                          <button
                            disabled={!matchCount || !searchQ}
                            onClick={() => {
                              window.dispatchEvent(new CustomEvent("inkwell-replace", { detail: { find: searchQ, replace: replaceQ, all: false } }));
                            }}
                            className="h-8 rounded-md bg-primary/10 px-3 text-xs font-bold text-primary transition hover:bg-primary/20 disabled:opacity-30 active:scale-95"
                          >
                            Replace
                          </button>
                          <button
                            disabled={!matchCount || !searchQ}
                            onClick={() => {
                              window.dispatchEvent(new CustomEvent("inkwell-replace", { detail: { find: searchQ, replace: replaceQ, all: true } }));
                            }}
                            className="h-8 rounded-md bg-primary px-3 text-xs font-bold text-primary-foreground transition hover:bg-primary/90 disabled:opacity-30 active:scale-95"
                          >
                            Replace All
                          </button>
                        </div>
                      </div>
                    </div>

                    {/* Navigation Footer */}
                    <div className="flex items-center justify-between px-4 py-2.5 bg-card/30 backdrop-blur-sm">
                      <span className="text-[10px] font-bold text-muted-foreground uppercase tracking-widest">
                        {searchQ.length >= 2 ? `Searching page ${page}` : "Type at least 2 characters…"}
                      </span>
                      <div className="flex items-center gap-1">
                        <Hint label="Previous match" side="bottom">
                          <button onClick={() => setActiveMatch((i) => (matchCount ? (i - 1 + matchCount) % matchCount : 0))}
                            disabled={!matchCount}
                            className="flex h-8 w-8 items-center justify-center rounded-md text-muted-foreground transition hover:bg-muted hover:text-foreground disabled:opacity-30 active:scale-95"
                          >
                            <ChevronUp className="h-4 w-4" />
                          </button>
                        </Hint>
                        <Hint label="Next match" side="bottom">
                          <button onClick={() => setActiveMatch((i) => (matchCount ? (i + 1) % matchCount : 0))}
                            disabled={!matchCount}
                            className="flex h-8 w-8 items-center justify-center rounded-md text-muted-foreground transition hover:bg-muted hover:text-foreground disabled:opacity-30 active:scale-95"
                          >
                            <ChevronDown className="h-4 w-4" />
                          </button>
                        </Hint>
                        <div className="mx-1 h-4 w-px bg-border" />
                        <Hint label="Close" side="bottom">
                          <button onClick={() => setSearchOpen(false)} className="flex h-8 w-8 items-center justify-center rounded-md text-muted-foreground transition hover:bg-muted hover:text-foreground active:scale-95">
                            <X className="h-4 w-4" />
                          </button>
                        </Hint>
                      </div>
                    </div>
                  </DialogContent>
                </Dialog>
              )}

              <div className="flex min-h-0 min-w-0 flex-1 overflow-hidden">
                <main
                  ref={editorMainRef}
                  key={mode}
                  className={`relative flex min-w-0 flex-1 overflow-hidden ${isNotes ? "bg-background" : "bg-muted/40"} animate-fade-in ${toolCursor(tool)}`}
                >
                  {loadError ? (
                    <div className="m-auto"><ErrorState message={loadError} spaceId={spaceId || currentSpaceId || "default"} /></div>
                  ) : !pdf ? (
                    <EditorBootLoader docName={docName} />
                  ) : isGallery ? (
                    <GalleryView
                      pdf={pdf} pageCount={pageCount} page={page}
                      pageOrder={pageOrder} setPageOrder={setPageOrder}
                      onOpenPage={(n) => { setPage(n); setEditorMode("default"); }}
                      onDuplicate={duplicatePages}
                      onDelete={removePages}
                      onExport={() => handleExport()}
                    />
                  ) : isNotes ? (
                    <NotesContinuousView
                      pdf={pdf} pageCount={pageCount} zoom={zoom} tool={tool}
                      color={color} size={size} opacity={opacity} snap={snap}
                      annotations={annotations}
                      selectedIds={selectedIds} setSelectedIds={setSelectedIds}
                      addAnno={addAnno} updateAnno={updateAnno}
                      deleteAnnosAt={deleteAnnosAt}
                      page={page} setPage={setPage}
                      openNote={(id) => setActiveNoteId(id)}
                    />
                  ) : (
                    <Suspense fallback={<div className="m-auto"><PageSkeleton /></div>}>
                      {/*
                  Zoom engine:
                  - Outer wrapper owns scroll + horizontal centering.
                  - Inner row uses `mx-auto` so it stays centered when narrower than
                    the viewport, but grows naturally (and the wrapper scrolls)
                    when it exceeds it. No CSS scale transform — actual canvas
                    resolution is driven by `zoom` so the PDF stays sharp.
                */}
                      <div className="canvas-wrapper flex h-full w-full min-w-0 overflow-auto p-6 [scroll-behavior:smooth]">
                        <div
                          className="pdf-canvas mx-auto flex shrink-0 items-start gap-6"
                          ref={(node) => {
                            if (!node) return;
                            // Use a weak map to prevent multiple observers per node
                            if (!(node as any)._ro) {
                              const observer = new ResizeObserver(() => {
                                if (pendingFocalScroll.current) {
                                  const wrap = node.closest(".canvas-wrapper") as HTMLElement | null;
                                  if (wrap) {
                                    const rect = node.getBoundingClientRect();
                                    const currentX = rect.left + (pendingFocalScroll.current as any).targetX;
                                    const currentY = rect.top + (pendingFocalScroll.current as any).targetY;
                                    const diffX = currentX - pendingFocalScroll.current.x;
                                    const diffY = currentY - pendingFocalScroll.current.y;

                                    // Temporarily disable smooth scrolling for instant snap
                                    const prevBehavior = wrap.style.scrollBehavior;
                                    wrap.style.scrollBehavior = "auto";
                                    wrap.scrollLeft += diffX;
                                    wrap.scrollTop += diffY;
                                    wrap.style.scrollBehavior = prevBehavior;
                                  }
                                  pendingFocalScroll.current = null;
                                }
                              });
                              observer.observe(node);
                              (node as any)._ro = observer;
                            }
                          }}
                        >
                          <PdfPage
                            pdf={pdf} pageNumber={page} zoom={zoom} tool={tool}
                            color={color} size={size} opacity={opacity} snap={snap}
                            annotations={layersVisible ? pageAnnos : []} selectedIds={selectedIds} setSelectedIds={setSelectedIds}
                            addAnno={addAnno} updateAnno={updateAnno}
                            deleteAnnosAt={deleteAnnosAt}
                            searchQuery={searchQ} activeMatch={activeMatch} onMatchesChange={setMatchCount}
                            onContextMenu={(c) => setCtxMenu(c)}
                            openNote={(id) => setActiveNoteId(id)}
                            onQuickAction={handleQuickAction}
                            setTool={setTool}
                            deleteAnno={deleteAnno}
                            hasCtxMenu={!!ctxMenu}
                          />
                          {splitView && isDefault && page + 1 <= pageCount && (
                            <PdfPage
                              pdf={pdf} pageNumber={page + 1} zoom={zoom} tool={tool}
                              color={color} size={size} opacity={opacity} snap={snap}
                              annotations={layersVisible ? nextPageAnnos : []} selectedIds={selectedIds} setSelectedIds={setSelectedIds}
                              addAnno={addAnno} updateAnno={updateAnno}
                              deleteAnnosAt={deleteAnnosAt}
                              searchQuery={searchQ} activeMatch={activeMatch}
                              onContextMenu={(c) => setCtxMenu(c)}
                              openNote={(id) => setActiveNoteId(id)}
                              onQuickAction={handleQuickAction}
                              setTool={setTool}
                              deleteAnno={deleteAnno}
                              hasCtxMenu={!!ctxMenu}
                            />
                          )}
                        </div>
                      </div>
                    </Suspense>
                  )}
                  {/* Floating zoom % label removed — zoom now shown only in the top toolbar. */}
                </main>

                {showRightPanel && visualMode && (
                  <VisualModePanel
                    annotations={annotations}
                    page={page}
                    selectedId={selectedId}
                    setSelectedId={setSelectedId}
                    onUpdate={updateAnno}
                    onDelete={(aid) => { deleteAnno(aid); if (selectedId === aid) setSelectedId(null); }}
                    onClose={() => setVisualMode(false)}
                  />
                )}

                {rightPanelVisible && !visualMode && (
                  <>
                    {/* Mobile/tablet backdrop — tap to close */}
                    {isCompactShell && (
                      <button
                        aria-label="Close panel"
                        onClick={() => setCompactRightOpen(false)}
                        className="fixed inset-0 z-30 bg-background/60 backdrop-blur-sm animate-fade-in"
                      />
                    )}
                    <div
                      style={{ width: !isCompactShell && layout.rightPanelCollapsed ? 56 : undefined }}
                      className={
                        isCompactShell
                          ? "fixed inset-y-0 right-0 z-40 flex h-full w-[min(86vw,320px)] shrink-0 flex-col border-l border-border bg-card shadow-2xl backdrop-blur animate-slide-in-right"
                          : layout.rightPanelCollapsed
                            ? "relative z-10 flex h-full min-w-0 shrink-0 flex-col border-l border-border bg-card/40 backdrop-blur"
                            : "relative z-10 flex h-full min-w-0 shrink-0 flex-col border-l border-border bg-card/40 backdrop-blur w-60 lg:w-64 xl:w-72"
                      }
                    >
                      {layout.rightPanelCollapsed && !isCompactShell ? (
                        /* === Icon-only mini-rail === */
                        <div className="flex h-full flex-col items-center gap-1 py-2">
                          <Hint label="Expand panel" side="left">
                            <button
                              onClick={() => setLayout({ rightPanelCollapsed: false })}
                              className="flex h-10 w-10 items-center justify-center rounded-lg text-muted-foreground transition hover:bg-muted hover:text-foreground active:scale-95"
                            >
                              <ChevronUp className="h-4 w-4 -rotate-90" />
                            </button>
                          </Hint>
                          <div className="my-1 h-px w-8 bg-border" />
                          {(([
                            { k: "props", label: "Properties", icon: Sparkles },
                            ...(tool === "text" || selected?.type === "text"
                              ? [{ k: "text" as const, label: "Text", icon: TypeIcon }]
                              : []),
                            { k: "layers", label: "Layers", icon: Layers },
                            { k: "history", label: "History", icon: HistoryIcon },
                          ]) as Array<{ k: "props" | "layers" | "history" | "text"; label: string; icon: typeof Sparkles }>).map((t) => {
                            const Icon = t.icon;
                            const active = rightTab === t.k;
                            return (
                              <Hint key={t.k} label={t.label} side="left">
                                <button
                                  onClick={() => { setRightTab(t.k); setLayout({ rightPanelCollapsed: false }); }}
                                  className={`flex h-10 w-10 items-center justify-center rounded-lg transition active:scale-95 ${active ? "bg-primary/15 text-primary" : "text-muted-foreground hover:bg-muted hover:text-foreground"
                                    }`}
                                >
                                  <Icon className="h-4 w-4" />
                                </button>
                              </Hint>
                            );
                          })}
                          <div className="mt-auto" />
                        </div>
                      ) : (
                        <>
                          <div className="flex items-center border-b border-border text-xs">
                            {(([
                              { k: "props", label: "Properties", icon: Sparkles },
                              ...(tool === "text" || selected?.type === "text"
                                ? [{ k: "text" as const, label: "Text", icon: TypeIcon }]
                                : []),
                              { k: "layers", label: "Layers", icon: Layers },
                              { k: "history", label: "History", icon: HistoryIcon },
                            ]) as Array<{ k: "props" | "layers" | "history" | "text"; label: string; icon: typeof Sparkles }>).map((t) => {
                              const Icon = t.icon;
                              return (
                                <button
                                  key={t.k}
                                  onClick={() => setRightTab(t.k)}
                                  className={`flex flex-1 items-center justify-center gap-1.5 border-b-2 px-2 py-2.5 transition ${rightTab === t.k ? "border-primary text-primary" : "border-transparent text-muted-foreground hover:text-foreground"
                                    }`}
                                >
                                  <Icon className="h-3.5 w-3.5" />
                                  <span className="hidden sm:inline">{t.label}</span>
                                </button>
                              );
                            })}
                            <Hint label="Collapse to icons" side="left">
                              <button
                                onClick={() => setLayout({ rightPanelCollapsed: true })}
                                className="hidden h-10 w-10 items-center justify-center text-muted-foreground hover:text-foreground lg:flex"
                              >
                                <ChevronUp className="h-3.5 w-3.5 rotate-90" />
                              </button>
                            </Hint>
                          </div>
                          <div className="flex-1 overflow-y-auto p-3">
                            {rightTab === "props" && (
                              <PropertiesPanel
                                tool={tool}
                                color={color} setColor={setColor}
                                size={size} setSize={setSize}
                                opacity={opacity} setOpacity={setOpacity}
                                selected={selected}
                                updateSelected={updateSelected}
                                bringForward={bringForward}
                                sendBackward={sendBackward}
                                bringFront={bringFront}
                                sendBottom={sendBottom}
                                deleteSelected={deleteSelected}
                                duplicateSelected={() => selected && handleCtxAction("duplicate")}
                              />
                            )}
                            {rightTab === "layers" && (
                              <LayersPanel
                                annotations={pageAnnos}
                                selectedId={selectedId}
                                setSelectedId={setSelectedId}
                                onUpdate={updateAnno}
                                onDelete={(aid) => { deleteAnno(aid); if (selectedId === aid) setSelectedId(null); }}
                                onMove={(aid, dir) => moveAnno([aid], dir)}
                                onReorder={reorderLayers}
                              />
                            )}
                            {rightTab === "history" && (
                              <VersionHistory versions={versions} onRestore={restoreVersion} onSnapshot={snapshotVersion} />
                            )}
                            {rightTab === "text" && (
                              <TextPropertiesPanel
                                selected={selected?.type === "text" ? selected : null}
                                defaults={{ color, fontSize: Math.max(12, size * 6) }}
                                updateSelected={(patch) => selected && updateAnno(selected.id, patch as Partial<Anno>)}
                                setDefaults={(patch) => {
                                  if (patch.color !== undefined) setColor(patch.color);
                                  if (patch.fontSize !== undefined) setSize(Math.max(1, patch.fontSize / 6));
                                }}
                                deleteSelected={deleteSelected}
                              />
                            )}
                          </div>
                        </>
                      )}
                    </div>
                  </>
                )}

                {showRightPanel && !rightPanelVisible && !visualMode && !isCompactShell && (
                  <Hint label="Open panel" side="left">
                    <button
                      onClick={() => setLayout({ rightPanelOpen: true })}
                      className="absolute right-2 top-16 z-30 flex items-center gap-1 rounded-l-md border border-r-0 border-border bg-card px-2 py-2 text-xs text-muted-foreground transition hover:bg-muted hover:text-foreground"
                    >
                      <ChevronUp className="h-3.5 w-3.5 -rotate-90" />
                    </button>
                  </Hint>
                )}

                {showMiniMap && (
                  <MiniMap
                    pdf={pdf} page={page} onJump={setPage}
                    pos={layout.miniMapPos}
                    onClose={() => setLayout({ miniMapVisible: false })}
                  />
                )}
                {!isGallery && <FloatingToolPalette tool={tool} setTool={setTool} forceShow={powerMode} />}

                {focusMode && (
                  <button
                    onClick={() => setFocusMode(false)}
                    className="absolute right-4 top-4 z-50 flex items-center gap-1.5 rounded-full glass px-3 py-1.5 text-xs font-medium shadow-lg hover:bg-card transition"
                  >
                    <Maximize2 className="h-3.5 w-3.5" /> Exit focus
                  </button>
                )}

                {ctxMenu && (
                  <ContextMenu
                    x={ctxMenu.x} y={ctxMenu.y}
                    hasTarget={!!(ctxMenu.annoId || selected)}
                    anno={ctxMenu.annoId ? annotations.find((a) => a.id === ctxMenu.annoId) : selected}
                    updateAnno={updateAnno}
                    hidden={(ctxMenu.annoId ? annotations.find((a) => a.id === ctxMenu.annoId) : selected)?.hidden}
                    locked={(ctxMenu.annoId ? annotations.find((a) => a.id === ctxMenu.annoId) : selected)?.locked}
                    hasClipboard={!!styleClipboard.current}
                    onClose={() => setCtxMenu(null)}
                    onAction={handleCtxAction}
                  />
                )}

                {activeNote && activeNote.type === "note" && (
                  <StickyNoteEditor
                    note={activeNote}
                    onChange={(text) => updateAnno(activeNote.id, { text } as any)}
                    onClose={() => setActiveNoteId(null)}
                    onDelete={() => { deleteAnno(activeNote.id); setActiveNoteId(null); }}
                    onUpdateFull={(patch) => updateAnno(activeNote.id, patch as any)}
                  />
                )}

                {isAiOpen && (
                  <div
                    style={{ width: isCompactShell ? undefined : aiWidth }}
                    className={cn(
                      "h-full border-l border-border bg-card/40 backdrop-blur transition-[width] duration-300 shrink-0 relative",
                      isCompactShell ? "fixed inset-0 z-50 w-full shadow-none bg-background" : ""
                    )}
                  >
                    {/* Resizer Handle */}
                    {!isCompactShell && (
                      <Hint label="Drag to resize · Double-click to reset" side="left">
                        <div
                          onMouseDown={startAiResize}
                          onDoubleClick={resetAiWidth}
                          className={cn(
                            "absolute left-0 inset-y-0 w-2 cursor-col-resize z-50 group",
                            "before:absolute before:inset-y-0 before:left-1/2 before:-translate-x-1/2 before:w-[1px] before:bg-border/50 before:transition-all",
                            "hover:before:bg-primary hover:before:w-[2px] hover:before:shadow-[0_0_10px_rgba(59,130,246,0.5)]",
                            isAiResizing && "before:bg-primary before:w-[3px] before:shadow-[0_0_15px_rgba(59,130,246,0.8)]"
                          )}
                        />
                      </Hint>
                    )}
                    <AiPanel
                      pdfId={id}
                      page={page}
                      getPageText={getPageText}
                      getDocText={ensurePdfText}
                      variant="sidebar"
                      initialPrompt={aiPrompt}
                      initialScope={aiScope}
                      onClose={() => { setIsAiOpen(false); setAiPrompt(undefined); }}
                    />
                  </div>
                )}
              </div>
            </div>
          </div>
        </div>
      </div>

      <OrganizePagesModal
        open={organizeModalOpen}
        onOpenChange={setOrganizeModalOpen}
        pdfSourceUrl={pdfSourceUrl}
        pageCount={pageCount}
        docId={id}
        docName={docName}
      />
      <SecurityModal
        open={securityModalOpen}
        onOpenChange={setSecurityModalOpen}
        pdfSourceUrl={pdfSourceUrl}
        docName={docName}
      />
      <ConvertModal
        open={convertModalOpen}
        onOpenChange={setConvertModalOpen}
        mode={convertMode}
        pdf={pdf}
        docName={docName}
        annotations={annotations}
      />
    </>
  );
}

function toolCursor(tool: Tool): string {
  switch (tool) {
    case "select": return "cursor-default";
    case "pen":
    case "pencil":
    case "brush":
    case "calligraphy": return "cursor-tool-pen";
    case "highlighter": return "cursor-tool-highlighter";
    case "text": return "cursor-text";
    case "note": return "cursor-copy";
    case "eraser": return "cursor-tool-eraser";
    default: return "cursor-default";
  }
}


// Local skeleton removed — use <PageSkeleton /> from @/components/loading.

function ErrorState({ message, spaceId }: { message: string; spaceId: string }) {
  return (
    <div className="mt-20 max-w-md text-center">
      <div className="mx-auto mb-3 flex h-12 w-12 items-center justify-center rounded-2xl bg-destructive/10 text-destructive text-xl">!</div>
      <h2 className="text-lg font-semibold">Couldn't open this PDF</h2>
      <p className="mt-2 text-sm text-muted-foreground">{message}</p>
      <div className="mt-4 flex items-center justify-center gap-2">
        <button 
          onClick={() => window.location.reload()} 
          className="inline-flex items-center gap-1.5 rounded-md bg-primary px-3 py-1.5 text-xs font-medium text-primary-foreground hover:bg-primary/90"
        >
          <RefreshCw className="h-3.5 w-3.5" />
          Refresh
        </button>
        <Link to="/$spaceId/dashboard" params={{ spaceId } as any} className="inline-block rounded-md border border-border px-3 py-1.5 text-xs font-medium hover:bg-muted">Go to Dashboard</Link>
        <Link to="/" className="inline-block rounded-md border border-border px-3 py-1.5 text-xs font-medium hover:bg-muted">Upload another</Link>
      </div>
    </div>
  );
}

function HeaderActionBtn({
  onClick, icon: Icon, label, title, active, compact, iconOnly,
}: {
  onClick: () => void;
  icon: React.ElementType;
  label: string;
  title: string;
  active?: boolean;
  compact?: boolean;
  iconOnly?: boolean;
}) {
  const showLabel = !iconOnly && !compact;
  return (
    <Hint label={title} side="bottom">
      <button
        onClick={onClick}
        aria-label={label}
        aria-pressed={!!active}
        className={`inline-flex h-8 shrink-0 items-center justify-center gap-1.5 rounded-md ${showLabel ? "px-2.5" : "w-8 px-0"} text-xs font-medium transition-colors ${active
            ? "bg-primary/12 text-primary"
            : "text-muted-foreground hover:bg-muted hover:text-foreground"
          }`}
      >
        <Icon className="h-3.5 w-3.5" />
        {showLabel && <span>{label}</span>}
      </button>
    </Hint>
  );
}


