import { useEffect, useMemo, useState } from "react";
import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { Bookmark, Search, FileText, ExternalLink } from "lucide-react";
import { getAllBookmarks } from "@/lib/dashboard-stores";
import { fetchLibrary, type LibraryItem } from "@/lib/pdf-store";
import { Input } from "@/components/ui/input";

export const Route = createFileRoute("/$spaceId/bookmarks")({
  head: () => ({
    meta: [
      { title: "Bookmarks — Inkwell" },
      { name: "description", content: "All bookmarked pages and documents." },
    ],
  }),
  component: BookmarksPage,
});

function BookmarksPage() {
  const { spaceId } = Route.useParams();
  const [q, setQ] = useState("");
  const [pageBookmarks, setPageBookmarks] = useState<any[]>([]);
  const [docBookmarks, setDocBookmarks] = useState<LibraryItem[]>([]);
  const navigate = useNavigate();

  useEffect(() => { 
    getAllBookmarks().then(setPageBookmarks); 
    fetchLibrary().then(items => setDocBookmarks(items.filter(i => i.isBookmarked)));
  }, []);

  const filteredDocs = useMemo(() => {
    const ql = q.trim().toLowerCase();
    return docBookmarks.filter(d => !ql || d.name.toLowerCase().includes(ql));
  }, [docBookmarks, q]);

  const filteredPages = useMemo(() => {
    const ql = q.trim().toLowerCase();
    return pageBookmarks.filter((b) => !ql || (b.label || "").toLowerCase().includes(ql) || b.pdfName.toLowerCase().includes(ql));
  }, [pageBookmarks, q]);

  const total = filteredDocs.length + filteredPages.length;

  return (
    <main className="mx-auto w-full max-w-[1400px] flex-1 px-4 py-6 sm:px-6 lg:px-8">
      <header className="mb-8 flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight text-zinc-900">Bookmarks</h1>
          <p className="mt-1 text-sm font-medium text-zinc-400">
            {total} item{total === 1 ? "" : "s"} saved across your workspace.
          </p>
        </div>
        <div className="relative">
          <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-zinc-400" />
          <Input 
            value={q} 
            onChange={(e) => setQ(e.target.value)} 
            placeholder="Search bookmarks…" 
            className="h-10 rounded-xl border-zinc-200 bg-white pl-10 text-sm shadow-none w-72 transition-all focus:border-zinc-300 focus:ring-0" 
          />
        </div>
      </header>

      {total === 0 ? (
        <Empty />
      ) : (
        <div className="space-y-12">
          {filteredDocs.length > 0 && (
            <section>
              <h2 className="mb-6 text-[11px] font-bold text-zinc-400 uppercase tracking-[0.2em]">Saved Documents</h2>
              <div className="grid grid-cols-1 gap-10 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
                {filteredDocs.map(doc => (
                  <DocCard key={doc.id} doc={doc} spaceId={spaceId!} onOpen={() => navigate({ to: "/$spaceId/editor/$id", params: { spaceId, id: doc.id } as any })} />
                ))}
              </div>
            </section>
          )}

          {filteredPages.length > 0 && (
            <section>
              <h2 className="mb-6 text-[11px] font-bold text-zinc-400 uppercase tracking-[0.2em]">Bookmarked Pages</h2>
              <ul className="divide-y divide-zinc-100 overflow-hidden rounded-[24px] border border-zinc-200 bg-white shadow-sm">
                {filteredPages.map((b) => (
                  <li key={b.id}>
                    <Link
                      to="/$spaceId/editor/$id"
                      params={{ spaceId, id: b.pdfId } as any}
                      search={{ page: b.page } as any}
                      className="flex items-center gap-4 px-6 py-5 transition hover:bg-zinc-50"
                    >
                      <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-yellow-50 text-yellow-500 shadow-sm ring-1 ring-yellow-100/50">
                        <Bookmark className="h-5 w-5 fill-current" />
                      </div>
                      <div className="min-w-0 flex-1">
                        <p className="truncate text-[15px] font-bold text-zinc-900">{b.label || `Page ${b.page}`}</p>
                        <div className="mt-1 flex items-center gap-2 truncate text-[12px] font-medium text-zinc-400">
                          <span className="flex items-center gap-1.5"><FileText className="h-3.5 w-3.5" /> {b.pdfName}</span>
                          <span className="h-1 w-1 rounded-full bg-zinc-200" />
                          <span>Page {b.page}</span>
                        </div>
                      </div>
                      <span className="text-[12px] font-medium text-zinc-400">{new Date(b.createdAt).toLocaleDateString()}</span>
                    </Link>
                  </li>
                ))}
              </ul>
            </section>
          )}
        </div>
      )}
    </main>
  );
}

import { PdfThumbnail } from "@/components/PdfThumbnail";

function DocCard({ doc, spaceId, onOpen }: { doc: LibraryItem; spaceId: string; onOpen: () => void }) {
  return (
    <article className="group relative flex flex-col transition-all duration-200">
      <div className="relative aspect-[16/10] overflow-hidden rounded-[22px] bg-zinc-50 ring-1 ring-zinc-200/50 transition-all duration-300 group-hover:ring-zinc-300/80 group-hover:shadow-lg">
        <button onClick={onOpen} className="h-full w-full">
          <PdfThumbnail item={doc} />
        </button>
        <div className="absolute right-3 top-3 flex h-8 w-8 items-center justify-center rounded-lg bg-yellow-400 text-white shadow-md">
          <Bookmark className="h-4 w-4 fill-current" />
        </div>
      </div>
      <div className="mt-4 px-1">
        <button onClick={onOpen} className="block w-full text-left truncate text-[14px] font-bold text-zinc-900 hover:text-zinc-600 transition-colors">
          {doc.name.replace(/\.pdf$/i, "")}
        </button>
        <p className="mt-1 text-[11px] font-medium text-zinc-400 uppercase tracking-wider">
          Document
        </p>
      </div>
    </article>
  );
}

function Empty() {
  return (
    <div className="flex min-h-[400px] flex-col items-center justify-center rounded-[32px] border-2 border-dashed border-zinc-100 bg-zinc-50/50 p-12 text-center">
      <div className="mb-6 flex h-16 w-16 items-center justify-center rounded-[20px] bg-white text-zinc-200 shadow-sm ring-1 ring-zinc-100">
        <Bookmark className="h-8 w-8" />
      </div>
      <h3 className="text-xl font-bold text-zinc-900">No bookmarks yet</h3>
      <p className="mt-2 max-w-[280px] text-sm font-medium text-zinc-500">
        Bookmark documents in your library or specific pages in the editor to see them here.
      </p>
    </div>
  );
}
