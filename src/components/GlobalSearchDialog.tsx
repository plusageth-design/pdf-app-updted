import { useEffect, useMemo, useRef, useState } from "react";
import { Link, useNavigate } from "@tanstack/react-router";
import { Search, FileText, BookmarkIcon, NotebookPen, Sparkles, Clock, Compass, X } from "lucide-react";
import { Dialog, DialogContent, DialogTitle } from "@/components/ui/dialog";
import { searchAll, getRecentQueries, pushRecentQuery, type SearchHit, type SearchResults } from "@/lib/search-engine";
import { useSpaceStore } from "@/lib/spaces-store";
import { cn } from "@/lib/utils";

export function GlobalSearchDialog({ open, onOpenChange }: { open: boolean; onOpenChange: (v: boolean) => void }) {
  const [q, setQ] = useState("");
  const [debounced, setDebounced] = useState("");
  const [searching, setSearching] = useState(false);
  const inputRef = useRef<HTMLInputElement>(null);
  const { currentSpaceId } = useSpaceStore();
  const navigate = useNavigate();

  useEffect(() => {
    if (q !== debounced) setSearching(true);
    const t = setTimeout(() => { setDebounced(q); setSearching(false); }, 140);
    return () => clearTimeout(t);
  }, [q, debounced]);

  useEffect(() => {
    if (!open) { setQ(""); return; }
    // Autofocus shortly after open animation kicks in
    const t = setTimeout(() => inputRef.current?.focus(), 60);
    return () => clearTimeout(t);
  }, [open]);

  const [results, setResults] = useState<SearchResults>({ pages: [], pdfs: [], notes: [], bookmarks: [], annotations: [], history: [], total: 0 });

  useEffect(() => {
    let active = true;
    searchAll(debounced).then(res => {
      if (active) setResults(res);
    });
    return () => { active = false; };
  }, [debounced]);
  const recent = useMemo(() => (open ? getRecentQueries() : []), [open]);

  const goTo = (h: SearchHit) => {
    pushRecentQuery(debounced);
    onOpenChange(false);
    const spaceId = currentSpaceId || "default";

    if (h.kind === "pdf") {
      navigate({ 
        to: "/$spaceId/editor/$id", 
        params: { spaceId, id: h.id } as any 
      });
    } else if (h.kind === "page") {
      navigate({ 
        to: h.route as any, 
        params: { spaceId } as any 
      });
    } else if (h.kind === "history") {
      navigate({
        to: "/$spaceId/editor/$id",
        params: { spaceId, id: h.pdfId } as any,
        search: h.page ? { page: h.page } : undefined,
      });
    } else {
      navigate({
        to: "/$spaceId/editor/$id",
        params: { spaceId, id: (h as any).pdfId } as any,
        search: { page: (h as any).page, q: debounced } as any,
      });
    }
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent
        hideClose
        className="max-w-2xl gap-0 overflow-hidden rounded-xl border-border bg-popover p-0 shadow-2xl"
      >
        <DialogTitle className="sr-only">Global search</DialogTitle>

        {/* Header row: icon · input · close */}
        <div className="flex h-12 items-center gap-3 border-b border-border px-4">
          <Search className="h-4 w-4 shrink-0 text-muted-foreground" />
          <input
            ref={inputRef}
            value={q}
            onChange={(e) => setQ(e.target.value)}
            placeholder="Search PDFs, notes, bookmarks…"
            className="h-10 flex-1 bg-transparent text-sm text-foreground outline-none placeholder:text-muted-foreground"
          />
          <button
            onClick={() => onOpenChange(false)}
            aria-label="Close search"
            className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-md text-muted-foreground transition hover:bg-muted hover:text-foreground focus:outline-none focus:ring-2 focus:ring-ring"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="max-h-[60vh] overflow-y-auto">
          {searching && debounced && <SuggestionSkeleton />}

          {!debounced && !searching && (
            <div className="p-4">
              <p className="mb-2 text-[11px] font-medium uppercase tracking-wider text-muted-foreground">Suggestions</p>
              {recent.length === 0 ? (
                <p className="text-sm text-muted-foreground">Try searching for a PDF name, a note, or a bookmark.</p>
              ) : (
                <div className="flex flex-wrap gap-1.5">
                  {recent.map((r) => (
                    <button
                      key={r}
                      onClick={() => setQ(r)}
                      className="rounded-full border border-border bg-background px-2.5 py-1 text-xs text-muted-foreground transition hover:border-primary/40 hover:bg-muted hover:text-foreground"
                    >
                      {r}
                    </button>
                  ))}
                </div>
              )}
              <div className="mt-4 flex items-center gap-2 rounded-lg border border-dashed border-border bg-muted/30 p-3 text-xs text-muted-foreground">
                <Sparkles className="h-3.5 w-3.5 text-primary" />
                AI search coming soon — find concepts across all your PDFs.
              </div>
            </div>
          )}

          {!searching && debounced && results.total === 0 && (
            <p className="p-6 text-center text-sm text-muted-foreground">No results for "{debounced}"</p>
          )}

          {!searching && results.pages.length > 0 && <Group title="Navigate">
            {results.pages.map((h) => (
              <Row key={h.id} onClick={() => goTo(h)} icon={Compass} title={(h as any).name} sub={(h as any).description} q={debounced} />
            ))}
          </Group>}
          {!searching && results.pdfs.length > 0 && <Group title="PDFs">
            {results.pdfs.map((h) => (
              <Row key={h.id} onClick={() => goTo(h)} icon={FileText} title={(h as any).name} sub={(h as any).meta} q={debounced} />
            ))}
          </Group>}
          {!searching && results.notes.length > 0 && <Group title="Notes">
            {results.notes.map((h) => (
              <Row key={h.id} onClick={() => goTo(h)} icon={NotebookPen} title={(h as any).text} sub={`${(h as any).pdfName} · p.${(h as any).page}`} q={debounced} />
            ))}
          </Group>}
          {!searching && results.bookmarks.length > 0 && <Group title="Bookmarks">
            {results.bookmarks.map((h) => (
              <Row key={h.id} onClick={() => goTo(h)} icon={BookmarkIcon} title={(h as any).label} sub={`${(h as any).pdfName} · p.${(h as any).page}`} q={debounced} />
            ))}
          </Group>}
          {!searching && results.annotations.length > 0 && <Group title="Annotations">
            {results.annotations.map((h) => (
              <Row key={h.id} onClick={() => goTo(h)} icon={Sparkles} title={(h as any).text} sub={`${(h as any).pdfName} · p.${(h as any).page}`} q={debounced} />
            ))}
          </Group>}
          {!searching && results.history.length > 0 && <Group title="History">
            {results.history.map((h) => (
              <Row key={h.id} onClick={() => goTo(h)} icon={Clock} title={(h as any).pdfName} sub={(h as any).meta} q={debounced} />
            ))}
          </Group>}
        </div>

        <div className="flex items-center justify-between border-t border-border bg-muted/30 px-4 py-2 text-[11px] text-muted-foreground">
          <span>↵ to open · Press <kbd className="rounded border border-border bg-background px-1 py-0.5 text-[10px] font-medium">ESC</kbd> to close</span>
          <Link 
            to="/$spaceId/library" 
            params={{ spaceId: currentSpaceId || "default" } as any} 
            onClick={() => onOpenChange(false)} 
            className="transition hover:text-foreground"
          >
            Browse library →
          </Link>
        </div>
      </DialogContent>
    </Dialog>
  );
}

function SuggestionSkeleton() {
  return (
    <div className="space-y-1 p-2">
      {Array.from({ length: 4 }).map((_, i) => (
        <div key={i} className="flex items-center gap-3 px-2 py-2">
          <div className="h-4 w-4 shrink-0 animate-pulse rounded bg-muted" />
          <div className="min-w-0 flex-1 space-y-1.5">
            <div className="h-3 w-1/2 animate-pulse rounded bg-muted" />
            <div className="h-2.5 w-1/3 animate-pulse rounded bg-muted/70" />
          </div>
        </div>
      ))}
    </div>
  );
}

function Group({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <div className="border-t border-border first:border-t-0">
      <p className="px-4 pt-2 text-[10px] font-medium uppercase tracking-wider text-muted-foreground">{title}</p>
      <div className="py-1">{children}</div>
    </div>
  );
}

function Row({ icon: Icon, title, sub, onClick, q }: { icon: React.ElementType; title: string; sub?: string; onClick: () => void; q: string }) {
  return (
    <button
      onClick={onClick}
      className="flex w-full items-center gap-3 px-4 py-2.5 text-left transition hover:bg-muted active:scale-[0.99]"
    >
      <Icon className="h-4 w-4 shrink-0 text-muted-foreground" />
      <div className="min-w-0 flex-1">
        <p className="truncate text-sm" dangerouslySetInnerHTML={{ __html: highlight(title || "", q) }} />
        {sub && <p className="truncate text-xs text-muted-foreground">{sub}</p>}
      </div>
    </button>
  );
}

function highlight(text: string, q: string) {
  if (!q) return escapeHtml(text);
  const re = new RegExp(`(${escapeReg(q)})`, "ig");
  return escapeHtml(text).replace(re, '<mark class="bg-primary/20 text-foreground rounded px-0.5">$1</mark>');
}
function escapeHtml(s: string) { return s.replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]!)); }
function escapeReg(s: string) { return s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&"); }

