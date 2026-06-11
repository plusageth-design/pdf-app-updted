import { useCallback, useEffect, useRef } from "react";

/**
 * Vertical drag handle for resizing a side panel.
 * - side="left": dragging right increases width (use for sidebar)
 * - side="right": dragging left increases width (use for right panel)
 */
export function ResizeHandle({
  side, value, onChange, min, max, className,
}: {
  side: "left" | "right";
  value: number;
  onChange: (n: number) => void;
  min: number;
  max: number;
  className?: string;
}) {
  const startX = useRef(0);
  const startVal = useRef(0);
  const dragging = useRef(false);

  const onMove = useCallback((e: PointerEvent) => {
    if (!dragging.current) return;
    const dx = e.clientX - startX.current;
    const delta = side === "left" ? dx : -dx;
    const next = Math.min(max, Math.max(min, startVal.current + delta));
    onChange(next);
  }, [side, min, max, onChange]);

  const onUp = useCallback(() => {
    dragging.current = false;
    document.body.style.cursor = "";
    document.body.style.userSelect = "";
    window.removeEventListener("pointermove", onMove);
    window.removeEventListener("pointerup", onUp);
  }, [onMove]);

  const onDown = (e: React.PointerEvent) => {
    e.preventDefault();
    dragging.current = true;
    startX.current = e.clientX;
    startVal.current = value;
    document.body.style.cursor = "col-resize";
    document.body.style.userSelect = "none";
    window.addEventListener("pointermove", onMove);
    window.addEventListener("pointerup", onUp);
  };

  useEffect(() => () => onUp(), [onUp]);

  return (
    <div
      role="separator"
      aria-orientation="vertical"
      onPointerDown={onDown}
      onDoubleClick={() => onChange(side === "left" ? 256 : 280)}
      className={
        "group relative z-20 w-1 shrink-0 cursor-col-resize select-none " +
        "bg-border/50 hover:bg-primary/60 active:bg-primary transition-colors " + (className || "")
      }
      style={{ touchAction: "none" }}
      title="Drag to resize · double-click to reset"
    >
      {/* widened invisible hit zone for easier grabbing */}
      <div className="absolute inset-y-0 -left-1.5 -right-1.5" />
      {/* visible grip dots on hover */}
      <div className="pointer-events-none absolute left-1/2 top-1/2 flex -translate-x-1/2 -translate-y-1/2 flex-col gap-0.5 opacity-0 transition-opacity group-hover:opacity-100">
        <span className="h-0.5 w-0.5 rounded-full bg-primary-foreground" />
        <span className="h-0.5 w-0.5 rounded-full bg-primary-foreground" />
        <span className="h-0.5 w-0.5 rounded-full bg-primary-foreground" />
      </div>
    </div>
  );
}
