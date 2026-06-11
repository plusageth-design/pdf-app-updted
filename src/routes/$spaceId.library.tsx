import { useMemo, useState, useEffect } from "react";
import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { 
  FileText, Search, MoreHorizontal, Trash2, Pencil,
  ExternalLink, Upload, LayoutGrid, List,
  Bookmark, Link as LinkIcon, ChevronDown
} from "lucide-react";
import { fetchLibrary, removeLibraryItem, renameLibraryItem, subscribeLibrary, formatSize, toggleBookmark, type LibraryItem } from "@/lib/pdf-store";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import {
  DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { toast } from "sonner";
import { Hint } from "@/components/ui/hint";
import { supabase } from "@/integrations/client";
import { cn } from "@/lib/utils";

export const Route = createFileRoute("/$spaceId/library")({
  head: () => ({
    meta: [
      { title: "Library — Inkwell" },
      { name: "description", content: "Browse and manage your annotated PDFs." },
    ],
  }),
  component: LibraryPage,
});

function useLibrary() {
  const [items, setItems] = useState<LibraryItem[]>([]);
  useEffect(() => {
    fetchLibrary().then(setItems);
    const unsub = subscribeLibrary(() => {
      fetchLibrary().then(setItems);
    });
    return () => { unsub(); };
  }, []);
  return items;
}

type Sort = "recent" | "name" | "added";

import { UploadModal } from "@/components/modals/UploadModal";

function LibraryPage() {
  const { spaceId } = Route.useParams();
  const items = useLibrary();
  const [q, setQ] = useState("");
  const [sort, setSort] = useState<Sort>("recent");
  const [view, setView] = useState<"grid" | "list">("grid");
  const navigate = useNavigate();
  const [user, setUser] = useState<{ email?: string; initials?: string } | null>(null);

  useEffect(() => {
    supabase.auth.getUser().then(({ data: { user } }) => {
      if (user) {
        setUser({
          email: user.email,
          initials: user.email?.slice(0, 2).toUpperCase(),
        });
      }
    });
  }, []);

  const filtered = useMemo(() => {
    const ql = q.trim().toLowerCase();
    let arr = items.filter((i) => !ql || i.name.toLowerCase().includes(ql));
    arr = arr.slice().sort((a, b) => {
      if (sort === "name") return a.name.localeCompare(b.name);
      if (sort === "added") return (b.addedAt || 0) - (a.addedAt || 0);
      return (b.openedAt || 0) - (a.openedAt || 0);
    });
    return arr;
  }, [items, q, sort]);

  return (
    <main className="mx-auto w-full max-w-[1400px] flex-1 px-4 py-6 sm:px-6 lg:px-8">
      <header className="mb-8 space-y-5">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight text-zinc-900">Library</h1>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <div className="relative flex-1 min-w-[240px] max-w-sm">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-zinc-400" />
            <Input 
              value={q} 
              onChange={(e) => setQ(e.target.value)} 
              placeholder="Search library..." 
              className="h-10 rounded-xl border-zinc-200 bg-white pl-9 text-sm shadow-none transition-all focus:border-zinc-300 focus:ring-0 placeholder:text-zinc-400" 
            />
          </div>

          <div className="flex items-center gap-2">
            <FilterDropdown 
              label={sort === "recent" ? "Last edited" : sort === "added" ? "Recently added" : "Name"} 
              onSelect={(s: any) => setSort(s)}
            />
            <FilterDropdown label="Visibility" disabled />
            <FilterDropdown label="Status" disabled />
          </div>

          <div className="ml-auto flex items-center gap-3">
            <div className="flex items-center rounded-2xl border border-zinc-200 bg-white p-1.5 shadow-sm">
              <ViewBtn active={view === "grid"} onClick={() => setView("grid")} icon={LayoutGrid} />
              <ViewBtn active={view === "list"} onClick={() => setView("list")} icon={List} />
            </div>
            
            <UploadModal spaceId={spaceId}>
              <Button className="h-10 rounded-2xl bg-zinc-900 px-6 text-xs font-semibold text-white transition-all hover:bg-black active:scale-95 shadow-none">
                <Upload className="mr-2 h-3.5 w-3.5" /> Upload
              </Button>
            </UploadModal>
          </div>
        </div>

        {items.length > 0 && (
          <p className="text-[10px] font-bold text-zinc-400 uppercase tracking-widest">
            Recent activity
          </p>
        )}
      </header>

      {filtered.length === 0 ? (
        <EmptyState hasItems={items.length > 0} spaceId={spaceId} />
      ) : (
        <div className="grid grid-cols-1 gap-10 sm:grid-cols-2 lg:grid-cols-2 xl:grid-cols-3">
          {filtered.map((item) => (
            <Card 
              key={item.id} 
              item={item} 
              user={user}
              onOpen={() => navigate({ 
                to: "/$spaceId/editor/$id", 
                params: { spaceId: spaceId || "default", id: item.id } as any 
              })} 
            />
          ))}
        </div>
      )}
    </main>
  );
}

function FilterDropdown({ label, onSelect, disabled }: { label: string; onSelect?: (v: string) => void; disabled?: boolean }) {
  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild disabled={disabled}>
        <Button variant="outline" className="h-10 gap-1.5 rounded-xl border-zinc-200 bg-white px-3 text-xs font-semibold text-zinc-600 hover:bg-zinc-50 hover:text-zinc-900 transition-all shadow-none">
          {label} <ChevronDown className="h-3 w-3 text-zinc-400" />
        </Button>
      </DropdownMenuTrigger>
      {!disabled && (
        <DropdownMenuContent align="start" className="min-w-[140px] rounded-xl border-zinc-100 p-1 shadow-lg">
          <DropdownMenuItem onClick={() => onSelect?.("recent")} className="rounded-lg py-1.5 text-xs font-medium">Last edited</DropdownMenuItem>
          <DropdownMenuItem onClick={() => onSelect?.("added")} className="rounded-lg py-1.5 text-xs font-medium">Recently added</DropdownMenuItem>
          <DropdownMenuItem onClick={() => onSelect?.("name")} className="rounded-lg py-1.5 text-xs font-medium">Name (A–Z)</DropdownMenuItem>
        </DropdownMenuContent>
      )}
    </DropdownMenu>
  );
}

function ViewBtn({ active, onClick, icon: Icon }: { active: boolean; onClick: () => void; icon: any }) {
  return (
    <button
      onClick={onClick}
      className={cn(
        "flex h-8 w-8 items-center justify-center rounded-xl transition-all duration-200",
        active ? "bg-zinc-900 text-white shadow-md shadow-zinc-200" : "text-zinc-400 hover:text-zinc-900 hover:bg-zinc-50"
      )}
    >
      <Icon className="h-4 w-4" />
    </button>
  );
}

import { PdfThumbnail } from "@/components/PdfThumbnail";

function Card({ item, onOpen, user }: { item: LibraryItem; onOpen: () => void; user: any }) {
  const [renaming, setRenaming] = useState(false);
  const [draft, setDraft] = useState(item.name);

  const onRename = () => {
    if (draft.trim() && draft !== item.name) {
      renameLibraryItem(item.id, draft.trim());
      toast.success("Renamed");
    }
    setRenaming(false);
  };

  const displayName = item.name.replace(/\.pdf$/i, "");

  return (
    <article className="group relative flex flex-col transition-all duration-300">
      <div className="relative aspect-[1/1.35] overflow-hidden rounded-[28px] bg-white ring-1 ring-zinc-200/60 transition-all duration-500 group-hover:ring-zinc-300 group-hover:shadow-[0_20px_60px_-15px_rgba(0,0,0,0.1)]">
        <button onClick={onOpen} className="h-full w-full outline-none">
          <PdfThumbnail item={item} />
          {/* Subtle overlay for depth on hover */}
          <div className="absolute inset-0 bg-zinc-950/5 opacity-0 transition-opacity duration-300 group-hover:opacity-100" />
        </button>
        
        {/* Bookmark Icon - More premium positioning */}
        <button 
          onClick={async (e) => { 
            e.stopPropagation(); 
            try {
              const newState = await toggleBookmark(item.id); 
              toast.success(newState ? "Added to bookmarks" : "Removed from bookmarks", {
                icon: <Bookmark className="h-4 w-4 text-yellow-400" fill="currentColor" />,
                duration: 2000,
              });
            } catch (err) {
              toast.error("Failed to update bookmark");
            }
          }}
          className={cn(
            "absolute right-4 top-4 flex h-9 w-9 items-center justify-center rounded-full transition-all duration-300 active:scale-90 shadow-xl backdrop-blur-md ring-1 ring-black/5",
            item.isBookmarked 
              ? "bg-white text-yellow-400 opacity-100" 
              : "bg-white/80 text-zinc-300 opacity-0 group-hover:opacity-100 hover:bg-white hover:text-zinc-500"
          )}
        >
          <Bookmark 
            fill={item.isBookmarked ? "currentColor" : "none"}
            className={cn("h-4.5 w-4.5 transition-all duration-300", item.isBookmarked ? "text-yellow-400 scale-110" : "scale-100")} 
          />
        </button>

        {/* Source Badge - Integrated better */}
        <div className="absolute left-4 bottom-4 rounded-lg bg-zinc-900/90 px-2 py-1 text-[9px] font-black tracking-wider text-white backdrop-blur-md opacity-0 transition-opacity duration-300 group-hover:opacity-100">
          {item.source === "url" ? "WEB" : "FILE"}
        </div>
      </div>

      <div className="mt-5 flex items-start justify-between gap-3 px-1">
        <div className="flex flex-1 items-center gap-3 min-w-0">
          <div className="h-6 w-6 shrink-0 overflow-hidden rounded-full bg-zinc-100 flex items-center justify-center text-[8px] font-bold text-zinc-400 ring-1 ring-zinc-200">
            {user?.initials || "??"}
          </div>
          <div className="flex-1 min-w-0">
            {renaming ? (
              <input
                autoFocus value={draft} onChange={(e) => setDraft(e.target.value)} onBlur={onRename}
                onKeyDown={(e) => { if (e.key === "Enter") onRename(); if (e.key === "Escape") { setDraft(item.name); setRenaming(false); } }}
                className="w-full rounded-lg bg-zinc-50 px-2 py-1 text-sm font-semibold outline-none ring-1 ring-zinc-200"
              />
            ) : (
              <button 
                onClick={onOpen} 
                onDoubleClick={() => setRenaming(true)} 
                className="block w-full text-left"
              >
                <div className="truncate text-sm font-bold text-zinc-900 transition-colors group-hover:text-zinc-600">
                  {displayName}
                </div>
              </button>
            )}
            <p className="mt-0.5 text-[11px] font-medium text-zinc-400">
              {relTime(item.openedAt || item.addedAt || Date.now())}
            </p>
          </div>
        </div>

        <div className="flex shrink-0 items-center gap-0.5 opacity-0 group-hover:opacity-100 transition-opacity duration-200">
          <button className="flex h-6 w-6 items-center justify-center rounded-lg text-zinc-400 transition-all hover:bg-zinc-100 hover:text-zinc-900">
            <LinkIcon className="h-3 w-3" />
          </button>
          
          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <button className="flex h-6 w-6 items-center justify-center rounded-lg text-zinc-400 transition-all hover:bg-zinc-100 hover:text-zinc-900">
                <MoreHorizontal className="h-3 w-3" />
              </button>
            </DropdownMenuTrigger>
            <DropdownMenuContent align="end" className="min-w-[150px] rounded-2xl border-zinc-100 p-1.5 shadow-xl">
              <DropdownMenuItem onClick={onOpen} className="rounded-xl py-2 text-xs font-semibold"><ExternalLink className="mr-2 h-3.5 w-3.5" /> Open project</DropdownMenuItem>
              <DropdownMenuItem onClick={() => { setDraft(item.name); setRenaming(true); }} className="rounded-xl py-2 text-xs font-semibold"><Pencil className="mr-2 h-3.5 w-3.5" /> Rename</DropdownMenuItem>
              <DropdownMenuItem 
                onClick={() => { removeLibraryItem(item.id); toast.success("Project deleted"); }} 
                className="rounded-xl py-2 text-xs font-semibold text-rose-500 focus:bg-rose-50 focus:text-rose-600"
              >
                <Trash2 className="mr-2 h-3.5 w-3.5" /> Delete
              </DropdownMenuItem>
            </DropdownMenuContent>
          </DropdownMenu>
        </div>
      </div>
    </article>
  );
}

function EmptyState({ hasItems, spaceId }: { hasItems: boolean; spaceId?: string }) {
  return (
    <div className="flex min-h-[400px] flex-col items-center justify-center rounded-[32px] border-2 border-dashed border-zinc-100 bg-zinc-50/50 p-12 text-center">
      <div className="mb-6 flex h-16 w-16 items-center justify-center rounded-[20px] bg-white text-zinc-400 shadow-sm ring-1 ring-zinc-200">
        <FileText className="h-8 w-8" />
      </div>
      <h3 className="text-xl font-bold text-zinc-900">{hasItems ? "No results found" : "Start your first project"}</h3>
      <p className="mt-2 max-w-[280px] text-sm font-medium text-zinc-500">
        {hasItems ? "Try adjusting your search or filters to find what you're looking for." : "Upload a PDF or paste a link to start annotating and collaborating."}
      </p>
      {!hasItems && (
        <UploadModal spaceId={spaceId}>
          <Button className="mt-8 h-11 rounded-xl bg-zinc-900 px-8 font-bold text-white shadow-xl shadow-zinc-200 transition-all hover:bg-black active:scale-95">
            <Upload className="mr-2 h-4 w-4" /> Upload PDF
          </Button>
        </UploadModal>
      )}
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
