import { Clock, RotateCcw } from "lucide-react";
import type { Version } from "@/lib/annotation-store";

export function VersionHistory({ versions, onRestore, onSnapshot }: {
  versions: Version[];
  onRestore: (v: Version) => void;
  onSnapshot: () => void;
}) {
  return (
    <div className="space-y-2">
      <button
        onClick={onSnapshot}
        className="flex w-full items-center justify-center gap-1.5 rounded-md border border-border bg-background px-2 py-1.5 text-xs hover:bg-muted"
      >
        <Clock className="h-3.5 w-3.5" /> Save version
      </button>
      {versions.length === 0 ? (
        <p className="px-1 text-xs text-muted-foreground">No versions yet.</p>
      ) : (
        <div className="space-y-1">
          {versions.slice().reverse().map((v) => (
            <div key={v.id} className="group flex items-center justify-between rounded-md px-2 py-1.5 text-xs hover:bg-muted">
              <div className="min-w-0">
                <p className="truncate font-medium">{v.label}</p>
                <p className="text-[10px] text-muted-foreground">{new Date(v.createdAt).toLocaleString()}</p>
              </div>
              <button
                onClick={() => onRestore(v)}
                className="opacity-0 group-hover:opacity-100 rounded-md bg-primary/10 px-2 py-1 text-[10px] font-medium text-primary hover:bg-primary/20"
              >
                <RotateCcw className="inline h-3 w-3 mr-0.5" /> Restore
              </button>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
