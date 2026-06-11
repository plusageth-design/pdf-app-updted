import { useMemo } from "react";
import type { Anno } from "@/lib/annotation-store";
import { Type, StickyNote, Square, Circle, Pen, Highlighter, ArrowRight, Minus, Eye, EyeOff, Trash2 } from "lucide-react";
import { cn } from "@/lib/utils";
import { Hint } from "@/components/ui/hint";

const ICON: Record<string, React.ElementType> = {
  pen: Pen, highlighter: Highlighter, rect: Square, circle: Circle,
  arrow: ArrowRight, line: Minus, text: Type, note: StickyNote,
};

/** Notion / NotebookLM-style block list of annotations on the current page. */
export function VisualModePanel({
  annotations, page, selectedId, setSelectedId,
  onUpdate, onDelete, onClose,
}: {
  annotations: Anno[];
  page: number;
  selectedId: string | null;
  setSelectedId: (id: string | null) => void;
  onUpdate: (id: string, patch: Partial<Anno>) => void;
  onDelete: (id: string) => void;
  onClose: () => void;
}) {
  const items = useMemo(() => annotations.filter((a) => a.page === page), [annotations, page]);

  return (
    <aside className="hidden w-80 shrink-0 flex-col border-l border-border bg-card/50 backdrop-blur lg:flex animate-fade-in">
      <header className="flex items-center justify-between border-b border-border px-4 py-3">
        <div>
          <p className="text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">Visual mode</p>
          <p className="text-sm font-semibold">Page {page} · {items.length} block{items.length === 1 ? "" : "s"}</p>
        </div>
        <button onClick={onClose} className="rounded-md px-2 py-1 text-xs text-muted-foreground hover:bg-muted">Exit</button>
      </header>
      <div className="flex-1 space-y-2 overflow-y-auto p-3">
        {items.length === 0 && (
          <p className="rounded-lg border border-dashed border-border p-4 text-center text-xs text-muted-foreground">
            No blocks on this page yet. Add annotations on the canvas — they appear here as cards.
          </p>
        )}
        {items.map((a) => {
          const Icon = ICON[a.type] || Square;
          const label = labelFor(a);
          const active = selectedId === a.id;
          return (
            <div
              key={a.id}
              onClick={() => setSelectedId(a.id)}
              className={cn(
                "group relative cursor-pointer rounded-xl border bg-background p-3 transition-all hover:shadow-md",
                active ? "border-primary ring-2 ring-primary/20" : "border-border",
                a.hidden && "opacity-50",
              )}
            >
              <div className="flex items-start gap-2">
                <span
                  className="mt-0.5 flex h-7 w-7 shrink-0 items-center justify-center rounded-lg"
                  style={{ background: ((a as any).color || "#7c3aed") + "20", color: (a as any).color || "currentColor" }}
                >
                  <Icon className="h-3.5 w-3.5" />
                </span>
                <div className="min-w-0 flex-1">
                  <p className="truncate text-xs font-semibold capitalize">{a.name || a.type}</p>
                  <p className="mt-0.5 line-clamp-2 text-[11px] text-muted-foreground">{label}</p>
                </div>
              </div>
              {a.type === "text" && (
                <textarea
                  defaultValue={(a as any).text}
                  onClick={(e) => e.stopPropagation()}
                  onBlur={(e) => onUpdate(a.id, { text: e.target.value } as any)}
                  className="mt-2 h-16 w-full resize-none rounded-md border border-border bg-muted/40 p-2 text-xs outline-none focus:ring-2 focus:ring-primary/30"
                  placeholder="Edit text…"
                />
              )}
              {a.type === "note" && (
                <textarea
                  defaultValue={(a as any).text}
                  onClick={(e) => e.stopPropagation()}
                  onBlur={(e) => onUpdate(a.id, { text: e.target.value } as any)}
                  className="mt-2 h-16 w-full resize-none rounded-md p-2 text-xs outline-none"
                  style={{ background: ((a as any).color || "#fde68a") }}
                  placeholder="Note…"
                />
              )}
              <div className="mt-2 flex items-center gap-1 opacity-0 transition group-hover:opacity-100">
                <Hint label={a.hidden ? "Show" : "Hide"} side="top">
                  <button
                    onClick={(e) => { e.stopPropagation(); onUpdate(a.id, { hidden: !a.hidden } as any); }}
                    className="rounded-md p-1 text-muted-foreground hover:bg-muted"
                  >
                    {a.hidden ? <EyeOff className="h-3 w-3" /> : <Eye className="h-3 w-3" />}
                  </button>
                </Hint>
                <Hint label="Delete" side="top">
                  <button
                    onClick={(e) => { e.stopPropagation(); onDelete(a.id); }}
                    className="rounded-md p-1 text-destructive hover:bg-destructive/10"
                  >
                    <Trash2 className="h-3 w-3" />
                  </button>
                </Hint>
              </div>
            </div>
          );
        })}
      </div>
    </aside>
  );
}

function labelFor(a: Anno): string {
  if (a.type === "text" || a.type === "note") return (a as any).text || "(empty)";
  if (a.type === "rect" || a.type === "circle") return `${Math.round((a as any).w)}×${Math.round((a as any).h)} px`;
  if (a.type === "line" || a.type === "arrow") {
    const dx = (a as any).x2 - (a as any).x1, dy = (a as any).y2 - (a as any).y1;
    return `length ${Math.round(Math.hypot(dx, dy))} px`;
  }
  return `stroke · ${((a as any).points?.length || 0) / 2} pts`;
}
