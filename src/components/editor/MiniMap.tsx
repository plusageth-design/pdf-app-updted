import { useEffect, useRef, useState } from "react";
import { pdfjsLib } from "@/lib/pdfjs";
import { GripVertical, X } from "lucide-react";
import { setLayout } from "@/lib/layout-store";

/** Mini-map: draggable, toggleable thumbnail of the current page. */
export function MiniMap({
  pdf, page, onJump, pos, onClose,
}: {
  pdf: any;
  page: number;
  onJump: (n: number) => void;
  pos: { x: number; y: number } | null;
  onClose: () => void;
}) {
  const ref = useRef<HTMLCanvasElement>(null);
  const [count, setCount] = useState(0);
  const dragRef = useRef<{ ox: number; oy: number; px: number; py: number } | null>(null);

  useEffect(() => { if (pdf) setCount(pdf.numPages); }, [pdf]);

  useEffect(() => {
    let cancelled = false;
    (async () => {
      if (!pdf) return;
      const p = await pdf.getPage(page);
      const vp = p.getViewport({ scale: 0.3 });
      const c = ref.current; if (!c) return;
      c.width = vp.width; c.height = vp.height;
      c.style.width = `${vp.width}px`; c.style.height = `${vp.height}px`;
      const ctx = c.getContext("2d")!;
      const task = p.render({ canvasContext: ctx, viewport: vp, canvas: c });
      try { await task.promise; } catch {}
      if (cancelled) return;
    })();
    return () => { cancelled = true; };
  }, [pdf, page]);

  const onPointerDown = (e: React.PointerEvent) => {
    const cur = pos || { x: window.innerWidth - 200, y: window.innerHeight - 280 };
    dragRef.current = { ox: cur.x, oy: cur.y, px: e.clientX, py: e.clientY };
    (e.target as Element).setPointerCapture(e.pointerId);
  };
  const onPointerMove = (e: React.PointerEvent) => {
    if (!dragRef.current) return;
    const { ox, oy, px, py } = dragRef.current;
    const x = Math.max(8, Math.min(window.innerWidth - 200, ox + e.clientX - px));
    const y = Math.max(8, Math.min(window.innerHeight - 100, oy + e.clientY - py));
    setLayout({ miniMapPos: { x, y } });
  };
  const onPointerUp = (e: React.PointerEvent) => {
    dragRef.current = null;
    try { (e.target as Element).releasePointerCapture(e.pointerId); } catch {}
  };

  if (!pdf) return null;
  const style: React.CSSProperties = pos
    ? { left: pos.x, top: pos.y }
    : { right: 16, bottom: 80 };
  return (
    <div
      className="fixed z-30 w-44 rounded-xl glass p-2 shadow-2xl animate-scale-in"
      style={style}
    >
      <div className="mb-1 flex items-center justify-between text-[10px] font-medium uppercase tracking-wider text-muted-foreground">
        <button
          onPointerDown={onPointerDown}
          onPointerMove={onPointerMove}
          onPointerUp={onPointerUp}
          className="flex cursor-grab items-center gap-1 active:cursor-grabbing"
          aria-label="Drag mini-map"
        >
          <GripVertical className="h-3 w-3" />
          <span>{page}/{count}</span>
        </button>
        <button onClick={onClose} className="rounded p-0.5 hover:bg-muted" aria-label="Hide mini-map">
          <X className="h-3 w-3" />
        </button>
      </div>
      <div className="overflow-hidden rounded-md border border-border bg-white">
        <canvas ref={ref} className="block" />
      </div>
      <div className="mt-2 flex justify-between gap-1">
        <button onClick={() => onJump(Math.max(1, page - 1))} className="flex-1 rounded-md bg-muted px-2 py-0.5 text-[10px] hover:bg-accent">Prev</button>
        <button onClick={() => onJump(Math.min(count, page + 1))} className="flex-1 rounded-md bg-muted px-2 py-0.5 text-[10px] hover:bg-accent">Next</button>
      </div>
    </div>
  );
}
