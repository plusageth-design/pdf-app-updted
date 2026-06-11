import React, { useEffect, useRef, useState, useCallback } from "react";
import {
  X, ChevronLeft, ChevronRight, ZoomIn, ZoomOut, Crop, Copy,
  Sparkles, Loader2, Send, LayoutList, BookOpen, Maximize2,
} from "lucide-react";
import { getPdfjs } from "@/lib/pdfjs";
import { loadSource, downloadPdf, fetchLibrary } from "@/lib/pdf-store";
import { toast } from "sonner";
import { cn } from "@/lib/utils";
import { Hint } from "@/components/ui/hint";

interface PdfChatSidebarProps {
  pdfId: string;
  onClose: () => void;
  setInput: React.Dispatch<React.SetStateAction<string>>;
  setAttachedImage: React.Dispatch<React.SetStateAction<string | null>>;
  sendChat?: () => void;
}

/** Single-page canvas renderer */
function PdfPageCanvas({
  pdf,
  pageNumber,
  zoom,
  onTextItems,
}: {
  pdf: any;
  pageNumber: number;
  zoom: number;
  onTextItems?: (items: any[]) => void;
}) {
  const canvasRef = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    if (!pdf) return;
    let active = true;
    let renderTask: any = null;

    const render = async () => {
      try {
        const page = await pdf.getPage(pageNumber);
        if (!active) return;
        const canvas = canvasRef.current;
        if (!canvas) return;
        const ctx = canvas.getContext("2d");
        if (!ctx) return;

        const dpr = Math.min(window.devicePixelRatio || 1, 2);
        const viewport = page.getViewport({ scale: zoom * dpr });
        const cssViewport = page.getViewport({ scale: zoom });

        canvas.width = viewport.width;
        canvas.height = viewport.height;
        canvas.style.width = `${cssViewport.width}px`;
        canvas.style.height = `${cssViewport.height}px`;

        renderTask = page.render({ canvasContext: ctx, viewport });
        await renderTask.promise;

        if (onTextItems) {
          const tc = await page.getTextContent();
          const pdfjs = await getPdfjs();
          const items = tc.items.map((item: any) => {
            const tx = pdfjs.Util.transform(cssViewport.transform, item.transform);
            const fontHeight = Math.hypot(tx[2], tx[3]);
            return { str: item.str, x: tx[4], y: tx[5] - fontHeight, w: item.width * zoom, h: fontHeight };
          });
          if (active) onTextItems(items);
        }
      } catch (err) {
        // page render error - ignore (e.g. cancelled)
      }
    };

    render();
    return () => {
      active = false;
      if (renderTask) renderTask.cancel();
    };
  }, [pdf, pageNumber, zoom]);

  return <canvas ref={canvasRef} className="block max-w-none" />;
}

export function PdfChatSidebar({ pdfId, onClose, setInput, setAttachedImage }: PdfChatSidebarProps) {
  // ─── Panel state ────────────────────────────────────────────────────────────
  const [width, setWidth] = useState(380);
  const [isResizing, setIsResizing] = useState(false);
  const containerRef = useRef<HTMLDivElement>(null);

  // ─── PDF state ───────────────────────────────────────────────────────────────
  const [pdf, setPdf] = useState<any>(null);
  const [pageCount, setPageCount] = useState(0);
  const [pageNumber, setPageNumber] = useState(1);
  const [zoom, setZoom] = useState(0.9);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [docName, setDocName] = useState("");

  // ─── View mode ───────────────────────────────────────────────────────────────
  const [viewAll, setViewAll] = useState(false);

  // ─── Crop / Selection State ──────────────────────────────────────────────────
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const scrollContainerRef = useRef<HTMLDivElement>(null);
  const [textItems, setTextItems] = useState<any[]>([]);
  const [cropActive, setCropActive] = useState(false);
  const [cropRect, setCropRect] = useState<{ x1: number; y1: number; x2: number; y2: number } | null>(null);
  const [showMenu, setShowMenu] = useState(false);
  const [menuPos, setMenuPos] = useState({ x: 0, y: 0 });
  const isDrawing = useRef(false);
  const [isPanning, setIsPanning] = useState(false);
  const panStart = useRef({ x: 0, y: 0, scrollLeft: 0, scrollTop: 0 });
  const pendingFocalScroll = useRef<{
    x: number;
    y: number;
    targetX: number;
    targetY: number;
    canvasIndex: number;
  } | null>(null);

  // ─── Resize handler ──────────────────────────────────────────────────────────
  const startResize = (e: React.MouseEvent) => {
    e.preventDefault();
    setIsResizing(true);
  };

  useEffect(() => {
    if (!isResizing) return;
    const onMove = (e: MouseEvent) => {
      const newWidth = window.innerWidth - e.clientX;
      if (newWidth > 280 && newWidth < 860) setWidth(newWidth);
    };
    const onUp = () => setIsResizing(false);
    window.addEventListener("mousemove", onMove);
    window.addEventListener("mouseup", onUp);
    return () => {
      window.removeEventListener("mousemove", onMove);
      window.removeEventListener("mouseup", onUp);
    };
  }, [isResizing]);

  // ─── Load PDF ────────────────────────────────────────────────────────────────
  useEffect(() => {
    let active = true;
    setLoading(true);
    setError(null);
    setPdf(null);
    cleanupSelection();

    const load = async () => {
      try {
        const src = await loadSource(pdfId);
        if (!active) return;
        let url: string | null = src?.kind === "file" ? src.objectUrl : src?.kind === "url" ? src.url : null;
        let name = src?.name || "Document.pdf";

        if (!url) {
          const lib = await fetchLibrary();
          if (!active) return;
          const item = lib.find((x: any) => x.id === pdfId);
          if (item) { url = item.url || null; name = item.name; }
        }
        if (!url) throw new Error("Could not find file URL");

        setDocName(name);
        const authenticatedUrl = await downloadPdf(url);
        const pdfjs = await getPdfjs();
        const doc = await pdfjs.getDocument(authenticatedUrl).promise;
        if (!active) return;
        setPdf(doc);
        setPageCount(doc.numPages);
        setPageNumber(1);
      } catch (err: any) {
        if (active) { setError(err.message || "Failed to load PDF"); toast.error("Failed to load PDF for viewing"); }
      } finally {
        if (active) setLoading(false);
      }
    };
    load();
    return () => { active = false; };
  }, [pdfId]);

  // ─── Single-page render (for crop overlay logic) ─────────────────────────────
  useEffect(() => {
    if (!pdf || viewAll) return;
    let active = true;
    let renderTask: any = null;

    const render = async () => {
      try {
        const page = await pdf.getPage(pageNumber);
        if (!active) return;
        const canvas = canvasRef.current;
        if (!canvas) return;
        const ctx = canvas.getContext("2d");
        if (!ctx) return;

        const dpr = Math.min(window.devicePixelRatio || 1, 2);
        const viewport = page.getViewport({ scale: zoom * dpr });
        const cssViewport = page.getViewport({ scale: zoom });

        canvas.width = viewport.width;
        canvas.height = viewport.height;
        canvas.style.width = `${cssViewport.width}px`;
        canvas.style.height = `${cssViewport.height}px`;

        renderTask = page.render({ canvasContext: ctx, viewport });
        await renderTask.promise;

        const tc = await page.getTextContent();
        const pdfjs = await getPdfjs();
        const items = tc.items.map((item: any) => {
          const tx = pdfjs.Util.transform(cssViewport.transform, item.transform);
          const fontHeight = Math.hypot(tx[2], tx[3]);
          return { str: item.str, x: tx[4], y: tx[5] - fontHeight, w: item.width * zoom, h: fontHeight };
        });
        if (active) setTextItems(items);
      } catch (_) {}
    };

    render();
    return () => { active = false; if (renderTask) renderTask.cancel(); };
  }, [pdf, pageNumber, zoom, viewAll]);

  // ─── Mouse handlers for free-style panning ───────────────────────────────────
  const handlePanMouseDown = (e: React.MouseEvent<HTMLDivElement>) => {
    if (cropActive || e.button !== 0) return;
    const target = e.target as HTMLElement;
    if (target.closest("button") || target.closest("input") || target.closest("a")) return;

    const container = scrollContainerRef.current;
    if (!container) return;

    setIsPanning(true);
    panStart.current = {
      x: e.clientX,
      y: e.clientY,
      scrollLeft: container.scrollLeft,
      scrollTop: container.scrollTop,
    };
  };

  const handlePanMouseMove = (e: React.MouseEvent<HTMLDivElement>) => {
    if (!isPanning) return;
    const container = scrollContainerRef.current;
    if (!container) return;

    const dx = e.clientX - panStart.current.x;
    const dy = e.clientY - panStart.current.y;

    container.scrollLeft = panStart.current.scrollLeft - dx;
    container.scrollTop = panStart.current.scrollTop - dy;
  };

  const handlePanMouseUpOrLeave = () => {
    if (isPanning) {
      setIsPanning(false);
    }
  };

  // ─── Mouse handlers for crop selection ───────────────────────────────────────
  const handleMouseDown = (e: React.MouseEvent<HTMLDivElement>) => {
    const rect = e.currentTarget.getBoundingClientRect();
    const x = e.clientX - rect.left;
    const y = e.clientY - rect.top;
    setCropRect({ x1: x, y1: y, x2: x, y2: y });
    isDrawing.current = true;
    setShowMenu(false);
  };

  const handleMouseMove = (e: React.MouseEvent<HTMLDivElement>) => {
    if (!isDrawing.current || !cropRect) return;
    const rect = e.currentTarget.getBoundingClientRect();
    setCropRect((prev) => (prev ? { ...prev, x2: e.clientX - rect.left, y2: e.clientY - rect.top } : null));
  };

  const handleMouseUp = (e: React.MouseEvent<HTMLDivElement>) => {
    if (!isDrawing.current || !cropRect) return;
    isDrawing.current = false;
    const w = Math.abs(cropRect.x1 - cropRect.x2);
    const h = Math.abs(cropRect.y1 - cropRect.y2);
    if (w > 10 && h > 10) {
      setMenuPos({ x: Math.min(cropRect.x1, cropRect.x2) + w / 2, y: Math.max(cropRect.y1, cropRect.y2) + 8 });
      setShowMenu(true);
    } else {
      setCropRect(null);
    }
  };

  // ─── Selection utilities ─────────────────────────────────────────────────────
  const cleanupSelection = useCallback(() => { setCropRect(null); setShowMenu(false); }, []);

  const getSelectedText = useCallback(() => {
    if (!cropRect) return "";
    const xMin = Math.min(cropRect.x1, cropRect.x2);
    const xMax = Math.max(cropRect.x1, cropRect.x2);
    const yMin = Math.min(cropRect.y1, cropRect.y2);
    const yMax = Math.max(cropRect.y1, cropRect.y2);
    return textItems
      .filter((item) => item.x < xMax && item.x + item.w > xMin && item.y < yMax && item.y + item.h > yMin)
      .map((item) => item.str)
      .join(" ")
      .trim();
  }, [cropRect, textItems]);

  const getCropDataUrl = useCallback((): string | null => {
    if (!cropRect || !canvasRef.current) return null;
    const xMin = Math.min(cropRect.x1, cropRect.x2);
    const xMax = Math.max(cropRect.x1, cropRect.x2);
    const yMin = Math.min(cropRect.y1, cropRect.y2);
    const yMax = Math.max(cropRect.y1, cropRect.y2);
    const w = xMax - xMin;
    const h = yMax - yMin;
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const cc = document.createElement("canvas");
    const ctx = cc.getContext("2d");
    if (!ctx) return null;
    cc.width = w * dpr;
    cc.height = h * dpr;
    ctx.drawImage(canvasRef.current, xMin * dpr, yMin * dpr, w * dpr, h * dpr, 0, 0, w * dpr, h * dpr);
    return cc.toDataURL("image/png");
  }, [cropRect]);

  const handleInsertText = () => {
    const text = getSelectedText();
    if (!text) { toast.warning("No selectable text in this region."); return; }
    setInput((prev) => (prev ? prev + "\n" + text : text));
    toast.success("Inserted text into chat input!");
    cleanupSelection();
  };

  const handleCopyText = () => {
    const text = getSelectedText();
    if (!text) { toast.warning("No selectable text in this region."); return; }
    navigator.clipboard.writeText(text);
    toast.success("Text copied to clipboard!");
    cleanupSelection();
  };

  const handleAttachScreenshot = () => {
    const dataUrl = getCropDataUrl();
    if (!dataUrl) { toast.error("Failed to capture selection."); return; }
    setAttachedImage(dataUrl);
    toast.success("Screenshot attached to prompt box!");
    cleanupSelection();
  };

  const handleExplainWithAI = () => {
    const dataUrl = getCropDataUrl();
    if (!dataUrl) { toast.error("Failed to capture selection."); return; }
    setAttachedImage(dataUrl);
    setInput("Explain this part of the PDF:");
    toast.success("Screenshot attached & prompt prepared!");
    cleanupSelection();
  };

  const handleCopyImage = () => {
    if (!cropRect || !canvasRef.current) return;
    const xMin = Math.min(cropRect.x1, cropRect.x2);
    const xMax = Math.max(cropRect.x1, cropRect.x2);
    const yMin = Math.min(cropRect.y1, cropRect.y2);
    const yMax = Math.max(cropRect.y1, cropRect.y2);
    const w = xMax - xMin;
    const h = yMax - yMin;
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const cc = document.createElement("canvas");
    const ctx = cc.getContext("2d");
    if (!ctx) return;
    cc.width = w * dpr;
    cc.height = h * dpr;
    ctx.drawImage(canvasRef.current, xMin * dpr, yMin * dpr, w * dpr, h * dpr, 0, 0, w * dpr, h * dpr);
    cc.toBlob(async (blob) => {
      if (blob) {
        try {
          await navigator.clipboard.write([new ClipboardItem({ "image/png": blob })]);
          toast.success("Screenshot copied to clipboard!");
        } catch {
          const url = URL.createObjectURL(blob);
          const a = document.createElement("a");
          a.href = url; a.download = `pdf-crop-p${pageNumber}.png`; a.click();
          URL.revokeObjectURL(url);
          toast.success("Screenshot downloaded!");
        }
      }
      cleanupSelection();
    }, "image/png");
  };

  // ─── Zoom helpers with focal preservation (zooms from center of viewport) ────
  const zoomIn = () => {
    const container = scrollContainerRef.current;
    if (container) {
      const rect = container.getBoundingClientRect();
      const centerX = rect.left + rect.width / 2;
      const centerY = rect.top + rect.height / 2;
      
      const canvases = Array.from(container.querySelectorAll("canvas"));
      if (canvases.length > 0) {
        let closestCanvas = canvases[0];
        let minDistance = Infinity;
        for (const canvas of canvases) {
          const cRect = canvas.getBoundingClientRect();
          const cX = cRect.left + cRect.width / 2;
          const cY = cRect.top + cRect.height / 2;
          const dist = Math.hypot(centerX - cX, centerY - cY);
          if (dist < minDistance) {
            minDistance = dist;
            closestCanvas = canvas;
          }
        }
        
        const canvasRect = closestCanvas.getBoundingClientRect();
        const mouseXCanvas = centerX - canvasRect.left;
        const mouseYCanvas = centerY - canvasRect.top;
        const nextZoom = Math.min(4.0, parseFloat((zoom + 0.15).toFixed(2)));
        if (nextZoom !== zoom) {
          const ratio = nextZoom / zoom;
          pendingFocalScroll.current = {
            x: centerX,
            y: centerY,
            targetX: mouseXCanvas * ratio,
            targetY: mouseYCanvas * ratio,
            canvasIndex: canvases.indexOf(closestCanvas)
          };
          setZoom(nextZoom);
        }
        cleanupSelection();
        return;
      }
    }
    setZoom(z => Math.min(4.0, parseFloat((z + 0.15).toFixed(2))));
    cleanupSelection();
  };

  const zoomOut = () => {
    const container = scrollContainerRef.current;
    if (container) {
      const rect = container.getBoundingClientRect();
      const centerX = rect.left + rect.width / 2;
      const centerY = rect.top + rect.height / 2;
      
      const canvases = Array.from(container.querySelectorAll("canvas"));
      if (canvases.length > 0) {
        let closestCanvas = canvases[0];
        let minDistance = Infinity;
        for (const canvas of canvases) {
          const cRect = canvas.getBoundingClientRect();
          const cX = cRect.left + cRect.width / 2;
          const cY = cRect.top + cRect.height / 2;
          const dist = Math.hypot(centerX - cX, centerY - cY);
          if (dist < minDistance) {
            minDistance = dist;
            closestCanvas = canvas;
          }
        }
        
        const canvasRect = closestCanvas.getBoundingClientRect();
        const mouseXCanvas = centerX - canvasRect.left;
        const mouseYCanvas = centerY - canvasRect.top;
        const nextZoom = Math.max(0.1, parseFloat((zoom - 0.15).toFixed(2)));
        if (nextZoom !== zoom) {
          const ratio = nextZoom / zoom;
          pendingFocalScroll.current = {
            x: centerX,
            y: centerY,
            targetX: mouseXCanvas * ratio,
            targetY: mouseYCanvas * ratio,
            canvasIndex: canvases.indexOf(closestCanvas)
          };
          setZoom(nextZoom);
        }
        cleanupSelection();
        return;
      }
    }
    setZoom(z => Math.max(0.1, parseFloat((z - 0.15).toFixed(2))));
    cleanupSelection();
  };

  // ─── Zoom with mouse wheel (Ctrl + Wheel / Trackpad Pinch with focal preservation) ───
  useEffect(() => {
    const container = scrollContainerRef.current;
    if (!container) return;

    const onWheel = (e: WheelEvent) => {
      if (e.ctrlKey) {
        e.preventDefault();

        const canvases = Array.from(container.querySelectorAll("canvas"));
        if (canvases.length === 0) return;

        // Find the canvas closest to the user's mouse position
        let closestCanvas = canvases[0];
        let minDistance = Infinity;
        const mouseX = e.clientX;
        const mouseY = e.clientY;

        for (const canvas of canvases) {
          const rect = canvas.getBoundingClientRect();
          const centerX = rect.left + rect.width / 2;
          const centerY = rect.top + rect.height / 2;
          const dist = Math.hypot(mouseX - centerX, centerY - centerY);
          if (dist < minDistance) {
            minDistance = dist;
            closestCanvas = canvas;
          }
        }

        const canvasRect = closestCanvas.getBoundingClientRect();
        const mouseXCanvas = e.clientX - canvasRect.left;
        const mouseYCanvas = e.clientY - canvasRect.top;

        const delta = e.deltaY > 0 ? -0.08 : 0.08;
        const nextZoom = Math.min(4.0, Math.max(0.1, +(zoom + delta).toFixed(2)));

        if (nextZoom !== zoom) {
          const ratio = nextZoom / zoom;
          pendingFocalScroll.current = {
            x: e.clientX,
            y: e.clientY,
            targetX: mouseXCanvas * ratio,
            targetY: mouseYCanvas * ratio,
            canvasIndex: canvases.indexOf(closestCanvas)
          };
          setZoom(nextZoom);
        }
        cleanupSelection();
      }
    };

    container.addEventListener("wheel", onWheel, { passive: false });
    return () => {
      container.removeEventListener("wheel", onWheel);
    };
  }, [cleanupSelection, zoom]);

  // ─── Resize observer for focal zoom layout matching ────────────────────────
  useEffect(() => {
    const container = scrollContainerRef.current;
    if (!container) return;

    const observer = new ResizeObserver(() => {
      if (pendingFocalScroll.current) {
        const canvases = Array.from(container.querySelectorAll("canvas"));
        const canvasEl = canvases[pendingFocalScroll.current.canvasIndex] || canvases[0];
        if (canvasEl) {
          const rect = canvasEl.getBoundingClientRect();
          const currentX = rect.left + pendingFocalScroll.current.targetX;
          const currentY = rect.top + pendingFocalScroll.current.targetY;
          const diffX = currentX - pendingFocalScroll.current.x;
          const diffY = currentY - pendingFocalScroll.current.y;

          // Temporarily disable smooth scroll-behavior for instant snap response
          const prevBehavior = container.style.scrollBehavior;
          container.style.scrollBehavior = "auto";
          container.scrollLeft += diffX;
          container.scrollTop += diffY;
          container.style.scrollBehavior = prevBehavior;
        }
        pendingFocalScroll.current = null;
      }
    });

    const canvases = container.querySelectorAll("canvas");
    canvases.forEach(c => observer.observe(c));

    const firstChild = container.firstElementChild;
    if (firstChild) observer.observe(firstChild);

    return () => observer.disconnect();
  }, [zoom]);

  // ─── Calculated display values ────────────────────────────────────────────────
  const canvasW = canvasRef.current ? parseInt(canvasRef.current.style.width || "0") : 0;

  return (
    <div
      ref={containerRef}
      style={{ width: `${width}px` }}
      className="relative flex h-full shrink-0 flex-col border-l border-border bg-background z-40 shadow-xl animate-in slide-in-from-right duration-200"
    >
      {/* Drag resize handle */}
      <div
        onMouseDown={startResize}
        className="absolute top-0 bottom-0 left-0 w-1 cursor-col-resize hover:bg-primary/40 active:bg-primary z-50 transition-colors"
      />

      {/* ── Header ─────────────────────────────────────────────────────────── */}
      <div className="flex h-11 shrink-0 items-center justify-between border-b border-border/40 px-3 gap-2">
        <div className="flex items-center gap-1.5 min-w-0 flex-1">
          <div className="h-5 w-5 shrink-0 rounded bg-primary/10 flex items-center justify-center text-primary">
            <BookOpen className="h-3 w-3" />
          </div>
          <span className="text-xs font-semibold truncate text-foreground">{docName || "PDF Viewer"}</span>
        </div>
        <div className="flex items-center gap-0.5 shrink-0">
          {/* View all / single page toggle */}
          <Hint label={viewAll ? "Single Page" : "All Pages"}>
            <button
              onClick={() => { setViewAll(!viewAll); cleanupSelection(); }}
              className={cn(
                "flex h-7 w-7 items-center justify-center rounded-md transition-all",
                viewAll ? "bg-primary/10 text-primary" : "text-muted-foreground hover:bg-muted hover:text-foreground"
              )}
            >
              <LayoutList className="h-3.5 w-3.5" />
            </button>
          </Hint>
          <Hint label="Close">
            <button
              onClick={onClose}
              className="flex h-7 w-7 items-center justify-center rounded-md text-muted-foreground hover:bg-muted hover:text-foreground transition-all"
            >
              <X className="h-4 w-4" />
            </button>
          </Hint>
        </div>
      </div>

      {/* ── Toolbar ────────────────────────────────────────────────────────── */}
      <div className="flex h-10 shrink-0 items-center justify-between border-b border-border/40 px-2 bg-muted/10 gap-1">
        {/* Page controls */}
        <div className={cn("flex items-center gap-0.5", viewAll && "opacity-40 pointer-events-none")}>
          <Hint label="Previous Page">
            <button
              disabled={pageNumber <= 1}
              onClick={() => { setPageNumber(p => Math.max(1, p - 1)); cleanupSelection(); }}
              className="flex h-7 w-7 items-center justify-center rounded-md text-muted-foreground hover:bg-muted hover:text-foreground disabled:opacity-30 disabled:hover:bg-transparent transition-all"
            >
              <ChevronLeft className="h-3.5 w-3.5" />
            </button>
          </Hint>
          <span className="text-[10px] font-semibold text-foreground select-none px-1 whitespace-nowrap">
            {pageNumber}/{pageCount || 1}
          </span>
          <Hint label="Next Page">
            <button
              disabled={pageNumber >= pageCount}
              onClick={() => { setPageNumber(p => Math.min(pageCount, p + 1)); cleanupSelection(); }}
              className="flex h-7 w-7 items-center justify-center rounded-md text-muted-foreground hover:bg-muted hover:text-foreground disabled:opacity-30 disabled:hover:bg-transparent transition-all"
            >
              <ChevronRight className="h-3.5 w-3.5" />
            </button>
          </Hint>
        </div>

        {/* Zoom controls */}
        <div className="flex items-center gap-0.5">
          <Hint label="Zoom Out">
            <button
              onClick={zoomOut}
              className="flex h-7 w-7 items-center justify-center rounded-md text-muted-foreground hover:bg-muted hover:text-foreground transition-all"
            >
              <ZoomOut className="h-3.5 w-3.5" />
            </button>
          </Hint>
          <span className="text-[10px] font-semibold text-foreground select-none w-9 text-center">
            {Math.round(zoom * 100)}%
          </span>
          <Hint label="Zoom In">
            <button
              onClick={zoomIn}
              className="flex h-7 w-7 items-center justify-center rounded-md text-muted-foreground hover:bg-muted hover:text-foreground transition-all"
            >
              <ZoomIn className="h-3.5 w-3.5" />
            </button>
          </Hint>
        </div>

        {/* Crop / Selection toggle */}
        <div className={cn(viewAll && "opacity-40 pointer-events-none")}>
          <Hint label={cropActive ? "Disable Selection" : "Select Area"}>
            <button
              onClick={() => { setCropActive(!cropActive); cleanupSelection(); }}
              className={cn(
                "flex h-7 w-7 items-center justify-center rounded-md transition-all active:scale-95",
                cropActive
                  ? "bg-primary text-primary-foreground shadow-sm"
                  : "text-muted-foreground hover:bg-muted hover:text-foreground"
              )}
            >
              <Crop className="h-3.5 w-3.5" />
            </button>
          </Hint>
        </div>
      </div>

      {/* ── Document Area ──────────────────────────────────────────────────── */}
      <div 
        ref={scrollContainerRef} 
        onMouseDown={handlePanMouseDown}
        onMouseMove={handlePanMouseMove}
        onMouseUp={handlePanMouseUpOrLeave}
        onMouseLeave={handlePanMouseUpOrLeave}
        className={cn(
          "flex-1 overflow-auto bg-muted/20 relative custom-scrollbar select-none",
          !cropActive && "cursor-grab",
          isPanning && "cursor-grabbing"
        )}
      >
        {/* Loading overlay */}
        {loading && (
          <div className="absolute inset-0 flex flex-col items-center justify-center bg-background/80 z-20 gap-3">
            <Loader2 className="h-7 w-7 animate-spin text-primary" />
            <p className="text-[10px] font-semibold text-muted-foreground animate-pulse">Loading Document...</p>
          </div>
        )}

        {/* Error */}
        {error && (
          <div className="absolute inset-0 flex flex-col items-center justify-center text-center p-6 bg-background z-20 gap-3">
            <p className="text-sm font-semibold text-destructive">{error}</p>
            <p className="text-xs text-muted-foreground">Make sure the PDF file URL is valid.</p>
          </div>
        )}

        {/* ─ ALL PAGES VIEW ─ */}
        {!loading && !error && viewAll && pdf && (
          <div className="flex flex-col items-start min-w-max gap-4 py-4 px-3 min-h-full">
            {Array.from({ length: pageCount }, (_, i) => i + 1).map((pn) => (
              <div key={pn} className="relative flex flex-col items-center mx-auto shrink-0">
                <div className="relative shadow-md border border-border/60 bg-white overflow-hidden">
                  <PdfPageCanvas pdf={pdf} pageNumber={pn} zoom={zoom} />
                </div>
                {/* Page number badge */}
                <span className="mt-1.5 text-[9px] font-semibold text-muted-foreground/50 select-none">
                  Page {pn}
                </span>
              </div>
            ))}
          </div>
        )}

        {/* ─ SINGLE PAGE VIEW ─ */}
        {!loading && !error && !viewAll && (
          <div className="flex items-start p-4 min-h-full min-w-max">
            <div
              className="relative shadow-xl border border-border/80 bg-background select-none mx-auto shrink-0"
              style={{
                width: canvasRef.current?.style.width || "auto",
                height: canvasRef.current?.style.height || "auto",
              }}
            >
              <canvas ref={canvasRef} className="block max-w-none" />

              {/* Crop selection overlay */}
              {cropActive && (
                <div
                  className="absolute inset-0 cursor-crosshair z-30 overflow-hidden"
                  onMouseDown={handleMouseDown}
                  onMouseMove={handleMouseMove}
                  onMouseUp={handleMouseUp}
                >
                  {cropRect && (
                    <div
                      className="absolute border-2 border-dashed border-primary bg-primary/5 shadow-[0_0_0_9999px_rgba(0,0,0,0.28)] pointer-events-none"
                      style={{
                        left: Math.min(cropRect.x1, cropRect.x2),
                        top: Math.min(cropRect.y1, cropRect.y2),
                        width: Math.abs(cropRect.x1 - cropRect.x2),
                        height: Math.abs(cropRect.y1 - cropRect.y2),
                      }}
                    />
                  )}
                </div>
              )}

              {/* ─ Floating icon action bar after selection ─ */}
              {showMenu && cropRect && (
                <div
                  className="absolute z-40 flex items-center gap-0.5 rounded-xl border border-border/60 bg-popover/95 backdrop-blur-sm p-1 shadow-2xl animate-in fade-in zoom-in-90 duration-150"
                  style={{
                    left: `${Math.max(4, Math.min(menuPos.x - 90, (canvasW || 400) - 188))}px`,
                    top: `${menuPos.y}px`,
                  }}
                >
                  <Hint label="Insert Text into Chat" side="top">
                    <button
                      onClick={handleInsertText}
                      className="flex h-7 w-7 items-center justify-center rounded-lg text-muted-foreground hover:bg-primary/10 hover:text-primary transition-colors"
                    >
                      <Send className="h-3.5 w-3.5" />
                    </button>
                  </Hint>

                  <Hint label="Copy Text" side="top">
                    <button
                      onClick={handleCopyText}
                      className="flex h-7 w-7 items-center justify-center rounded-lg text-muted-foreground hover:bg-muted hover:text-foreground transition-colors"
                    >
                      <Copy className="h-3.5 w-3.5" />
                    </button>
                  </Hint>

                  <Hint label="Attach Screenshot to Chat" side="top">
                    <button
                      onClick={handleAttachScreenshot}
                      className="flex h-7 w-7 items-center justify-center rounded-lg text-muted-foreground hover:bg-blue-500/10 hover:text-blue-500 transition-colors"
                    >
                      <Crop className="h-3.5 w-3.5" />
                    </button>
                  </Hint>

                  <Hint label="Explain with AI" side="top">
                    <button
                      onClick={handleExplainWithAI}
                      className="flex h-7 w-7 items-center justify-center rounded-lg text-muted-foreground hover:bg-indigo-500/10 hover:text-indigo-500 transition-colors"
                    >
                      <Sparkles className="h-3.5 w-3.5" />
                    </button>
                  </Hint>

                  <Hint label="Copy as Image" side="top">
                    <button
                      onClick={handleCopyImage}
                      className="flex h-7 w-7 items-center justify-center rounded-lg text-muted-foreground hover:bg-emerald-500/10 hover:text-emerald-500 transition-colors"
                    >
                      <Maximize2 className="h-3.5 w-3.5" />
                    </button>
                  </Hint>

                  <div className="w-px h-4 bg-border/50 mx-0.5" />

                  <Hint label="Cancel Selection" side="top">
                    <button
                      onClick={cleanupSelection}
                      className="flex h-7 w-7 items-center justify-center rounded-lg text-muted-foreground hover:bg-destructive/10 hover:text-destructive transition-colors"
                    >
                      <X className="h-3.5 w-3.5" />
                    </button>
                  </Hint>
                </div>
              )}
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
