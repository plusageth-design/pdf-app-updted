import { useEffect, useRef, useState } from "react";

/** Lazy-rendered thumbnail of a single PDF page. */
export function PageThumbnail({
  pdf, pageNumber, width = 140, eager = false,
}: { pdf: any; pageNumber: number; width?: number; eager?: boolean }) {
  const ref = useRef<HTMLCanvasElement>(null);
  const wrapRef = useRef<HTMLDivElement>(null);
  const [visible, setVisible] = useState(eager);
  const [ready, setReady] = useState(false);

  useEffect(() => {
    if (eager) return;
    const el = wrapRef.current;
    if (!el || typeof IntersectionObserver === "undefined") { setVisible(true); return; }
    const io = new IntersectionObserver((entries) => {
      entries.forEach((e) => { if (e.isIntersecting) { setVisible(true); io.disconnect(); } });
    }, { rootMargin: "200px" });
    io.observe(el);
    return () => io.disconnect();
  }, [eager]);

  useEffect(() => {
    if (!visible || !pdf) return;
    let cancelled = false;
    let task: any;
    (async () => {
      try {
        const p = await pdf.getPage(pageNumber);
        const vp1 = p.getViewport({ scale: 1 });
        const scale = width / vp1.width;
        const vp = p.getViewport({ scale });
        const c = ref.current; if (!c) return;
        c.width = vp.width; c.height = vp.height;
        c.style.width = `${vp.width}px`; c.style.height = `${vp.height}px`;
        const ctx = c.getContext("2d")!;
        task = p.render({ canvasContext: ctx, viewport: vp, canvas: c });
        await task.promise;
        if (!cancelled) setReady(true);
      } catch {}
    })();
    return () => { cancelled = true; task?.cancel?.(); };
  }, [visible, pdf, pageNumber, width]);

  return (
    <div ref={wrapRef} className="relative" style={{ width, aspectRatio: "0.77 / 1" }}>
      {!ready && (
        <div className="absolute inset-0 animate-pulse rounded-md bg-muted/60" />
      )}
      <canvas
        ref={ref}
        className={`block h-full w-full rounded-md bg-white transition-opacity ${ready ? "opacity-100" : "opacity-0"}`}
      />
    </div>
  );
}
