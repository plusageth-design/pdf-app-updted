import { useState } from "react";
import {
  Eye, EyeOff, ChevronUp, ChevronDown, Trash2, FileText,
  Pen, Highlighter, Square, Circle, ArrowRight, Minus, StickyNote, Type,
  Lock, Unlock, GripVertical, Pencil,
} from "lucide-react";
import type { Anno } from "@/lib/annotation-store";
import { Hint } from "@/components/ui/hint";

const ICONS: Record<string, React.ElementType> = {
  pen: Pen, highlighter: Highlighter, rect: Square, circle: Circle,
  arrow: ArrowRight, line: Minus, text: Type, note: StickyNote,
};

type Dir = "up" | "down" | "top" | "bottom";

export function LayersPanel({
  annotations, selectedId, setSelectedId, onUpdate, onDelete, onMove, onReorder,
}: {
  annotations: Anno[];
  selectedId: string | null;
  setSelectedId: (id: string | null) => void;
  onUpdate: (id: string, patch: Partial<Anno>) => void;
  onDelete: (id: string) => void;
  onMove: (id: string, dir: Dir) => void;
  onReorder?: (orderTopFirst: string[]) => void;
}) {
  const [renaming, setRenaming] = useState<string | null>(null);
  const [draftName, setDraftName] = useState("");
  const [dragId, setDragId] = useState<string | null>(null);

  if (!annotations.length) {
    return <p className="px-2 text-xs text-muted-foreground">No layers on this page.</p>;
  }
  const display = annotations.slice().reverse(); // top z first

  const onDragStart = (id: string) => () => setDragId(id);
  const onDragOver = (e: React.DragEvent) => e.preventDefault();
  const onDrop = (overId: string) => (e: React.DragEvent) => {
    e.preventDefault();
    if (!dragId || dragId === overId || !onReorder) { setDragId(null); return; }
    const order = display.map((a) => a.id);
    const from = order.indexOf(dragId);
    const to = order.indexOf(overId);
    if (from < 0 || to < 0) return;
    order.splice(from, 1);
    order.splice(to, 0, dragId);
    onReorder(order);
    setDragId(null);
  };

  return (
    <div className="flex flex-col gap-0.5">
      {display.map((a) => {
        const Icon = ICONS[a.type] || FileText;
        const fallback = a.type === "text" ? (a as any).text || "Text"
          : a.type === "note" ? (a as any).text?.slice(0, 24) || "Note"
          : a.type[0].toUpperCase() + a.type.slice(1);
        const label = a.name || fallback;
        const isRenaming = renaming === a.id;
        return (
          <div
            key={a.id}
            draggable={!!onReorder}
            onDragStart={onDragStart(a.id)}
            onDragOver={onDragOver}
            onDrop={onDrop(a.id)}
            className={`group flex items-center gap-1 rounded-md px-1 py-1 text-xs transition ${
              selectedId === a.id ? "bg-primary/15 text-primary" : "hover:bg-muted"
            } ${dragId === a.id ? "opacity-50" : ""}`}
          >
            <GripVertical className="h-3 w-3 shrink-0 text-muted-foreground/60 cursor-grab" />
            {isRenaming ? (
              <input
                autoFocus
                value={draftName}
                onChange={(e) => setDraftName(e.target.value)}
                onBlur={() => { onUpdate(a.id, { name: draftName || undefined } as any); setRenaming(null); }}
                onKeyDown={(e) => { if (e.key === "Enter") { onUpdate(a.id, { name: draftName || undefined } as any); setRenaming(null); } if (e.key === "Escape") setRenaming(null); }}
                className="flex-1 min-w-0 bg-transparent outline-none border-b border-primary px-0.5"
              />
            ) : (
              <button onClick={() => setSelectedId(a.id)} onDoubleClick={() => { setRenaming(a.id); setDraftName(a.name || ""); }} className="flex flex-1 items-center gap-1.5 text-left min-w-0">
                <span className="h-3 w-3 rounded-sm shrink-0" style={{ background: (a as any).color || "#999" }} />
                <Icon className="h-3 w-3 shrink-0" />
                <span className="truncate">{label}</span>
              </button>
            )}
            <Hint label="Rename" side="top">
              <button onClick={() => { setRenaming(a.id); setDraftName(a.name || ""); }} className="opacity-0 group-hover:opacity-100 hover:text-foreground">
                <Pencil className="h-3 w-3" />
              </button>
            </Hint>
            <Hint label={a.locked ? "Unlock" : "Lock"} side="top">
              <button onClick={() => onUpdate(a.id, { locked: !a.locked } as any)} className={a.locked ? "text-amber-500" : "opacity-0 group-hover:opacity-100 hover:text-foreground"}>
                {a.locked ? <Lock className="h-3 w-3" /> : <Unlock className="h-3 w-3" />}
              </button>
            </Hint>
            <Hint label={a.hidden ? "Show" : "Hide"} side="top">
              <button onClick={() => onUpdate(a.id, { hidden: !a.hidden } as any)} className={a.hidden ? "text-muted-foreground" : "opacity-0 group-hover:opacity-100 hover:text-foreground"}>
                {a.hidden ? <EyeOff className="h-3 w-3" /> : <Eye className="h-3 w-3" />}
              </button>
            </Hint>
            <Hint label="Bring forward" side="top">
              <button onClick={() => onMove(a.id, "up")} className="opacity-0 group-hover:opacity-100 hover:text-foreground">
                <ChevronUp className="h-3 w-3" />
              </button>
            </Hint>
            <Hint label="Send backward" side="top">
              <button onClick={() => onMove(a.id, "down")} className="opacity-0 group-hover:opacity-100 hover:text-foreground">
                <ChevronDown className="h-3 w-3" />
              </button>
            </Hint>
            <Hint label="Delete" side="top">
              <button onClick={() => onDelete(a.id)} className="opacity-0 group-hover:opacity-100 hover:text-destructive">
                <Trash2 className="h-3 w-3" />
              </button>
            </Hint>
          </div>
        );
      })}
    </div>
  );
}
