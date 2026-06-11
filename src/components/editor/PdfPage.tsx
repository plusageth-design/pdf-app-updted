import { useEffect, useMemo, useRef, useState } from "react";
import { createPortal, flushSync } from "react-dom";
import { pdfjsLib } from "@/lib/pdfjs";
import {
  Stage, Layer, Line, Rect, Ellipse, Arrow, Text as KText, Group, Circle as KCircle,
  Transformer, Image as KonvaImage,
} from "react-konva";
import type Konva from "konva";
import type { Anno, Tool, TextAnno } from "@/lib/annotation-store";
import {
  Trash2, Copy, ArrowUp, ArrowDown, Lock, Unlock, RotateCw, Share2, Sparkles,
  AlignLeft, AlignCenter, AlignRight, AlignJustify, Paintbrush, ClipboardPaste, Pencil, Layers,
  Bold, Italic, Underline as UnderlineIcon, BringToFront, Pin, 
  Group as GroupIcon, Ungroup as UngroupIcon
} from "lucide-react";
import { TextAnnotationLayer } from "./TextAnnotationLayer";
import { toast } from "sonner";
import { cn } from "@/lib/utils";
import { Hint } from "@/components/ui/hint";

type Props = {
  pdf: any;
  pageNumber: number;
  zoom: number;
  tool: Tool;
  color: string;
  size: number;
  opacity: number;
  snap: boolean;
  annotations: Anno[];
  selectedIds: string[];
  setSelectedIds: (ids: string[]) => void;
  addAnno: (a: Anno) => void;
  updateAnno: (id: string, patch: Partial<Anno>, useHistory?: boolean) => void;
  deleteAnnosAt: (x: number, y: number) => void;
  searchQuery?: string;
  activeMatch?: number;
  onMatchesChange?: (count: number) => void;
  onContextMenu?: (e: { x: number; y: number; annoId: string | null }) => void;
  onPageReady?: (info: { width: number; height: number; pageNumber: number }) => void;
  openNote?: (id: string) => void;
  onQuickAction?: (a: string) => void;
  setTool?: (t: Tool) => void;
  deleteAnno?: (id: string) => void;
  hasCtxMenu?: boolean;
};

const GRID = 20;
const SNAP_THRESHOLD = 6;
const snapVal = (v: number, on: boolean) => (on ? Math.round(v / GRID) * GRID : v);

// Bezier-smooth raw points using Catmull-Rom-like sampling and pressure simulation
function smoothPoints(raw: number[]): number[] {
  if (raw.length < 6) return raw;
  const out: number[] = [raw[0], raw[1]];
  for (let i = 2; i < raw.length - 2; i += 2) {
    const x = (raw[i] + raw[i + 2]) / 2;
    const y = (raw[i + 1] + raw[i + 3]) / 2;
    out.push(x, y);
  }
  out.push(raw[raw.length - 2], raw[raw.length - 1]);
  return out;
}
// Calculate bounding box for any annotation type with strict type checks
function bboxOf(a: Anno): { x: number; y: number; w: number; h: number } | null {
  if (a.type === "text" || a.type === "image" || a.type === "signature" || a.type === "stamp" || a.type === "note") {
    const d = a as any;
    return { x: d.x, y: d.y, w: d.width || d.w || 100, h: d.height || d.h || 40 };
  }
  if (a.type === "rect" || a.type === "circle") {
    const d = a as any;
    const x1 = Math.min(d.x, d.x + d.w), x2 = Math.max(d.x, d.x + d.w);
    const y1 = Math.min(d.y, d.y + d.h), y2 = Math.max(d.y, d.y + d.h);
    return { x: x1, y: y1, w: x2 - x1, h: y2 - y1 };
  }
  if (a.type === "line" || a.type === "arrow") {
    const d = a as any;
    const x1 = Math.min(d.x1, d.x2), x2 = Math.max(d.x1, d.x2);
    const y1 = Math.min(d.y1, d.y2), y2 = Math.max(d.y1, d.y2);
    return { x: x1, y: y1, w: x2 - x1, h: y2 - y1 };
  }
  if (["pen", "highlighter", "pencil", "brush", "calligraphy"].includes(a.type)) {
    const d = a as any;
    if (!d.points || d.points.length < 2) return null;
    let minX = d.points[0], maxX = d.points[0];
    let minY = d.points[1], maxY = d.points[1];
    for (let i = 0; i < d.points.length; i += 2) {
      minX = Math.min(minX, d.points[i]);
      maxX = Math.max(maxX, d.points[i]);
      minY = Math.min(minY, d.points[i + 1]);
      maxY = Math.max(maxY, d.points[i + 1]);
    }
    return { x: minX, y: minY, w: maxX - minX, h: maxY - minY };
  }
  return null;
}

function URLImage({ imageInfo, commonProps }: { imageInfo: { src: string, x: number, y: number, w: number, h: number }, commonProps: any }) {
  const [img, setImg] = useState<HTMLImageElement | undefined>(undefined);
  useEffect(() => {
    const i = new window.Image();
    i.src = imageInfo.src;
    i.onload = () => setImg(i);
  }, [imageInfo.src]);
  
  return (
    <KonvaImage
      {...commonProps}
      image={img}
      x={imageInfo.x}
      y={imageInfo.y}
      width={imageInfo.w}
      height={imageInfo.h}
      onTransformEnd={(e: any) => {
        const n = e.target;
        commonProps.onTransformEndCustom?.(n);
      }}
    />
  );
}

function QBtn({ 
  icon: Icon, label, onClick, className, danger, active 
}: { 
  icon: any, label: string, onClick: () => void, className?: string, danger?: boolean, active?: boolean 
}) {
  return (
    <Hint label={label} side="top">
      <button
        onClick={onClick}
        className={cn(
          "flex h-7 w-7 items-center justify-center rounded-md transition-all active:scale-90",
          active ? "bg-primary text-primary-foreground" : "text-muted-foreground hover:bg-muted hover:text-foreground",
          danger && "hover:bg-destructive hover:text-destructive-foreground",
          className
        )}
      >
        <Icon className="h-3.5 w-3.5" />
      </button>
    </Hint>
  );
}

export function PdfPage(props: Props) {
  const [isDragging, setIsDragging] = useState(false);
  const lastDragPos = useRef({ x: 0, y: 0 });
  const initialGroupState = useRef<{ id: string, x: number, y: number }[]>([]);
  const totalDragDelta = useRef({ x: 0, y: 0 });
  const {
    pdf, pageNumber, zoom, tool, color, size, opacity, snap, annotations,
    selectedIds, setSelectedIds, addAnno, updateAnno, deleteAnnosAt,
    searchQuery, activeMatch = 0, onMatchesChange, onContextMenu, onPageReady, openNote, 
    onQuickAction, setTool, deleteAnno, hasCtxMenu,
  } = props;

  const wrapRef = useRef<HTMLDivElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const stageRef = useRef<Konva.Stage>(null);
  const transformerRef = useRef<Konva.Transformer>(null);
  const [isVisible, setIsVisible] = useState(false);
  const [size2, setSize2] = useState({ w: 800, h: 1100 });
  const [drawing, setDrawing] = useState<Anno | null>(null);
  const [editingText, setEditingText] = useState<{ id: string; x: number; y: number; value: string; fontSize: number; color: string } | null>(null);
  const [loading, setLoading] = useState(true);
  const [textItems, setTextItems] = useState<{ str: string; x: number; y: number; w: number; h: number }[]>([]);
  const [guides, setGuides] = useState<{ v: number[]; h: number[] }>({ v: [], h: [] });
  const [spaceDown, setSpaceDown] = useState(false);
  const [panOffset, setPanOffset] = useState({ x: 0, y: 0 });
  const panState = useRef<{ active: boolean; sx: number; sy: number; ox: number; oy: number }>({ active: false, sx: 0, sy: 0, ox: 0, oy: 0 });
  const [editingId, setEditingId] = useState<string | null>(null);
  const [dragTick, setDragTick] = useState(0); // To force re-render during real-time dragging

  const isSelectable = tool === "select";
  const [selection, setSelection] = useState<{ text: string; x: number; y: number } | null>(null);
  const [selectionRect, setSelectionRect] = useState<{ x: number; y: number; w: number; h: number } | null>(null);

  // SEARCH LOGIC (Moved up for scope availability)
  const queryLow = (searchQuery || "").toLowerCase().trim();
  const matches = useMemo(() => 
    queryLow.length >= 2 ? textItems.filter((t) => t.str.toLowerCase().includes(queryLow)) : []
  , [textItems, queryLow]);

  // Listen for native selection changes to perfectly capture double-clicks and dragging
  useEffect(() => {
    if (tool !== "text-select") return;

    const handleSelChange = () => {
      const sel = window.getSelection();
      if (!sel || sel.isCollapsed || !wrapRef.current) {
        setSelection(null);
        return;
      }
      
      const isInside = 
        sel.containsNode(wrapRef.current, true) || 
        (sel.anchorNode && wrapRef.current.contains(sel.anchorNode)) ||
        (sel.focusNode && wrapRef.current.contains(sel.focusNode));
        
      if (!isInside) {
        setSelection(null);
        return;
      }

      try {
        const range = sel.getRangeAt(0);
        const rect = range.getBoundingClientRect();
        const wrapRect = wrapRef.current.getBoundingClientRect();
        
        // Prevent flashing if the selection box isn't fully formed
        if (rect.width === 0 && rect.height === 0) return;
        
        const text = sel.toString().trim();
        if (!text) {
          setSelection(null);
          return;
        }

        setSelection({
          text,
          x: rect.left - wrapRect.left + rect.width / 2,
          y: rect.top - wrapRect.top
        });
      } catch (e) {
        setSelection(null);
      }
    };

    document.addEventListener("selectionchange", handleSelChange);
    return () => document.removeEventListener("selectionchange", handleSelChange);
  }, [tool]);

  // Handle Global Find & Replace Events
  useEffect(() => {
    const handleReplace = (e: any) => {
      const { find, replace, all } = e.detail;
      if (!find || !matches.length) return;

      const toReplace = all ? matches : [matches[activeMatch]];
      
      toReplace.forEach((m) => {
        // 1. Create a white mask to cover original text
        const maskId = Math.random().toString(36).slice(2, 10);
        addAnno({
          id: maskId,
          page: pageNumber,
          type: "rect",
          x: m.x - 1,
          y: m.y - 1,
          w: m.w + 2,
          h: m.h + 2,
          color: "#ffffff",
          fill: "#ffffff",
          size: 0,
          opacity: 1,
          locked: true,
        } as any);

        // 2. Create new text overlay
        const textId = Math.random().toString(36).slice(2, 10);
        addAnno({
          id: textId,
          page: pageNumber,
          type: "text",
          x: m.x,
          y: m.y,
          text: replace,
          fontSize: m.h,
          color: "#000000",
          fontFamily: "Inter, sans-serif",
          opacity: 1,
          fontWeight: 400,
        } as any);
      });

      toast.success(`Replaced ${toReplace.length} occurrence(s)`);
    };

    window.addEventListener("inkwell-replace", handleReplace);
    return () => window.removeEventListener("inkwell-replace", handleReplace);
  }, [matches, activeMatch, pageNumber, addAnno]);

  // Intersection Observer to only render when visible
  useEffect(() => {
    const el = wrapRef.current;
    if (!el || typeof IntersectionObserver === "undefined") { setIsVisible(true); return; }
    const io = new IntersectionObserver(
      (entries) => {
        if (entries[0].isIntersecting) {
          setIsVisible(true);
          io.disconnect();
        }
      },
      { rootMargin: "1000px" } // Load early
    );
    io.observe(el);
    return () => io.disconnect();
  }, []);

  // Render PDF page + extract text layer
  useEffect(() => {
    if (!isVisible) return;
    let cancelled = false;
    let renderTask: any = null;
    setLoading(true);
    (async () => {
      if (!pdf) return;
      try {
        const page = await pdf.getPage(pageNumber);
        const dpr = Math.min(window.devicePixelRatio || 1, 2);
        const baseScale = zoom * 1.5;
        const viewport = page.getViewport({ scale: baseScale * dpr });
        const cssViewport = page.getViewport({ scale: baseScale });
        if (cancelled) return;
        const canvas = canvasRef.current;
        if (!canvas) {
          // If canvas is not yet available but we are visible, we might need a re-render
          setLoading(false);
          return;
        }
        const ctx = canvas.getContext("2d")!;
        canvas.width = viewport.width;
        canvas.height = viewport.height;
        canvas.style.width = `${cssViewport.width}px`;
        canvas.style.height = `${cssViewport.height}px`;
        setSize2({ w: cssViewport.width, h: cssViewport.height });
        renderTask = page.render({ canvasContext: ctx, viewport, canvas });
        await renderTask.promise;

        const tc = await page.getTextContent();
        const items: { str: string; x: number; y: number; w: number; h: number }[] = [];
        for (const item of tc.items as any[]) {
          if (!item.str) continue;
          const tx = pdfjsLib.Util.transform(cssViewport.transform, item.transform);
          const fontHeight = Math.hypot(tx[2], tx[3]);
          items.push({ str: item.str, x: tx[4], y: tx[5] - fontHeight, w: item.width * baseScale, h: fontHeight });
        }
        if (!cancelled) {
          setTextItems(items);
          setLoading(false);
          onPageReady?.({ width: cssViewport.width, height: cssViewport.height, pageNumber });
        }
      } catch {
        if (!cancelled) setLoading(false);
      }
    })();
    return () => { cancelled = true; renderTask?.cancel?.(); };
  }, [pdf, pageNumber, zoom, isVisible]);

  // Selection transformer (multi-select)
  useEffect(() => {
    const stage = stageRef.current;
    const tr = transformerRef.current;
    if (!stage || !tr) return;
    if (!selectedIds.length || tool !== "select") {
      tr.nodes([]); tr.getLayer()?.batchDraw(); return;
    }
    const nodes = selectedIds.map((id) => stage.findOne(`#${id}`)).filter(Boolean) as any[];
    tr.nodes(nodes);
    tr.getLayer()?.batchDraw();
  }, [selectedIds, annotations, tool]);

  // Space bar pan
  useEffect(() => {
    const dn = (e: KeyboardEvent) => {
      if (e.code === "Space" && !(e.target as HTMLElement).matches("input,textarea")) {
        e.preventDefault(); setSpaceDown(true);
      }
    };
    const up = (e: KeyboardEvent) => { if (e.code === "Space") setSpaceDown(false); };
    window.addEventListener("keydown", dn);
    window.addEventListener("keyup", up);
    return () => { window.removeEventListener("keydown", dn); window.removeEventListener("keyup", up); };
  }, []);

  const stagePos = (e: any) => {
    const stage = e.target.getStage();
    const pos = stage.getPointerPosition();
    // Return the unscaled, relative position so it's immune to zoom changes
    return { x: pos.x / zoom, y: pos.y / zoom };
  };

  const onMouseDown = (e: any) => {
    if (editingText) return;
    if (e.evt && e.evt.button === 2) return;
    if (spaceDown || e.evt?.button === 1) {
      panState.current = { active: true, sx: e.evt.clientX, sy: e.evt.clientY, ox: panOffset.x, oy: panOffset.y };
      return;
    }
    const { x, y } = stagePos(e);
    const sx = snapVal(x, snap), sy = snapVal(y, snap);
    const id = Math.random().toString(36).slice(2, 10);

    if (tool === "select") {
      if (e.target === e.target.getStage()) {
        if (!e.evt.shiftKey) setSelectedIds([]);
        setSelectionRect({ x: sx, y: sy, w: 0, h: 0 });
      }
      return;
    }
    if (tool === "eraser") { deleteAnnosAt(x, y); return; }
    if (tool === "pen" || tool === "highlighter") {
      setDrawing({ id, page: pageNumber, type: tool, points: [sx, sy], color, size: tool === "highlighter" ? size * 3 : size, opacity: tool === "highlighter" ? Math.min(0.4, opacity * 0.5) : opacity } as Anno);
    } else if (tool === "rect" || tool === "area-highlight") {
      setDrawing({ id, page: pageNumber, type: "rect", x: sx, y: sy, w: 0, h: 0, color, size, opacity: tool === "area-highlight" ? 0.3 : opacity, fill: tool === "area-highlight" ? color : undefined } as Anno);
    } else if (tool === "underline") {
      setDrawing({ id, page: pageNumber, type: "line", x1: sx, y1: sy, x2: sx, y2: sy, color, size: 2, opacity: 0.8 } as Anno);
    } else if (tool === "pencil" || tool === "brush" || tool === "calligraphy") {
      setDrawing({ id, page: pageNumber, type: tool as any, points: [sx, sy], color, size: tool === "brush" ? size * 3 : tool === "pencil" ? size * 0.6 : size, opacity: tool === "pencil" ? 0.7 : opacity } as Anno);
    } else if (tool === "circle") {
      setDrawing({ id, page: pageNumber, type: "circle", x: sx, y: sy, w: 0, h: 0, color, size, opacity } as Anno);
    } else if (tool === "line" || tool === "arrow") {
      setDrawing({ id, page: pageNumber, type: tool, x1: sx, y1: sy, x2: sx, y2: sy, color, size, opacity } as Anno);
    } else if (tool === "text") {
      // Text creation is handled by <TextAnnotationLayer />. Don't draw on Konva.
      return;
    } else if (tool === "note") {
      addAnno({ id, page: pageNumber, type: "note", x: sx, y: sy, text: "", color: "#f59e0b", opacity: 1 } as Anno);
      openNote?.(id);
    }
  };

  const onMouseMove = (e: any) => {
    if (panState.current.active) {
      const dx = e.evt.clientX - panState.current.sx;
      const dy = e.evt.clientY - panState.current.sy;
      setPanOffset({ x: panState.current.ox + dx, y: panState.current.oy + dy });
      return;
    }
    const { x, y } = stagePos(e);
    const sx = snapVal(x, snap), sy = snapVal(y, snap);

    if (selectionRect) {
      setSelectionRect({ ...selectionRect, w: sx - selectionRect.x, h: sy - selectionRect.y });
      return;
    }
    if (!drawing) return;
    if (drawing.type === "pen" || drawing.type === "highlighter" || drawing.type === "pencil" || drawing.type === "brush" || drawing.type === "calligraphy") {
      setDrawing({ ...drawing, points: [...(drawing as any).points, sx, sy] });
    } else if (drawing.type === "rect" || drawing.type === "circle") {
      setDrawing({ ...drawing, w: sx - (drawing as any).x, h: sy - (drawing as any).y } as Anno);
    } else if (drawing.type === "line" || drawing.type === "arrow") {
      // shift = constrain 45deg
      let nx = sx, ny = sy;
      if (e.evt?.shiftKey) {
        const dx = sx - (drawing as any).x1, dy = sy - (drawing as any).y1;
        const ang = Math.round(Math.atan2(dy, dx) / (Math.PI / 4)) * (Math.PI / 4);
        const len = Math.hypot(dx, dy);
        nx = (drawing as any).x1 + Math.cos(ang) * len;
        ny = (drawing as any).y1 + Math.sin(ang) * len;
      }
      setDrawing({ ...drawing, x2: nx, y2: ny } as Anno);
    }
  };

  const onMouseUp = (e: any) => {
    if (panState.current.active) { panState.current.active = false; return; }
    if (selectionRect) {
      const { x, y, w, h } = selectionRect;
      const x1 = Math.min(x, x + w), x2 = Math.max(x, x + w);
      const y1 = Math.min(y, y + h), y2 = Math.max(y, y + h);
      
      const inBox: string[] = [];
      annotations.forEach((a) => {
        if (a.page !== pageNumber) return;
        const b = bboxOf(a);
        if (!b) return;
        
        // Overlap check: !(A.x2 < B.x1 || A.x1 > B.x2 || A.y2 < B.y1 || A.y1 > B.y2)
        const overlap = !(b.x + b.w < x1 || b.x > x2 || b.y + b.h < y1 || b.y > y2);
        
        if (overlap) {
          if (a.groupId) {
            // Include entire group
            annotations.filter(x => x.groupId === a.groupId).forEach(x => {
              if (!inBox.includes(x.id)) inBox.push(x.id);
            });
          } else {
            if (!inBox.includes(a.id)) inBox.push(a.id);
          }
        }
      });
      if (inBox.length) {
        if (e.evt?.shiftKey) setSelectedIds(Array.from(new Set([...selectedIds, ...inBox])));
        else setSelectedIds(inBox);
      }
      setSelectionRect(null);
      return;
    }
    if (drawing) {
      let final = drawing;
      if (drawing.type === "pen") {
        final = { ...drawing, points: smoothPoints((drawing as any).points) } as Anno;
      }
      addAnno(final); setDrawing(null);
    }
  };

  // Wheel zoom-to-cursor (bubbles to parent via custom event)
  const onWheel = (e: any) => {
    if (!(e.evt.ctrlKey || e.evt.metaKey)) return;
    e.evt.preventDefault();
    const dir = e.evt.deltaY > 0 ? -1 : 1;
    wrapRef.current?.dispatchEvent(new CustomEvent("inkwell-zoom", { detail: { dir }, bubbles: true }));
  };

  const handleContextMenu = (e: any) => {
    e.evt.preventDefault();
    const stage = e.target.getStage();
    const target = e.target;
    const annoId = target && target.id ? target.id() : null;
    const containerRect = stage.container().getBoundingClientRect();
    onContextMenu?.({ x: containerRect.left + e.evt.offsetX, y: containerRect.top + e.evt.offsetY, annoId: annoId || null });
    if (annoId) setSelectedIds([annoId]);
  };

  // Compute alignment guides
  const computeGuides = (movingId: string, bx: number, by: number, bw: number, bh: number) => {
    const v: number[] = []; const h: number[] = [];
    const targetsX = [bx, bx + bw / 2, bx + bw];
    const targetsY = [by, by + bh / 2, by + bh];
    annotations.forEach((a) => {
      if (a.id === movingId) return;
      const b = bboxOf(a); if (!b) return;
      const ox = [b.x, b.x + b.w / 2, b.x + b.w];
      const oy = [b.y, b.y + b.h / 2, b.y + b.h];
      ox.forEach((vx) => targetsX.forEach((tx) => { if (Math.abs(vx - tx) < SNAP_THRESHOLD) v.push(vx); }));
      oy.forEach((vy) => targetsY.forEach((ty) => { if (Math.abs(vy - ty) < SNAP_THRESHOLD) h.push(vy); }));
    });
    return { v, h };
  };

  const handleMoveGroupStart = (sourceId: string) => {
    const target = annotations.find(x => x.id === sourceId);
    if (!target?.groupId) return;
    const stage = stageRef.current;

    const members = annotations.filter(x => x.groupId === target.groupId && x.id !== sourceId);
    // Capture the ACTUAL Konva node position (handles circle center vs rect top-left)
    initialGroupState.current = members.map(m => {
      const node = stage?.findOne(`#${m.id}`);
      return { id: m.id, x: node?.x() ?? (m as any).x ?? 0, y: node?.y() ?? (m as any).y ?? 0 };
    });
  };

  const handleMoveGroup = (sourceId: string, dx: number, dy: number, isFinished: boolean = false) => {
    // dx/dy are in UNSCALED (zoom=1) units from TextAnnotationLayer
    const target = annotations.find(x => x.id === sourceId);
    if (!target?.groupId) return;

    const stage = stageRef.current;
    const isPenLike = (t: string) => ["pen", "highlighter", "pencil", "brush", "calligraphy"].includes(t);
    const isLineLike = (t: string) => t === "line" || t === "arrow";

    if (isFinished) {
      initialGroupState.current.forEach(init => {
        const m = annotations.find(x => x.id === init.id);
        if (!m || m.locked || m.type === "text") return;
        const node = stage?.findOne(`#${m.id}`);

        if (isPenLike(m.type)) {
          updateAnno(m.id, {
            points: (m as any).points.map((p: number, i: number) => i % 2 === 0 ? p + dx : p + dy)
          } as any);
          node?.position({ x: 0, y: 0 }); // stroke offset baked in → safe to reset
        } else if (isLineLike(m.type)) {
          updateAnno(m.id, {
            x1: (m as any).x1 + dx, y1: (m as any).y1 + dy,
            x2: (m as any).x2 + dx, y2: (m as any).y2 + dy
          } as any);
          node?.position({ x: 0, y: 0 });
        } else {
          // Absolute element: use annotation state x + delta (not node.x(), which
          // is CENTER for circles but state expects TOP-LEFT)
          updateAnno(m.id, { x: (m as any).x + dx, y: (m as any).y + dy } as any);
        }
      });
      setDragTick(t => t + 1);
    } else {
      // Real-time preview for Konva nodes during text-driven drag
      initialGroupState.current.forEach(init => {
        const m = annotations.find(x => x.id === init.id);
        if (!m || m.locked || m.type === "text") return;
        const node = stage?.findOne(`#${m.id}`);
        if (node) {
          node.x(init.x + dx);
          node.y(init.y + dy);
        }
      });
      setDragTick(t => t + 1);
    }
  };
  const renderAnno = (a: Anno) => {
    if (a.hidden) return null;
    const locked = !!a.locked;
    const common: any = {
      id: a.id,
      key: a.id,
      opacity: a.opacity ?? 1,
      rotation: a.rotation || 0,
      draggable: isSelectable && !locked,
      listening: true,
      onClick: (e: any) => {
        if (!isSelectable) return;
        let idsToSelect = [a.id];
        if (a.groupId) {
          idsToSelect = annotations.filter(x => x.groupId === a.groupId).map(x => x.id);
        }

        if (e.evt.shiftKey) {
          const combined = new Set([...selectedIds]);
          idsToSelect.forEach(id => {
            if (combined.has(id)) combined.delete(id);
            else combined.add(id);
          });
          setSelectedIds(Array.from(combined));
        } else {
          setSelectedIds(idsToSelect);
        }
      },
      onTap: () => {
        if (!isSelectable) return;
        if (a.groupId) {
          setSelectedIds(annotations.filter(x => x.groupId === a.groupId).map(x => x.id));
        } else {
          setSelectedIds([a.id]);
        }
      },
      onMouseEnter: (e: any) => {
        if (!isSelectable || locked || isDragging) return;
        const stage = e.target.getStage();
        if (stage) stage.container().style.cursor = "grab";
      },
      onMouseLeave: (e: any) => {
        if (isDragging) return;
        const stage = e.target.getStage();
        if (stage) stage.container().style.cursor = "";
      },
      onDragStart: (e: any) => {
        setIsDragging(true);
        const node = e.target;
        const stage = node.getStage();
        if (stage) stage.container().style.cursor = "move";
        // Store the node's current UNSCALED position as the drag origin
        lastDragPos.current = { x: node.x(), y: node.y() };
        totalDragDelta.current = { x: 0, y: 0 };

        if (a.groupId) {
          // Capture ACTUAL Konva node positions (handles circle center vs rect top-left)
          const stage = stageRef.current;
          const members = annotations.filter(x => x.groupId === a.groupId && x.id !== a.id);
          initialGroupState.current = members.map(m => {
            const node = stage?.findOne(`#${m.id}`);
            return { id: m.id, x: node?.x() ?? (m as any).x ?? 0, y: node?.y() ?? (m as any).y ?? 0 };
          });
        }
      },
      onDragMove: (e: any) => {
        const node = e.target;
        const stage = node.getStage();

        // Pure unscaled delta from drag origin
        const totalDx = node.x() - lastDragPos.current.x;
        const totalDy = node.y() - lastDragPos.current.y;

        // Guides (use scaled client rect)
        const bb = node.getClientRect({ relativeTo: stage });
        const g = computeGuides(a.id, bb.x / zoom, bb.y / zoom, bb.width / zoom, bb.height / zoom);
        setGuides(g);

        if (a.groupId) {
          // Visually move all other group members in real-time
          initialGroupState.current.forEach(init => {
            const m = annotations.find(x => x.id === init.id);
            if (!m || m.locked) return;

            if (m.type === "text") {
              // Text is DOM — move via CSS in scaled space
              const el = document.querySelector(`[data-text-id="${m.id}"]`) as HTMLElement;
              if (el) {
                el.style.left = `${(init.x + totalDx) * zoom}px`;
                el.style.top  = `${(init.y + totalDy) * zoom}px`;
              }
            } else {
              // Konva nodes — move in unscaled layer space
              const gn = stage?.findOne(`#${m.id}`);
              if (gn) {
                gn.x(init.x + totalDx);
                gn.y(init.y + totalDy);
              }
            }
          });
        }

        setDragTick(t => t + 1);
      },
      onDragEnd: (e: any) => {
        const node = e.target;

        // Delta in unscaled layer space
        const finalDx = node.x() - lastDragPos.current.x;
        const finalDy = node.y() - lastDragPos.current.y;

        const isPenLike = (t: string) => ["pen", "highlighter", "pencil", "brush", "calligraphy"].includes(t);
        const isLineLike = (t: string) => t === "line" || t === "arrow";

        // Use flushSync to commit annotation state SYNCHRONOUSLY before
        // setIsDragging/setGuides/setDragTick can trigger a re-render with stale data.
        // Without this, React re-renders with old annotation x/y → element snaps back.
        flushSync(() => {
          if (a.groupId) {
            const stage = node.getStage();
            const groupMembers = annotations.filter(x => x.groupId === a.groupId);

            // Commit all non-text group members
            groupMembers.forEach(m => {
              if (m.locked || m.type === "text") return;
              const mNode = stage?.findOne(`#${m.id}`);

              if (isPenLike(m.type)) {
                updateAnno(m.id, {
                  points: (m as any).points.map((p: number, i: number) =>
                    i % 2 === 0 ? p + finalDx : p + finalDy
                  )
                } as any);
                mNode?.position({ x: 0, y: 0 });
              } else if (isLineLike(m.type)) {
                updateAnno(m.id, {
                  x1: (m as any).x1 + finalDx, y1: (m as any).y1 + finalDy,
                  x2: (m as any).x2 + finalDx, y2: (m as any).y2 + finalDy
                } as any);
                mNode?.position({ x: 0, y: 0 });
              } else {
                // Absolute element: use annotation state x + delta
                // (not mNode.x() — that's CENTER for circles, state expects TOP-LEFT)
                updateAnno(m.id, { x: (m as any).x + finalDx, y: (m as any).y + finalDy } as any);
              }
            });

            // Commit the dragged node itself
            if (isPenLike(a.type)) {
              updateAnno(a.id, {
                points: (a as any).points.map((p: number, i: number) =>
                  i % 2 === 0 ? p + finalDx : p + finalDy
                )
              } as any);
              node.position({ x: 0, y: 0 });
            } else if (isLineLike(a.type)) {
              updateAnno(a.id, {
                x1: (a as any).x1 + finalDx, y1: (a as any).y1 + finalDy,
                x2: (a as any).x2 + finalDx, y2: (a as any).y2 + finalDy
              } as any);
              node.position({ x: 0, y: 0 });
            } else {
              updateAnno(a.id, { x: (a as any).x + finalDx, y: (a as any).y + finalDy } as any);
            }

          } else {
            // Single element
            if (isPenLike(a.type)) {
              updateAnno(a.id, {
                points: (a as any).points.map((p: number, i: number) =>
                  i % 2 === 0 ? p + finalDx : p + finalDy
                )
              } as any);
              node.position({ x: 0, y: 0 });
            } else if (isLineLike(a.type)) {
              updateAnno(a.id, {
                x1: (a as any).x1 + finalDx, y1: (a as any).y1 + finalDy,
                x2: (a as any).x2 + finalDx, y2: (a as any).y2 + finalDy
              } as any);
              node.position({ x: 0, y: 0 });
            } else {
              updateAnno(a.id, { x: (a as any).x + finalDx, y: (a as any).y + finalDy } as any);
            }
          }
        });

        flushSync(() => {
          setIsDragging(false);
          setGuides({ v: [], h: [] });
          const stage = node.getStage();
          if (stage) stage.container().style.cursor = "grab";
          setDragTick(t => t + 1);
        });
      },
    };
    if (["pen", "highlighter", "pencil", "brush", "calligraphy"].includes(a.type)) {
      const isHigh = a.type === "highlighter";
      const isBrush = a.type === "brush";
      const isCalli = a.type === "calligraphy";
      const isPencil = a.type === "pencil";
      
      return (
        <Line 
          {...common} 
          x={0} y={0}
          points={(a as any).points} 
          stroke={(a as any).color} 
          strokeWidth={(a as any).size} 
          tension={isCalli ? 0.2 : 0.5} 
          bezier={!isCalli}
          lineCap={isCalli ? "butt" : "round"} 
          lineJoin="round" 
          globalCompositeOperation={isHigh ? "multiply" : "source-over"} 
          hitStrokeWidth={Math.max(12, (a as any).size + 6)} 
          shadowBlur={isBrush ? 4 : 0}
          shadowColor={isBrush ? (a as any).color : undefined}
          shadowOpacity={isBrush ? 0.3 : 0}
        />
      );
    }
    const dashFor = (s?: string, w?: number) =>
      s === "dashed" ? [Math.max(6, (w || 2) * 3), Math.max(4, (w || 2) * 2)]
      : s === "dotted" ? [1, Math.max(3, (w || 2) * 1.5)]
      : undefined;
    if (a.type === "rect") {
      const dash = dashFor((a as any).strokeStyle, a.size);
      return <Rect {...common} x={a.x} y={a.y} width={a.w} height={a.h} stroke={a.color} fill={a.fill} strokeWidth={a.size}
        cornerRadius={(a as any).radius ?? 4} dash={dash}
        onTransformStart={() => setIsDragging(true)}
        onTransformEnd={(e: any) => { 
          const n = e.target; 
          flushSync(() => {
            updateAnno(a.id, { 
              x: n.x(), y: n.y(), 
              w: Math.max(5, n.width() * n.scaleX()), 
              h: Math.max(5, n.height() * n.scaleY()), 
              rotation: n.rotation() 
            } as any);
          });
          n.scaleX(1); n.scaleY(1);
          setIsDragging(false);
        }} />;
    }
    if (a.type === "circle") {
      const dash = dashFor((a as any).strokeStyle, a.size);
      return <Ellipse {...common} x={a.x + a.w / 2} y={a.y + a.h / 2} radiusX={Math.abs(a.w / 2)} radiusY={Math.abs(a.h / 2)} stroke={a.color} fill={a.fill} strokeWidth={a.size}
        dash={dash}
        onTransformStart={() => setIsDragging(true)}
        onTransformEnd={(e: any) => { 
          const n = e.target; 
          const rx = n.radiusX() * n.scaleX(); 
          const ry = n.radiusY() * n.scaleY(); 
          flushSync(() => {
            updateAnno(a.id, { 
              x: n.x() - rx, y: n.y() - ry, 
              w: rx * 2, h: ry * 2, 
              rotation: n.rotation() 
            } as any);
          });
          n.scaleX(1); n.scaleY(1);
          setIsDragging(false);
        }} />;
    }
    if (a.type === "line") {
      const dash = dashFor((a as any).strokeStyle, a.size);
      return <Line {...common} x={0} y={0} points={[a.x1, a.y1, a.x2, a.y2]} stroke={a.color} strokeWidth={a.size} lineCap="round" dash={dash} hitStrokeWidth={12} />;
    }
    if (a.type === "arrow") {
      const dash = dashFor((a as any).strokeStyle, a.size);
      return <Arrow {...common} x={0} y={0} points={[a.x1, a.y1, a.x2, a.y2]} stroke={a.color} fill={a.color} strokeWidth={a.size} dash={dash} pointerLength={Math.max(8, a.size * 2)} pointerWidth={Math.max(8, a.size * 2)} hitStrokeWidth={12} />;
    }
    if (a.type === "text") {
      // Text annotations are rendered by <TextAnnotationLayer /> as DOM,
      // not on the Konva canvas. Skip here.
      return null;
    }
    if (a.type === "note") {
      return (
        <Group {...common} x={a.x} y={a.y} onClick={() => { setSelectedIds([a.id]); openNote?.(a.id); }} onTap={() => openNote?.(a.id)}>
          <Rect width={28} height={28} fill={a.color} cornerRadius={6} shadowBlur={6} shadowOpacity={0.25} shadowColor="#000" />
          <KCircle x={22} y={6} radius={4} fill="#fff" />
        </Group>
      );
    }
    if (a.type === "image" || a.type === "signature" || a.type === "stamp") {
      return (
        <URLImage 
          key={a.id}
          imageInfo={a as any} 
          commonProps={{
            ...common,
            onTransformEndCustom: (n: any) => {
              flushSync(() => {
                updateAnno(a.id, { 
                  x: n.x(), y: n.y(), 
                  w: Math.max(5, n.width() * n.scaleX()), 
                  h: Math.max(5, n.height() * n.scaleY()), 
                  rotation: n.rotation() 
                } as any);
              });
              n.scaleX(1); n.scaleY(1);
            }
          }} 
        />
      );
    }
    return null;
  };

  const matchesCount = matches.length;
  useEffect(() => { onMatchesChange?.(matchesCount); }, [matchesCount, pageNumber]);

  // Quick toolbar position from selected node(s) bbox
  const quickBar = useMemo(() => {
    if (!isSelectable || selectedIds.length === 0) return null;
    
    const wrap = wrapRef.current;
    if (!wrap) return null;
    const wrapRect = wrap.getBoundingClientRect();

    let minX = Infinity, minY = Infinity, maxX = -Infinity, maxY = -Infinity;

    selectedIds.forEach(id => {
      const anno = annotations.find(a => a.id === id);
      if (!anno) return;

      if (anno.type === "text" || anno.type === "image" || anno.type === "signature" || anno.type === "stamp" || anno.type === "rect" || anno.type === "circle") {
        const ta = anno as any;
        const isText = anno.type === "text";
        // All elements (text and Konva) now store unscaled coordinates in state.
        if (anno.type === "text" || anno.type === "image" || anno.type === "signature" || anno.type === "stamp") {
          const w = (ta.width || ta.w || 100) * zoom;
          const h = (ta.height || ta.h || 100) * zoom;
          const sx = ta.x * zoom;
          const sy = ta.y * zoom;
          minX = Math.min(minX, sx);
          minY = Math.min(minY, sy);
          maxX = Math.max(maxX, sx + w);
          maxY = Math.max(maxY, sy + h);
        } else {
          const stage = stageRef.current;
          const node = stage?.findOne(`#${id}`);
          if (node) {
            const bb = node.getClientRect({ relativeTo: stage as any });
            minX = Math.min(minX, bb.x);
            minY = Math.min(minY, bb.y);
            maxX = Math.max(maxX, bb.x + bb.width);
            maxY = Math.max(maxY, bb.y + bb.height);
          }
        }
      } else {
        const stage = stageRef.current;
        const node = stage?.findOne(`#${id}`);
        if (node) {
          const bb = node.getClientRect({ relativeTo: stage as any });
          minX = Math.min(minX, bb.x);
          minY = Math.min(minY, bb.y);
          maxX = Math.max(maxX, bb.x + bb.width);
          maxY = Math.max(maxY, bb.y + bb.height);
        }
      }
    });

    if (minX === Infinity) return null;

    // We use absolute positioning relative to the PDF wrapper, so no wrapRect needed.
    return { 
      x: (minX + maxX) / 2, 
      y: minY 
    };
  }, [selectedIds, annotations, tool, size2, panOffset, dragTick, zoom]);

  const sel = annotations.find((a) => a.id === selectedIds[0]);

  if (!isVisible) {
    return (
      <div ref={wrapRef} style={{ width: size2.w, height: size2.h }} className="relative rounded-lg bg-card/30 flex items-center justify-center border border-border/50">
        <div className="flex flex-col items-center gap-2 text-muted-foreground/30">
          <div className="h-8 w-8 animate-spin rounded-full border-2 border-current border-t-transparent" />
          <span className="text-[10px] font-bold uppercase tracking-widest">Page {pageNumber}</span>
        </div>
      </div>
    );
  }

  return (
    <div 
      ref={wrapRef} 
      className="relative inline-block rounded-lg overflow-hidden bg-white shadow-2xl ring-1 ring-border"
    >
      {snap && (
        <div className="pointer-events-none absolute inset-0 opacity-[0.06] z-10"
          style={{ backgroundImage: "linear-gradient(to right, #000 1px, transparent 1px), linear-gradient(to bottom, #000 1px, transparent 1px)", backgroundSize: `${GRID}px ${GRID}px` }} />
      )}
      <canvas ref={canvasRef} className="block" />

      {/* Invisible Text Layer for Selection */}
      {!loading && textItems.length > 0 && (
        <div 
          className={cn(
            "absolute inset-0 z-[100] transition-opacity pdf-text-layer",
            tool === "text-select" ? "opacity-100 pointer-events-auto" : "opacity-0 pointer-events-none"
          )}
          style={{ userSelect: "text", WebkitUserSelect: "text", backgroundColor: "rgba(0, 0, 0, 0.001)" }}
        >
          <style>{`
            .pdf-text-layer span::selection {
              background: rgba(59, 130, 246, 0.5) !important;
              color: transparent !important;
            }
          `}</style>
          {textItems.map((item, i) => (
            <span
              key={i}
              className="absolute whitespace-pre"
              style={{
                left: `${item.x}px`,
                top: `${item.y + (item.h * 0.1)}px`,
                height: `${item.h}px`,
                fontSize: `${item.h}px`,
                fontFamily: "sans-serif",
                lineHeight: 1,
                color: "transparent",
                transformOrigin: "left top",
                cursor: "text",
                pointerEvents: "auto",
              }}
            >
              {item.str}
            </span>
          ))}
        </div>
      )}

      {matches.length > 0 && (
        <div className="absolute inset-0 pointer-events-none z-20">
          {matches.map((m, i) => {
            const active = i === activeMatch;
            return (
              <div key={i} className={`absolute rounded-sm ${active ? "animate-pulse" : ""}`}
                style={{
                  left: m.x, top: m.y, width: Math.max(m.w, 10), height: m.h,
                  background: active ? "color-mix(in oklab, #f59e0b 75%, transparent)" : "color-mix(in oklab, #facc15 35%, transparent)",
                  outline: active ? "2px solid #ea580c" : "1px solid #f59e0b",
                }} />
            );
          })}
        </div>
      )}

      <div className={cn("absolute inset-0 z-30", tool === "text-select" && "pointer-events-none")}>
        <Stage
          ref={stageRef}
          width={size2.w}
          height={size2.h}
          onMouseDown={onMouseDown}
          onMouseMove={onMouseMove}
          onMouseUp={onMouseUp}
          onTouchStart={onMouseDown}
          onTouchMove={onMouseMove}
          onTouchEnd={onMouseUp}
          onContextMenu={handleContextMenu}
          onWheel={onWheel}
          className={cn(
            isDragging ? "cursor-move" : 
            spaceDown ? "cursor-grab" : 
            tool === "pen" || tool === "highlighter" || tool === "pencil" || tool === "brush" || tool === "calligraphy" || tool === "rect" || tool === "circle" || tool === "line" || tool === "arrow" || tool === "area-highlight" ? "cursor-crosshair" :
            tool === "eraser" ? "cursor-alias" : // Unique style for eraser
            tool === "text" ? "cursor-text" :
            tool === "select" ? "cursor-default" : ""
          )}
        >
          <Layer scaleX={zoom} scaleY={zoom}>
            {annotations.map(renderAnno)}
            {drawing && renderAnno(drawing)}
            {/* Alignment guides */}
            {guides.v.map((x, i) => <Line key={`v${i}`} points={[x, 0, x, size2.h]} stroke="#ec4899" strokeWidth={1} dash={[4, 4]} listening={false} />)}
            {guides.h.map((y, i) => <Line key={`h${i}`} points={[0, y, size2.w, y]} stroke="#ec4899" strokeWidth={1} dash={[4, 4]} listening={false} />)}
            <Transformer
              ref={transformerRef}
              rotateEnabled={!sel?.locked}
              enabledAnchors={sel?.locked ? [] : undefined}
              rotationSnaps={[0, 45, 90, 135, 180, 225, 270, 315]}
              borderStroke={sel?.locked ? "#94a3b8" : "#8b5cf6"}
              anchorStroke="#8b5cf6"
              anchorFill="#fff"
              anchorSize={8}
              keepRatio={false}
              borderDash={sel?.locked ? [4, 4] : undefined}
            />
            {selectionRect && (
              <Rect 
                x={selectionRect.x} y={selectionRect.y} 
                width={selectionRect.w} height={selectionRect.h} 
                fill="rgba(139, 92, 246, 0.1)" 
                stroke="#8b5cf6" 
                strokeWidth={1} 
                dash={[4, 2]} 
              />
            )}
          </Layer>
        </Stage>
      </div>

      {/* Rich text annotation layer (DOM) — sits above Konva so text boxes are
          editable, selectable, and crisp at any zoom. The layer manages its own
          pointer-events: full auto when the text tool is active (to capture
          clicks on empty space) and per-child auto otherwise. */}
      <TextAnnotationLayer
        pageNumber={pageNumber}
        zoom={zoom}
        pageWidth={size2.w}
        pageHeight={size2.h}
        annotations={annotations.filter((a): a is TextAnno => a.type === "text" && a.page === pageNumber)}
        selectedIds={selectedIds}
        setSelectedIds={setSelectedIds}
        tool={tool}
        defaultColor={color}
        defaultFontSize={Math.max(12, size * 6)}
        addAnno={(a) => addAnno(a as Anno)}
        updateAnno={(id, patch) => updateAnno(id, patch as Partial<Anno>)}
        deleteAnno={(id) => deleteAnno?.(id)}
        onCreated={() => setTool?.("select")}
        onDrag={() => setDragTick((t) => t + 1)}
        onMoveGroup={handleMoveGroup}
        onMoveGroupStart={handleMoveGroupStart}
        editingId={editingId}
        setEditingId={setEditingId}
        onContextMenu={(c) => { 
          onContextMenu?.(c); 
          if (c.annoId) setSelectedIds([c.annoId]); 
        }}
      />
      {quickBar && selectedIds.length > 0 && !hasCtxMenu && !isDragging && (
        <div 
          className="absolute z-[100] flex items-center gap-1 rounded-full border border-border/50 bg-background/95 p-1.5 shadow-[0_10px_30px_rgba(0,0,0,0.15)] backdrop-blur-xl animate-in fade-in zoom-in-95 duration-200 -translate-x-1/2 -translate-y-[calc(100%+8px)]"
          style={{ left: quickBar.x, top: quickBar.y }}
        >
          {selectedIds.length === 1 && sel ? (
            <>
              <QBtn icon={BringToFront} label="Bring Forward" onClick={() => onQuickAction?.("forward")} />
              {sel.type === "text" && (
                <QBtn icon={Pencil} label="Edit Text" onClick={() => setEditingId(sel.id)} />
              )}
              <QBtn icon={Copy} label="Duplicate" onClick={() => onQuickAction?.("duplicate")} />
              <QBtn icon={sel.locked ? Lock : Unlock} label={sel.locked ? "Unlock" : "Lock"} active={sel.locked} onClick={() => onQuickAction?.("lock")} />
              <QBtn icon={RotateCw} label="Rotate" onClick={() => updateAnno(sel.id, { rotation: ((sel.rotation || 0) + 90) % 360 }, true)} />
              <div className="mx-1 h-4 w-px bg-border/40" />
              <QBtn icon={Trash2} label="Delete" danger onClick={() => onQuickAction?.("delete")} />
            </>
          ) : (
            <>
              {selectedIds.some(id => !annotations.find(x => x.id === id)?.groupId) ? (
                <QBtn icon={GroupIcon} label="Group" onClick={() => onQuickAction?.("group")} />
              ) : (
                <QBtn icon={UngroupIcon} label="Ungroup" onClick={() => onQuickAction?.("ungroup")} />
              )}
              <QBtn icon={Copy} label="Duplicate All" onClick={() => onQuickAction?.("duplicateAll")} />
              {(() => {
                const allLocked = selectedIds.every(id => annotations.find(x => x.id === id)?.locked);
                return (
                  <QBtn 
                    icon={allLocked ? Lock : Unlock} 
                    label={allLocked ? "Unlock All" : "Lock All"} 
                    active={allLocked}
                    onClick={() => onQuickAction?.(allLocked ? "unlockAll" : "lockAll")} 
                  />
                );
              })()}
              <div className="mx-1 h-4 w-px bg-border/40" />
              <QBtn icon={Trash2} label="Delete All" danger onClick={() => onQuickAction?.("deleteAll")} />
            </>
          )}
        </div>
      )}


      {editingText && (
        <textarea
          autoFocus
          value={editingText.value}
          onChange={(e) => setEditingText({ ...editingText, value: e.target.value })}
          onBlur={() => { updateAnno(editingText.id, { text: editingText.value } as any); setEditingText(null); }}
          className="absolute z-40 resize-none bg-transparent outline-none"
          style={{
            left: editingText.x, top: editingText.y, color: editingText.color,
            fontSize: editingText.fontSize, fontFamily: "Inter, sans-serif",
            lineHeight: 1.1, minWidth: 100, minHeight: editingText.fontSize + 4,
            border: "1px dashed var(--ring)", padding: "0 2px",
          }}
        />
      )}

      {/* Text Selection Floating Toolbar */}
      {selection && (
        <div 
          className="absolute z-[200] -translate-x-1/2 -translate-y-full mb-4 flex items-center gap-0.5 rounded-lg border border-border bg-popover/95 p-1 shadow-xl backdrop-blur animate-in fade-in zoom-in-95 duration-200"
          style={{ left: selection.x, top: selection.y }}
        >
          <QBtn 
            icon={Copy} 
            label="Copy" 
            onClick={() => { 
              navigator.clipboard.writeText(selection.text); 
              toast.success("Copied to clipboard"); 
              setSelection(null); 
            }} 
          />
          <div className="mx-0.5 h-4 w-px bg-border/60" />
          <QBtn 
            icon={Sparkles} 
            label="Ask AI" 
            onClick={() => { 
              window.dispatchEvent(new CustomEvent("inkwell-ai-query", { detail: selection.text }));
              setSelection(null);
              toast.success("Sent to AI Assistant");
            }} 
            className="text-primary hover:bg-primary/10"
          />
          <div className="mx-0.5 h-4 w-px bg-border/60" />
          <QBtn 
            icon={Share2} 
            label="Share" 
            onClick={() => {
              if (navigator.share) {
                navigator.share({ text: selection.text }).catch(() => {});
              } else {
                toast.info("Sharing not supported in this browser");
              }
              setSelection(null);
            }} 
          />
        </div>
      )}

      {loading && (
        <div className="absolute inset-0 flex items-center justify-center bg-card/40 backdrop-blur-sm z-50">
          <div className="h-8 w-8 animate-spin rounded-full border-2 border-primary border-t-transparent" />
        </div>
      )}
    </div>
  );
}

function FloatingQuickToolbar({ 
  anno, pos, updateAnno, deleteAnno, onAction 
}: { 
  anno: Anno; 
  pos: { x: number; y: number }; 
  updateAnno: (id: string, patch: Partial<Anno>) => void; 
  deleteAnno: (id: string) => void;
  onAction: (a: string) => void;
}) {
  const isText = anno.type === "text";
  const isShape = anno.type === "rect" || anno.type === "circle";
  const isImage = ["image", "signature", "stamp"].includes(anno.type);
  const isDraw = ["pen", "highlighter", "pencil", "brush", "calligraphy"].includes(anno.type);
  
  const ta = anno as TextAnno;

  const isFlip = pos.y < 60; // Use local Y for flip logic

  return (
    <div 
      className={cn(
        "absolute z-[999] flex items-center gap-1 rounded-xl border border-border/50 bg-background/95 p-1.5 shadow-[0_15px_45px_rgba(0,0,0,0.2)] backdrop-blur-md animate-in fade-in zoom-in-95 duration-200 ring-1 ring-black/5 max-w-[calc(100vw-40px)] overflow-x-auto scrollbar-none",
        isFlip ? "mt-4 translate-y-0" : "-translate-y-full -mt-4"
      )}
      style={{ 
        left: pos.x, 
        top: isFlip ? pos.y + 10 : pos.y - 10,
        transform: "translateX(-50%)"
      }}
      onPointerDown={(e) => e.stopPropagation()}
    >
      <div className="flex items-center gap-0.5">
        {isShape && (
          <div className="flex items-center gap-1.5 px-2 bg-muted/30 rounded-lg mr-1 p-0.5">
            <Hint label="Fill Color">
              <button className="h-7 w-7 rounded-md border border-border shadow-sm flex items-center justify-center bg-background hover:bg-muted transition-colors">
                <div className="h-4 w-4 rounded-sm" style={{ backgroundColor: (anno as any).fill || "transparent" }} />
              </button>
            </Hint>
            <Hint label="Border">
              <button className="h-7 w-7 rounded-md border border-border shadow-sm flex items-center justify-center bg-background hover:bg-muted transition-colors">
                <div className="h-4 w-4 rounded-full border-2 border-primary" style={{ borderColor: (anno as any).color || "#000" }} />
              </button>
            </Hint>
          </div>
        )}

        {!isText && (
          <>
            <QBtn icon={Paintbrush} label="Copy Style" onClick={() => onAction("copyStyle")} />
            <QBtn icon={ClipboardPaste} label="Paste Style" onClick={() => onAction("pasteStyle")} />
            <div className="mx-1 h-4 w-px bg-border/50" />
          </>
        )}

        <QBtn icon={Copy} label="Duplicate" onClick={() => onAction("duplicate")} />
        <QBtn icon={anno.locked ? Unlock : Lock} label={anno.locked ? "Unlock" : "Lock"} onClick={() => onAction("lock")} />
        <QBtn icon={RotateCw} label="Rotate" onClick={() => updateAnno(anno.id, { rotation: ((anno.rotation || 0) + 15) % 360 })} />
        
        <div className="mx-1 h-4 w-px bg-border/50" />
        <QBtn icon={Trash2} label="Delete" danger onClick={() => deleteAnno(anno.id)} />
      </div>
    </div>
  );
}

