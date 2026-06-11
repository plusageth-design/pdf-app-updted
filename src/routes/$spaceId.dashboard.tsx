import { useMemo, useState, useEffect } from "react";
import { createFileRoute, Link } from "@tanstack/react-router";
import { Library, StickyNote, Bookmark, History as HistoryIcon, Sparkles, FileText, ArrowRight, Upload } from "lucide-react";
import { fetchLibrary, type RecentPdf } from "@/lib/pdf-store";
import { getAllNotes, getAllBookmarks, getHistory, type NoteRow, type BookmarkRow } from "@/lib/dashboard-stores";
import { useSpaceStore } from "@/lib/spaces-store";
import { Hint } from "@/components/ui/hint";

import { UploadModal } from "@/components/modals/UploadModal";

export const Route = createFileRoute("/$spaceId/dashboard")({
  head: () => ({
    meta: [
      { title: "Dashboard — Inkwell" },
      { name: "description", content: "Your library, notes, bookmarks and recent activity at a glance." },
    ],
  }),
  component: Dashboard,
});

function Dashboard() {
  const [recents, setRecents] = useState<RecentPdf[]>([]);
  const [notes, setNotes] = useState<NoteRow[]>([]);
  const [bookmarks, setBookmarks] = useState<BookmarkRow[]>([]);
  const { currentSpaceId } = useSpaceStore();
  const { spaceId } = Route.useParams();

  useEffect(() => {
    fetchLibrary().then(setRecents);
    getAllNotes().then(setNotes);
    getAllBookmarks().then(setBookmarks);
  }, [currentSpaceId]);
  
  const history = useMemo(() => (typeof window === "undefined" ? [] : getHistory()), []);

  return (
    <main className="mx-auto w-full max-w-6xl flex-1 px-4 py-6 sm:px-6 sm:py-8 lg:px-8">
      <header className="mb-8 flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight">Dashboard</h1>
          <p className="mt-1 text-sm text-muted-foreground">Your workspace at a glance.</p>
        </div>
        <Hint label="Upload a new PDF to your library" side="bottom">
          <UploadModal spaceId={spaceId}>
            <button className="inline-flex items-center gap-1.5 rounded-md bg-zinc-900 px-3 py-1.5 text-xs font-medium text-white hover:bg-black transition-all active:scale-95">
              <Upload className="h-3.5 w-3.5" /> Upload PDF
            </button>
          </UploadModal>
        </Hint>
      </header>

      <section className="grid grid-cols-2 gap-3 md:grid-cols-4">
        <Stat to="/$spaceId/library" params={{ spaceId: currentSpaceId || "default" }} icon={Library} label="Library" value={recents.length} />
        <Stat to="/$spaceId/notes" params={{ spaceId: currentSpaceId || "default" }} icon={StickyNote} label="Notes" value={notes.length} />
        <Stat to="/$spaceId/bookmarks" params={{ spaceId: currentSpaceId || "default" }} icon={Bookmark} label="Bookmarks" value={bookmarks.length} />
        <Stat to="/$spaceId/history" params={{ spaceId: currentSpaceId || "default" }} icon={HistoryIcon} label="Recently opened" value={history.length} />
      </section>

      <section className="mt-8 grid gap-4 lg:grid-cols-3">
        <Card title="Recent PDFs" linkTo="/$spaceId/library" params={{ spaceId: currentSpaceId || "default" }} linkLabel="All">
          {recents.length === 0 ? (
            <Empty>No PDFs yet — upload one to get started.</Empty>
          ) : (
            <ul className="divide-y divide-border">
              {recents.slice(0, 6).map((r) => (
                <li key={r.id}>
                  <Link 
                    to="/$spaceId/editor/$id" 
                    params={{ spaceId: currentSpaceId || "default", id: r.id } as any} 
                    className="flex items-center gap-2 px-1 py-2 text-xs hover:bg-muted/50 rounded-md"
                  >
                    <FileText className="h-3.5 w-3.5 text-primary" />
                    <span className="truncate flex-1">{r.name}</span>
                    <ArrowRight className="h-3 w-3 text-muted-foreground" />
                  </Link>
                </li>
              ))}
            </ul>
          )}
        </Card>

        <Card title="Latest notes" linkTo="/$spaceId/notes" params={{ spaceId: currentSpaceId || "default" }} linkLabel="All">
          {notes.length === 0 ? (
            <Empty>Notes you write inside PDFs appear here.</Empty>
          ) : (
            <ul className="space-y-2">
              {notes.slice(0, 5).map((n) => (
                <li key={n.id} className="rounded-md border border-border bg-background/40 p-2 text-xs">
                  <p className="line-clamp-2">{n.text || "(empty note)"}</p>
                  <p className="mt-1 text-[10px] text-muted-foreground truncate">{n.pdfName} · p.{n.page}</p>
                </li>
              ))}
            </ul>
          )}
        </Card>

        <Card title="Ask AI" linkTo="/$spaceId/ai-chat" params={{ spaceId: currentSpaceId || "default" }} linkLabel="Open">
          <div className="flex h-full flex-col items-start gap-3">
            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-gradient-to-br from-primary to-primary-glow text-primary-foreground">
              <Sparkles className="h-4 w-4" />
            </div>
            <p className="text-xs text-muted-foreground">Summarize a PDF, generate notes, or just ask anything. Bring your own OpenAI / Gemini key in Settings → AI.</p>
            <Link 
              to="/$spaceId/ai-chat" 
              params={{ spaceId: currentSpaceId || "default" } as any} 
              className="mt-auto inline-flex items-center gap-1 rounded-md bg-primary/10 px-2.5 py-1.5 text-xs font-medium text-primary hover:bg-primary/15"
            >
              Start a chat <ArrowRight className="h-3 w-3" />
            </Link>
          </div>
        </Card>
      </section>
    </main>
  );
}

function Stat({ to, params, icon: Icon, label, value }: { to: string; params: any; icon: React.ElementType; label: string; value: number }) {
  return (
    <Link 
      to={to as any} 
      params={params} 
      className="group flex items-center gap-3 rounded-xl border border-border bg-card p-3 transition hover:border-primary/40 hover:bg-muted/30"
    >
      <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-primary/10 text-primary">
        <Icon className="h-4 w-4" />
      </div>
      <div className="min-w-0">
        <p className="text-lg font-semibold leading-none">{value}</p>
        <p className="mt-1 text-[11px] text-muted-foreground">{label}</p>
      </div>
    </Link>
  );
}

function Card({ title, children, linkTo, params, linkLabel }: { title: string; children: React.ReactNode; linkTo: string; params: any; linkLabel: string }) {
  return (
    <div className="flex h-full flex-col rounded-2xl border border-border bg-card p-4">
      <header className="mb-3 flex items-center justify-between">
        <h2 className="text-sm font-semibold">{title}</h2>
        <Link to={linkTo as any} params={params} className="text-[11px] text-primary hover:underline">{linkLabel}</Link>
      </header>
      <div className="flex-1">{children}</div>
    </div>
  );
}

function Empty({ children }: { children: React.ReactNode }) {
  return <p className="rounded-md border border-dashed border-border bg-muted/20 p-3 text-center text-xs text-muted-foreground">{children}</p>;
}


