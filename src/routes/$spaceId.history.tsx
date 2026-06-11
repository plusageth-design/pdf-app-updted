import { createFileRoute, Link } from "@tanstack/react-router";
import { History as HistoryIcon, FileText, Trash2 } from "lucide-react";
import { useHistory, clearHistory } from "@/lib/dashboard-stores";
import { Button } from "@/components/ui/button";
import { toast } from "sonner";

export const Route = createFileRoute("/$spaceId/history")({
  head: () => ({
    meta: [
      { title: "History — Inkwell" },
      { name: "description", content: "Recently opened PDFs." },
    ],
  }),
  component: HistoryPage,
});

function HistoryPage() {
  const { spaceId } = Route.useParams();
  const items = useHistory();

  return (
    <main className="mx-auto w-full max-w-5xl flex-1 px-4 py-6 sm:px-6 sm:py-8 lg:px-8">
      <header className="mb-6 flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight">History</h1>
          <p className="mt-1 text-sm text-muted-foreground">{items.length} recent open{items.length === 1 ? "" : "s"}.</p>
        </div>
        {items.length > 0 && (
          <Button variant="outline" size="sm" className="gap-1.5"
            onClick={() => { clearHistory(); toast.success("History cleared"); }}>
            <Trash2 className="h-3.5 w-3.5" /> Clear history
          </Button>
        )}
      </header>

      {items.length === 0 ? (
        <Empty />
      ) : (
        <ul className="divide-y divide-border overflow-hidden rounded-xl border border-border bg-card">
          {items.map((h, i) => (
            <li key={`${h.id}-${h.openedAt}-${i}`}>
              <Link
                to="/$spaceId/editor/$id"
                params={{ spaceId, id: h.id } as any}
                search={(h.page ? { page: h.page } : undefined) as any}
                className="flex items-center gap-3 px-4 py-3 transition hover:bg-muted/60"
              >
                <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-muted text-muted-foreground">
                  <FileText className="h-4 w-4" />
                </div>
                <div className="min-w-0 flex-1">
                  <p className="truncate text-sm font-medium">{h.name}</p>
                  <p className="text-xs text-muted-foreground">
                    {h.page ? `Page ${h.page} · ` : ""}{relTime(h.openedAt)}
                  </p>
                </div>
                <HistoryIcon className="h-3.5 w-3.5 text-muted-foreground/60" />
              </Link>
            </li>
          ))}
        </ul>
      )}
    </main>
  );
}

function Empty() {
  return (
    <div className="rounded-2xl border border-dashed border-border bg-card/40 p-12 text-center">
      <div className="mx-auto mb-3 flex h-12 w-12 items-center justify-center rounded-2xl bg-muted text-muted-foreground">
        <HistoryIcon className="h-5 w-5" />
      </div>
      <h3 className="text-sm font-semibold">No history yet</h3>
      <p className="mt-1 text-xs text-muted-foreground">Open a PDF and it'll appear here for quick access.</p>
    </div>
  );
}

function relTime(ts: number) {
  const d = Date.now() - ts;
  const m = Math.floor(d / 60000);
  if (m < 1) return "just now";
  if (m < 60) return `${m}m ago`;
  const h = Math.floor(m / 60); if (h < 24) return `${h}h ago`;
  const dd = Math.floor(h / 24); if (dd < 7) return `${dd}d ago`;
  return new Date(ts).toLocaleDateString();
}

