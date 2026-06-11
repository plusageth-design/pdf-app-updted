import { Check, Loader2, Save } from "lucide-react";
import { cn } from "@/lib/utils";

export type SaveState = "idle" | "saving" | "saved" | "unsaved";

export function SaveButton({
  state,
  onClick,
}: {
  state: SaveState;
  onClick: () => void;
}) {
  const label =
    state === "saving" ? "Saving…" : state === "saved" ? "Saved" : state === "unsaved" ? "Save changes" : "Save";

  return (
    <button
      onClick={onClick}
      title="Save (Ctrl/Cmd + S)"
      className={cn(
        "flex h-9 items-center gap-1.5 rounded-lg px-3 text-xs font-medium transition active:scale-[0.97]",
        "bg-primary text-primary-foreground shadow-sm hover:bg-primary/90 hover:shadow-md",
        state === "saving" && "opacity-90",
      )}
    >
      {state === "saving" ? (
        <Loader2 className="h-3.5 w-3.5 animate-spin" />
      ) : state === "saved" ? (
        <Check className="h-3.5 w-3.5" />
      ) : (
        <Save className="h-3.5 w-3.5" />
      )}
      <span>{label}</span>
    </button>
  );
}
