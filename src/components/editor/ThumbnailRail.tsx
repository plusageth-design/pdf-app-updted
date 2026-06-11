import { useState } from "react";
import { createPortal } from "react-dom";
import { PageThumbnail } from "./PageThumbnail";
import { Copy, Trash2, ChevronRight, Check } from "lucide-react";
import { cn } from "@/lib/utils";
import { Hint } from "@/components/ui/hint";

type Props = {
  pdf: any;
  pageCount: number;
  page: number;
  setPage: (n: number) => void;
  pageOrder: number[];
  setPageOrder: (next: number[]) => void;
  onDuplicate?: (indices: number[]) => void;
  onDelete?: (indices: number[]) => void;
};

/** Vertical thumbnail rail for Thumbnail Mode — drag-reorder + multi-select. */
export function ThumbnailRail({
  pdf, pageCount, page, setPage, pageOrder, setPageOrder, onDuplicate, onDelete,
}: Props) {
  const [selected, setSelected] = useState<Set<number>>(new Set());
  const [dragIdx, setDragIdx] = useState<number | null>(null);
  const [overIdx, setOverIdx] = useState<number | null>(null);
  const [hoverPreview, setHoverPreview] = useState<{ pageNum: number; top: number } | null>(null);

  const list = pageOrder.length === pageCount ? pageOrder : Array.from({ length: pageCount }, (_, i) => i + 1);

  const toggleSelect = (idx: number, e: React.MouseEvent) => {
    if (e.shiftKey || e.metaKey || e.ctrlKey) {
      const next = new Set(selected);
      if (next.has(idx)) next.delete(idx); else next.add(idx);
      setSelected(next);
    } else {
      setSelected(new Set([idx]));
    }
  };

  const onDragStart = (idx: number, e: React.DragEvent) => {
    setDragIdx(idx);
    e.dataTransfer.effectAllowed = "move";
    // Set a transparent drag image or just rely on default
  };

  const onDragOverItem = (idx: number, e: React.DragEvent) => {
    e.preventDefault();
    e.dataTransfer.dropEffect = "move";
    if (overIdx !== idx) setOverIdx(idx);
  };

  const onDrop = (idx: number) => {
    if (dragIdx === null) return;
    const arr = [...list];
    const [moved] = arr.splice(dragIdx, 1);
    arr.splice(idx, 0, moved);
    setPageOrder(arr);
    setDragIdx(null);
    setOverIdx(null);
  };

  const selectedPageNums = [...selected].map((i) => list[i]).filter(Boolean);

  return (
    <div className="relative flex h-full w-full flex-col bg-card/40 backdrop-blur">
      <div className="flex items-center justify-between border-b border-border px-4 py-3">
        <div className="text-[11px] font-bold uppercase tracking-widest text-muted-foreground/60">Pages</div>
        <div className="rounded-full bg-muted px-2 py-0.5 text-[10px] font-bold tabular-nums text-muted-foreground">{list.length}</div>
      </div>

      {selected.size > 0 && (
        <div className="flex items-center gap-1 border-b border-border bg-primary/5 px-3 py-2 text-[11px] animate-in slide-in-from-top duration-300">
          <span className="font-bold text-primary">{selected.size} selected</span>
            <div className="ml-auto flex items-center gap-1">
              <Hint label="Duplicate selected" side="bottom">
                <button
                  onClick={() => { onDuplicate?.(selectedPageNums); setSelected(new Set()); }}
                  className="flex h-7 w-7 items-center justify-center rounded-lg bg-background border border-border shadow-sm text-muted-foreground hover:text-primary transition-all active:scale-95"
                ><Copy className="h-3.5 w-3.5" /></button>
              </Hint>
              <Hint label="Remove selected" side="bottom">
                <button
                  onClick={() => { onDelete?.(selectedPageNums); setSelected(new Set()); }}
                  className="flex h-7 w-7 items-center justify-center rounded-lg bg-background border border-border shadow-sm text-destructive hover:bg-destructive/10 transition-all active:scale-95"
                ><Trash2 className="h-3.5 w-3.5" /></button>
              </Hint>
            </div>
          </div>
        )}

        <div className="flex-1 overflow-y-auto px-2 py-3 custom-scrollbar">
          <div className="flex flex-col gap-1.5">
            {list.map((pageNum, idx) => {
              const isActive = pageNum === page;
              const isSel = selected.has(idx);
              const isDragging = dragIdx === idx;
              const isOver = overIdx === idx && dragIdx !== idx;
              
              return (
                <div key={`${pageNum}-${idx}`} className="relative group/item">
                  {/* Drop indicator above */}
                  {isOver && overIdx <= (dragIdx ?? -1) && (
                    <div className="absolute -top-1.5 left-0 right-0 h-0.5 rounded-full bg-primary shadow-[0_0_8px_rgba(59,130,246,0.6)] animate-pulse z-10" />
                  )}
                  
                  <div
                    onDragOver={(e) => onDragOverItem(idx, e)}
                    onDrop={() => onDrop(idx)}
                    onDragEnd={() => { setDragIdx(null); setOverIdx(null); }}
                    onClick={(e) => { 
                      if (e.shiftKey || e.metaKey || e.ctrlKey || selected.size > 1) {
                        toggleSelect(idx, e);
                      } else {
                        setPage(pageNum);
                        setSelected(new Set([idx]));
                      }
                    }}
                    onMouseEnter={(e) => {
                      const r = (e.currentTarget as HTMLElement).getBoundingClientRect();
                      setHoverPreview({ pageNum, top: r.top });
                    }}
                    onMouseLeave={() => setHoverPreview(null)}
                    className={cn(
                      "group relative flex items-center gap-3 rounded-xl border p-2 transition-all duration-200",
                      isActive
                        ? "border-primary bg-primary/5 shadow-md scale-[1.02] z-10"
                        : isSel
                        ? "border-primary/40 bg-primary/5"
                        : "border-transparent hover:border-border/50 hover:bg-muted/30",
                      isDragging && "border-2 border-dashed border-primary/30 bg-primary/[0.02] opacity-40 shadow-none z-0",
                      isOver && "translate-y-1"
                    )}
                  >
                    {/* Multi-select Checkbox */}
                    <div 
                      onClick={(e) => { e.stopPropagation(); toggleSelect(idx, e as any); }}
                      className={cn(
                        "absolute left-8 top-3 z-20 flex h-4 w-4 items-center justify-center rounded border bg-background transition-all hover:scale-110",
                        isSel ? "border-primary bg-primary text-white" : "border-border/50 opacity-0 group-hover/item:opacity-100",
                        selected.size > 0 && "opacity-100"
                      )}
                    >
                      {isSel && <Check className="h-3 w-3" />}
                    </div>

                    <Hint label="Drag to reorder" side="right">
                      <span 
                        draggable
                        onDragStart={(e) => onDragStart(idx, e)}
                        className={cn(
                          "w-6 shrink-0 text-center text-[11px] font-bold tabular-nums transition-all cursor-grab active:cursor-grabbing hover:bg-primary/10 rounded-md py-1",
                          isActive ? "text-primary" : "text-muted-foreground/40 hover:text-primary"
                        )}
                      >
                        {idx + 1}
                      </span>
                    </Hint>
                  <div className={cn(
                    "flex-1 overflow-hidden rounded-lg ring-1 transition-all cursor-pointer",
                    isActive ? "ring-primary/30 shadow-lg shadow-primary/5" : "ring-border/50"
                  )}>
                    <PageThumbnail pdf={pdf} pageNumber={pageNum} width={140} />
                  </div>
                  {isActive && !isSel && (
                    <div className="absolute -right-1 top-1/2 flex h-5 w-5 -translate-y-1/2 items-center justify-center rounded-full bg-primary text-white shadow-lg ring-4 ring-background">
                      <ChevronRight className="h-3 w-3" />
                    </div>
                  )}
                </div>

                {/* Drop indicator below */}
                {isOver && overIdx > (dragIdx ?? -1) && (
                  <div className="absolute -bottom-1.5 left-0 right-0 h-0.5 rounded-full bg-primary shadow-[0_0_8px_rgba(59,130,246,0.6)] animate-pulse z-10" />
                )}
              </div>
            );
          })}
        </div>
      </div>

      {/* Hover zoom preview - Rendered via Portal to escape stacking contexts */}
      {hoverPreview && dragIdx === null && typeof document !== "undefined" && createPortal(
        <div
          className="pointer-events-none fixed z-[99999] ml-2 hidden rounded-xl border border-border/40 bg-card p-2 shadow-[0_15px_40px_rgba(0,0,0,0.2)] animate-in fade-in zoom-in-95 duration-200 lg:block"
          style={{ 
            left: 240, 
            top: Math.max(20, Math.min(window.innerHeight - 300, hoverPreview.top - 60)) 
          }}
        >
          <div className="overflow-hidden rounded-lg border border-border/20 bg-background shadow-inner">
            <PageThumbnail pdf={pdf} pageNumber={hoverPreview.pageNum} width={180} eager />
          </div>
          <div className="mt-1.5 text-center text-[10px] font-bold text-muted-foreground uppercase tracking-widest opacity-50">
            Page {hoverPreview.pageNum}
          </div>
        </div>,
        document.body
      )}
    </div>
  );
}
