import { useEffect, useState } from "react";
import { Link } from "@tanstack/react-router";
import { FileText, Clock, Eye } from "lucide-react";
import { useSpaceStore } from "@/lib/spaces-store";
import { formatSize, fetchLibrary, type RecentPdf } from "@/lib/pdf-store";

function timeAgo(ts: number) {
  const s = Math.floor((Date.now() - ts) / 1000);
  if (s < 60) return "just now";
  if (s < 3600) return `${Math.floor(s / 60)}m ago`;
  if (s < 86400) return `${Math.floor(s / 3600)}h ago`;
  return `${Math.floor(s / 86400)}d ago`;
}

export function RecentFiles() {
  const { currentSpaceId } = useSpaceStore();
  const [items, setItems] = useState<RecentPdf[]>([]);

  useEffect(() => {
    fetchLibrary().then(libs => setItems(libs.slice(0, 3)));
  }, []);

  if (!items.length) return null;

  return (
    <div className="mt-12 w-full max-w-2xl animate-fade-in">
      <div className="mb-3 flex items-center gap-2 px-1 text-xs font-medium uppercase tracking-wider text-muted-foreground">
        <Clock className="h-3.5 w-3.5" />
        Recent
      </div>
      <div className="grid gap-3 sm:grid-cols-3">
        {items.map((r) => (
          <Link
            key={r.id}
            to="/$spaceId/editor/$id"
            params={{ spaceId: currentSpaceId || "default", id: r.id } as any}
            className="group relative overflow-hidden rounded-2xl glass p-4 transition-all hover:-translate-y-1"
            style={{ boxShadow: "var(--shadow-soft)" }}
          >
            <div className="flex items-start gap-3">
              <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-gradient-to-br from-primary/20 to-primary-glow/20 text-primary">
                <FileText className="h-4 w-4" />
              </div>
              <div className="min-w-0">
                <p className="truncate text-sm font-medium">{r.name}</p>
                <p className="mt-0.5 text-[11px] text-muted-foreground">
                  {formatSize(r.size)} · {timeAgo(r.openedAt)}
                </p>
              </div>
            </div>

            {/* Quick preview thumbnail */}
            <div className="pointer-events-none absolute -top-2 left-1/2 z-10 w-40 -translate-x-1/2 -translate-y-full rounded-xl border border-border bg-card p-2 opacity-0 shadow-xl transition-all duration-200 group-hover:-translate-y-[105%] group-hover:opacity-100">
              <div className="flex aspect-[3/4] flex-col items-stretch gap-1 rounded-md bg-gradient-to-b from-muted to-background p-2">
                <div className="h-1.5 w-3/4 rounded-full bg-foreground/15" />
                <div className="h-1 w-full rounded-full bg-foreground/10" />
                <div className="h-1 w-5/6 rounded-full bg-foreground/10" />
                <div className="mt-1 h-1 w-full rounded-full bg-foreground/10" />
                <div className="h-1 w-4/6 rounded-full bg-foreground/10" />
                <div className="mt-auto flex items-center gap-1 text-[9px] text-muted-foreground">
                  <Eye className="h-2.5 w-2.5" /> Quick preview
                </div>
              </div>
            </div>
          </Link>
        ))}
      </div>
    </div>
  );
}
