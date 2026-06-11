import { useEffect, useRef, useState } from "react";
import {
  MousePointer2, Pen, Highlighter, Eraser, Square, Circle, ArrowRight, Minus, Type, StickyNote,
  Undo2, Redo2, ZoomIn, ZoomOut, ChevronLeft, ChevronRight, Maximize2, Columns2,
  Bookmark, Grid3x3, TextCursor,
} from "lucide-react";
import type { Tool } from "@/lib/annotation-store";
import { cn } from "@/lib/utils";
import { Slider } from "@/components/ui/slider";
import { Input } from "@/components/ui/input";
import { ExportDropdown } from "./ExportDropdown";
import { SaveButton, type SaveState } from "./SaveButton";
import { Hint } from "@/components/ui/hint";

const groups: { label: string; tools: { key: Tool; icon: React.ElementType; label: string }[] }[] = [
  { label: "Select", tools: [
    { key: "select", icon: MousePointer2, label: "Select Annotations (V)" },
    { key: "text-select", icon: TextCursor, label: "Select PDF Text (S)" },
  ]},
  { label: "Draw", tools: [
    { key: "pen", icon: Pen, label: "Pen — smooth freehand (P)" },
    { key: "highlighter", icon: Highlighter, label: "Highlighter (H)" },
    { key: "eraser", icon: Eraser, label: "Eraser — click stroke to remove" },
  ]},
  { label: "Shapes", tools: [
    { key: "rect", icon: Square, label: "Rectangle — drag to draw" },
    { key: "circle", icon: Circle, label: "Ellipse — drag to draw" },
    { key: "arrow", icon: ArrowRight, label: "Arrow — Shift to constrain" },
    { key: "line", icon: Minus, label: "Line — Shift to constrain" },
  ]},
  { label: "Text", tools: [
    { key: "text", icon: Type, label: "Text (T)" },
    { key: "note", icon: StickyNote, label: "Sticky note (N)" },
  ]},
];

export function EditorToolbar({
  tool, setTool, onUndo, onRedo, canUndo, canRedo,
  zoom, setZoom, page, pageCount, setPage,
  focusMode, toggleFocus, splitView, toggleSplit,
  snap, toggleSnap, onBookmark, onSave, onExport,
  saveState, docName, estimatedBytes, shareUrl,
  spaceId, pdfId,
}: {
  tool: Tool; setTool: (t: Tool) => void;
  onUndo: () => void; onRedo: () => void; canUndo: boolean; canRedo: boolean;
  zoom: number; setZoom: (z: number) => void;
  page: number; pageCount: number; setPage: (p: number) => void;
  focusMode: boolean; toggleFocus: () => void;
  splitView: boolean; toggleSplit: () => void;
  snap: boolean; toggleSnap: () => void;
  onBookmark: () => void; onSave: () => void;
  onExport: (fileName: string) => Promise<void> | void;
  saveState?: SaveState;
  docName: string;
  estimatedBytes?: number;
  shareUrl?: string;
  spaceId?: string;
  pdfId?: string;
}) {
  const scrollRef = useRef<HTMLDivElement>(null);
  const [fade, setFade] = useState({ left: false, right: false });

  const updateFades = () => {
    const el = scrollRef.current;
    if (!el) return;
    setFade({
      left: el.scrollLeft > 2,
      right: el.scrollLeft + el.clientWidth < el.scrollWidth - 2,
    });
  };

  useEffect(() => {
    updateFades();
    const el = scrollRef.current;
    if (!el) return;
    const ro = new ResizeObserver(updateFades);
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  const onWheel = (e: React.WheelEvent<HTMLDivElement>) => {
    const el = scrollRef.current;
    if (!el) return;
    // Convert vertical wheel (or Shift+wheel) to horizontal scroll
    if (e.deltaY !== 0 && Math.abs(e.deltaY) > Math.abs(e.deltaX)) {
      el.scrollLeft += e.deltaY;
    }
  };

  return (
    <div className="sticky top-0 z-30 flex h-14 w-full min-w-0 items-center border-b border-border bg-card/60 px-3 backdrop-blur">
      {/* Scrollable tool region */}
      <div className="relative flex min-w-0 flex-1 items-center">
        {/* Left fade */}
        <div
          className={cn(
            "pointer-events-none absolute inset-y-0 left-0 z-10 w-8 bg-gradient-to-r from-card to-transparent transition-opacity",
            fade.left ? "opacity-100" : "opacity-0",
          )}
        />
        {/* Right fade */}
        <div
          className={cn(
            "pointer-events-none absolute inset-y-0 right-0 z-10 w-8 bg-gradient-to-l from-card to-transparent transition-opacity",
            fade.right ? "opacity-100" : "opacity-0",
          )}
        />

        <div
          ref={scrollRef}
          onScroll={updateFades}
          onWheel={onWheel}
          className="flex min-w-0 flex-1 items-center gap-1.5 overflow-x-auto overflow-y-hidden whitespace-nowrap [scrollbar-width:thin] [&::-webkit-scrollbar]:h-1 [&::-webkit-scrollbar-thumb]:rounded-full [&::-webkit-scrollbar-thumb]:bg-border"
          style={{ scrollBehavior: "smooth" }}
        >
          {groups.map((g, gi) => (
            <div key={g.label} className="flex shrink-0 items-center">
              <div className="flex shrink-0 items-center gap-0.5 rounded-lg bg-muted/50 p-1">
                {g.tools.map(({ key, icon: Icon, label }) => (
                  <Hint key={key} label={label} side="bottom" sideOffset={8}>
                    <button
                      onClick={() => setTool(key)}
                      className={cn(
                        "flex h-9 w-9 shrink-0 items-center justify-center rounded-md transition relative active:scale-[0.97]",
                        tool === key ? "bg-card text-primary shadow-sm ring-1 ring-primary/30" : "text-muted-foreground hover:text-foreground",
                      )}
                    >
                      <Icon className="h-4 w-4" />
                    </button>
                  </Hint>
                ))}
              </div>
              {gi < groups.length - 1 && <div className="mx-1 h-6 w-px shrink-0 bg-border" />}
            </div>
          ))}

          <Divider />

          <IconBtn onClick={onUndo} disabled={!canUndo} icon={Undo2} label="Undo" />
          <IconBtn onClick={onRedo} disabled={!canRedo} icon={Redo2} label="Redo" />

          <Divider />

          <IconBtn onClick={() => setPage(Math.max(1, page - 1))} disabled={page <= 1} icon={ChevronLeft} label="Previous page" />
          <div className="flex shrink-0 items-center gap-1">
            <Hint label="Jump to page" side="bottom" sideOffset={8}>
              <Input
                type="number"
                value={page}
                onChange={(e) => {
                  const n = Number(e.target.value);
                  if (n >= 1 && n <= pageCount) setPage(n);
                }}
                className="h-8 w-12 px-1 text-center text-xs"
              />
            </Hint>
            <span className="text-xs text-muted-foreground">/ {pageCount || "—"}</span>
          </div>
          <IconBtn onClick={() => setPage(Math.min(pageCount, page + 1))} disabled={page >= pageCount} icon={ChevronRight} label="Next page" />

          <Divider />

          <IconBtn onClick={() => setZoom(Math.max(0.4, zoom - 0.1))} icon={ZoomOut} label="Zoom out" />
          <div className="flex w-32 shrink-0 items-center gap-2">
            <Hint label={`Zoom: ${Math.round(zoom * 100)}%`} side="bottom" sideOffset={8}>
              <Slider value={[zoom * 100]} min={40} max={300} step={10} onValueChange={(v) => setZoom(v[0] / 100)} />
            </Hint>
            <span className="w-10 text-right text-xs tabular-nums text-muted-foreground">{Math.round(zoom * 100)}%</span>
          </div>
          <IconBtn onClick={() => setZoom(Math.min(3, zoom + 0.1))} icon={ZoomIn} label="Zoom in" />

          <Divider />

          <IconBtn onClick={toggleSnap} icon={Grid3x3} active={snap} label="Snap to grid" />
          <IconBtn onClick={toggleSplit} icon={Columns2} active={splitView} label="Split view" />
          <IconBtn onClick={toggleFocus} icon={Maximize2} active={focusMode} label="Focus mode" />
        </div>
      </div>

      {/* Pinned right action cluster (always visible) */}
      <div className="ml-2 flex shrink-0 items-center gap-1.5 border-l border-border pl-2">
        <IconBtn onClick={onBookmark} icon={Bookmark} label="Bookmark page" />
        <SaveButton state={saveState ?? "idle"} onClick={onSave} />
        <ExportDropdown
          defaultName={docName}
          estimatedBytes={estimatedBytes}
          onExportPdf={(fn) => onExport(fn)}
          shareUrl={shareUrl}
          spaceId={spaceId}
          pdfId={pdfId}
        />
      </div>
    </div>
  );
}

function IconBtn({ onClick, disabled, icon: Icon, label, active }: {
  onClick: () => void; disabled?: boolean; icon: React.ElementType; label: string; active?: boolean;
}) {
  return (
    <Hint label={label} side="bottom" sideOffset={8}>
      <button
        onClick={onClick}
        disabled={disabled}
        className={cn(
          "flex h-9 w-9 shrink-0 items-center justify-center rounded-lg transition active:scale-[0.97]",
          active ? "bg-primary/15 text-primary" : "text-muted-foreground hover:bg-muted hover:text-foreground",
          "disabled:opacity-30 disabled:hover:bg-transparent disabled:active:scale-100",
        )}
      >
        <Icon className="h-4 w-4" />
      </button>
    </Hint>
  );
}

function Divider() {
  return <div className="mx-1 h-6 w-px shrink-0 bg-border" />;
}
