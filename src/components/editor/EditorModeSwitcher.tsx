import { LayoutPanelLeft, Rows3, NotebookPen, LayoutGrid } from "lucide-react";
import type { EditorMode } from "@/lib/editor-mode-store";
import { Hint } from "@/components/ui/hint";

const MODES: { key: EditorMode; label: string; icon: React.ElementType; hint: string }[] = [
  { key: "default", label: "Default", icon: LayoutPanelLeft, hint: "Editor — balanced view" },
  { key: "thumbnail", label: "Thumbnails", icon: Rows3, hint: "Navigator — page list" },
  { key: "notes", label: "Notes", icon: NotebookPen, hint: "Notebook — continuous scroll" },
  { key: "gallery", label: "Gallery", icon: LayoutGrid, hint: "Browser — page grid" },
];

export function EditorModeSwitcher({
  mode, onChange, compact = false,
}: { mode: EditorMode; onChange: (m: EditorMode) => void; compact?: boolean }) {
  return (
    <div
      role="tablist"
      aria-label="Editor mode"
      className="inline-flex h-8 items-center gap-0.5 rounded-lg border border-border bg-card/70 p-0.5 shadow-sm backdrop-blur"
    >
      {MODES.map((m) => {
        const Icon = m.icon;
        const active = mode === m.key;
        const showLabel = !compact;
        return (
          <Hint key={m.key} label={m.hint} side="bottom">
            <button
              role="tab"
              aria-selected={active}
              onClick={() => onChange(m.key)}
              className={`inline-flex h-7 shrink-0 items-center justify-center gap-1.5 rounded-md ${showLabel ? "px-2.5" : "w-7 px-0"} text-[11px] font-medium transition-all ${
                active
                  ? "bg-primary text-primary-foreground shadow-sm"
                  : "text-muted-foreground hover:bg-muted hover:text-foreground"
              }`}
            >
              <Icon className="h-3.5 w-3.5" />
              {showLabel && <span>{m.label}</span>}
            </button>
          </Hint>
        );
      })}
    </div>
  );
}
