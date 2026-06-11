import { useEffect, useMemo, useState } from "react";
import { createFileRoute, Link } from "@tanstack/react-router";
import { StickyNote, Search, FileText } from "lucide-react";
import { getAllNotes } from "@/lib/dashboard-stores";
import { Input } from "@/components/ui/input";

export const Route = createFileRoute("/$spaceId/notes")({
  head: () => ({
    meta: [
      { title: "Notes — Inkwell" },
      { name: "description", content: "All your sticky notes across every PDF in one place." },
    ],
  }),
  component: NotesPage,
});

function NotesPage() {
  const { spaceId } = Route.useParams();
  const [q, setQ] = useState("");
  const [notes, setNotes] = useState<import("@/lib/dashboard-stores").NoteRow[]>([]);
  useEffect(() => { getAllNotes().then(setNotes); }, []);
  const filtered = useMemo(() => {
    const ql = q.trim().toLowerCase();
    if (!ql) return notes;
    return notes.filter((n) => (n.text || "").toLowerCase().includes(ql) || n.pdfName.toLowerCase().includes(ql));
  }, [notes, q]);

  return (
    <main className="mx-auto w-full max-w-5xl flex-1 px-4 py-6 sm:px-6 sm:py-8 lg:px-8">
      <header className="mb-6 flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight">Notes</h1>
          <p className="mt-1 text-sm text-muted-foreground">
            {notes.length} note{notes.length === 1 ? "" : "s"} across all your PDFs.
          </p>
        </div>
        <div className="relative">
          <Search className="pointer-events-none absolute left-2.5 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
          <Input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search notes…" className="h-9 w-72 pl-8 text-sm" />
        </div>
      </header>

      {filtered.length === 0 ? (
        <Empty />
      ) : (
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {filtered.map((n) => (
            <Link
              key={n.id}
              to="/$spaceId/editor/$id"
              params={{ spaceId, id: n.pdfId } as any}
              search={{ page: n.page } as any}
              className="group rounded-xl border border-border bg-card p-4 shadow-soft transition hover:-translate-y-0.5 hover:shadow-lg"
            >
              <div className="mb-3 flex items-center gap-2">
                <StickyNote className="h-3.5 w-3.5 text-amber-500" />
                <span className="text-[10px] font-semibold uppercase tracking-wider text-muted-foreground">Page {n.page}</span>
              </div>
              <p className="line-clamp-5 whitespace-pre-wrap text-sm text-foreground/90">{n.text || "(empty note)"}</p>
              <div className="mt-3 flex items-center gap-1.5 text-[11px] text-muted-foreground">
                <FileText className="h-3 w-3 text-primary" />
                <span className="truncate group-hover:text-primary">{n.pdfName}</span>
              </div>
            </Link>
          ))}
        </div>
      )}
    </main>
  );
}

function Empty() {
  return (
    <div className="rounded-2xl border border-dashed border-border bg-card/40 p-12 text-center">
      <div className="mx-auto mb-3 flex h-12 w-12 items-center justify-center rounded-2xl bg-amber-500/10 text-amber-500">
        <StickyNote className="h-5 w-5" />
      </div>
      <h3 className="text-sm font-semibold">No notes yet</h3>
      <p className="mt-1 text-xs text-muted-foreground">Add sticky notes from any PDF and they'll show up here.</p>
    </div>
  );
}

