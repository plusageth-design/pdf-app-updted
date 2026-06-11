import { useState } from "react";
import { PageThumbnail } from "./PageThumbnail";
import { Trash2, Copy, Download, ZoomIn, ZoomOut, Check } from "lucide-react";

type Props = {
  pdf: any;
  pageCount: number;
  page: number;
  pageOrder: number[];
  setPageOrder: (next: number[]) => void;
  onOpenPage: (n: number) => void;
  onDuplicate?: (pageNums: number[]) => void;
  onDelete?: (pageNums: number[]) => void;
  onExport?: (pageNums: number[]) => void;
};

const SIZES = [180, 220, 280, 340, 420];

/** Gallery Mode — responsive grid of all pages, multi-select + bulk actions. */
export function GalleryView({
  pdf, pageCount, page, pageOrder, setPageOrder, onOpenPage,
  onDuplicate, onDelete, onExport,
}: Props) {
  const [sizeIdx, setSizeIdx] = useState(2);
  const [selected, setSelected] = useState<Set<number>>(new Set());
  const [dragIdx, setDragIdx] = useState<number | null>(null);
  const [overIdx, setOverIdx] = useState<number | null>(null);

  const list = pageOrder.length === pageCount ? pageOrder : Array.from({ length: pageCount }, (_, i) => i + 1);
  const cardWidth = SIZES[sizeIdx];

  const toggle = (idx: number, e: React.MouseEvent) => {
    e.stopPropagation();
    const next = new Set(selected);
    if (next.has(idx)) next.delete(idx); else next.add(idx);
    setSelected(next);
  };

  const onDrop = (idx: number) => {
    if (dragIdx === null || dragIdx === idx) { setDragIdx(null); setOverIdx(null); return; }
    const arr = [...list];
    const [moved] = arr.splice(dragIdx, 1);
    arr.splice(idx, 0, moved);
    setPageOrder(arr);
    setDragIdx(null); setOverIdx(null);
  };

  const selectedPageNums = [...selected].map((i) => list[i]).filter(Boolean);

  return (
    <div className="flex h-full w-full flex-col bg-muted/20">
      {/* Toolbar */}
      <div className="flex items-center justify-between gap-3 border-b border-border bg-card/60 px-4 py-2 backdrop-blur">
        <div className="flex items-center gap-2 text-xs">
          <span className="font-semibold">Gallery</span>
          <span className="text-muted-foreground">· {list.length} pages</span>
          {selected.size > 0 && (
            <span className="rounded-full bg-primary/10 px-2 py-0.5 text-[10px] font-medium text-primary">
              {selected.size} selected
            </span>
          )}
        </div>

        <div className="flex items-center gap-1">
          {selected.size > 0 && (
            <>
              <BarBtn icon={Copy} label="Duplicate" onClick={() => { onDuplicate?.(selectedPageNums); setSelected(new Set()); }} />
              <BarBtn icon={Download} label="Export selected" onClick={() => onExport?.(selectedPageNums)} />
              <BarBtn icon={Trash2} label="Remove" danger onClick={() => { onDelete?.(selectedPageNums); setSelected(new Set()); }} />
              <div className="mx-1 h-4 w-px bg-border" />
            </>
          )}
          <BarBtn icon={ZoomOut} label="Smaller" onClick={() => setSizeIdx((i) => Math.max(0, i - 1))} />
          <BarBtn icon={ZoomIn} label="Larger" onClick={() => setSizeIdx((i) => Math.min(SIZES.length - 1, i + 1))} />
        </div>
      </div>

      {/* Grid */}
      <div className="flex-1 overflow-y-auto p-6">
        <div
          className="grid gap-5"
          style={{ gridTemplateColumns: `repeat(auto-fill, minmax(${cardWidth}px, 1fr))` }}
        >
          {list.map((pageNum, idx) => {
            const isActive = pageNum === page;
            const isSel = selected.has(idx);
            const isOver = overIdx === idx;
            return (
              <div
                key={`${pageNum}-${idx}`}
                draggable
                onDragStart={() => setDragIdx(idx)}
                onDragOver={(e) => { e.preventDefault(); setOverIdx(idx); }}
                onDrop={() => onDrop(idx)}
                onDragEnd={() => { setDragIdx(null); setOverIdx(null); }}
                onClick={() => onOpenPage(pageNum)}
                className={`group relative flex cursor-pointer flex-col gap-2 rounded-xl border bg-card p-2 shadow-sm transition-all hover:-translate-y-0.5 hover:shadow-lg ${
                  isActive ? "border-primary ring-2 ring-primary/30" : isSel ? "border-primary/60" : "border-border"
                } ${isOver ? "ring-2 ring-primary/60" : ""}`}
              >
                {/* Selection checkbox */}
                <button
                  onClick={(e) => toggle(idx, e)}
                  aria-label={isSel ? "Deselect page" : "Select page"}
                  className={`absolute left-3 top-3 z-10 flex h-5 w-5 items-center justify-center rounded-md border transition-all ${
                    isSel
                      ? "border-primary bg-primary text-primary-foreground"
                      : "border-border bg-card/80 text-transparent opacity-0 group-hover:opacity-100"
                  }`}
                >
                  {isSel && <Check className="h-3 w-3" />}
                </button>

                <div className="overflow-hidden rounded-lg ring-1 ring-border">
                  <PageThumbnail pdf={pdf} pageNumber={pageNum} width={cardWidth} />
                </div>
                <div className="flex items-center justify-between px-1 text-[11px]">
                  <span className={`font-medium tabular-nums ${isActive ? "text-primary" : "text-foreground"}`}>
                    Page {pageNum}
                  </span>
                  <span className="text-muted-foreground">#{idx + 1}</span>
                </div>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
}

function BarBtn({ icon: Icon, label, onClick, danger }: { icon: React.ElementType; label: string; onClick: () => void; danger?: boolean }) {
  return (
    <button
      onClick={onClick} title={label}
      className={`flex h-7 w-7 items-center justify-center rounded-md transition ${
        danger ? "text-destructive hover:bg-destructive/10" : "text-muted-foreground hover:bg-muted hover:text-foreground"
      }`}
    >
      <Icon className="h-3.5 w-3.5" />
    </button>
  );
}
