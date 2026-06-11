import { fetchLibrary, type LibraryItem } from "@/lib/pdf-store";
import { loadDoc } from "@/lib/annotation-store";
import { getHistory } from "@/lib/dashboard-stores";

export type SearchHit =
  | { kind: "pdf"; id: string; name: string; meta: string }
  | { kind: "note"; id: string; pdfId: string; pdfName: string; page: number; text: string }
  | { kind: "bookmark"; id: string; pdfId: string; pdfName: string; page: number; label: string }
  | { kind: "annotation"; id: string; pdfId: string; pdfName: string; page: number; text: string }
  | { kind: "history"; id: string; pdfId: string; pdfName: string; page?: number; meta: string }
  | { kind: "page"; id: string; name: string; route: string; description: string };

export type SearchResults = {
  pages: SearchHit[];
  pdfs: SearchHit[];
  notes: SearchHit[];
  bookmarks: SearchHit[];
  annotations: SearchHit[];
  history: SearchHit[];
  total: number;
};

const empty = (): SearchResults => ({
  pages: [], pdfs: [], notes: [], bookmarks: [], annotations: [], history: [], total: 0,
});

const APP_PAGES: { id: string; name: string; route: string; description: string; keywords: string }[] = [
  { id: "p-dashboard", name: "Dashboard", route: "/$spaceId/dashboard", description: "Overview & stats", keywords: "dashboard home overview stats" },
  { id: "p-library", name: "Library", route: "/$spaceId/library", description: "All your PDFs", keywords: "library pdfs documents files" },
  { id: "p-notes", name: "Notes", route: "/$spaceId/notes", description: "All notes across PDFs", keywords: "notes annotations writing" },
  { id: "p-bookmarks", name: "Bookmarks", route: "/$spaceId/bookmarks", description: "Saved pages", keywords: "bookmarks saved pages favorites" },
  { id: "p-history", name: "History", route: "/$spaceId/history", description: "Recently opened", keywords: "history recent opened activity" },
  { id: "p-ai-chat", name: "AI Chat", route: "/$spaceId/ai-chat", description: "Talk to your PDFs", keywords: "ai chat assistant gpt gemini" },
  { id: "p-settings", name: "Settings", route: "/settings", description: "Preferences & API keys", keywords: "settings preferences config keys api theme" },
  { id: "p-profile", name: "Profile", route: "/profile", description: "Your profile", keywords: "profile account user me" },
];

export async function searchAll(query: string, library?: LibraryItem[]): Promise<SearchResults> {
  const q = query.trim().toLowerCase();
  const out = empty();
  if (!q) return out;
  const lib = library || await fetchLibrary();

  // App pages (nav)
  for (const p of APP_PAGES) {
    if (p.name.toLowerCase().includes(q) || p.keywords.includes(q) || p.description.toLowerCase().includes(q)) {
      out.pages.push({ kind: "page", id: p.id, name: p.name, route: p.route, description: p.description });
    }
  }

  for (const item of lib) {
    if (item.name.toLowerCase().includes(q)) {
      out.pdfs.push({
        kind: "pdf", id: item.id, name: item.name,
        meta: new Date(item.openedAt || item.addedAt).toLocaleDateString(),
      });
    }
    const doc = loadDoc(item.id);
    for (const n of doc.notes || []) {
      if ((n.text || "").toLowerCase().includes(q)) {
        out.notes.push({ kind: "note", id: n.id, pdfId: item.id, pdfName: item.name, page: n.page, text: n.text });
      }
    }
    for (const b of doc.bookmarks || []) {
      if ((b.label || "").toLowerCase().includes(q)) {
        out.bookmarks.push({ kind: "bookmark", id: b.id, pdfId: item.id, pdfName: item.name, page: b.page, label: b.label });
      }
    }
    for (const a of doc.annotations || []) {
      const text = (a as any).text || (a as any).name;
      if (text && String(text).toLowerCase().includes(q)) {
        out.annotations.push({ kind: "annotation", id: a.id, pdfId: item.id, pdfName: item.name, page: a.page, text: String(text) });
      }
    }
  }

  // History
  try {
    const seen = new Set<string>();
    for (const h of getHistory()) {
      const key = `${h.id}:${h.page ?? 0}`;
      if (seen.has(key)) continue;
      if ((h.name || "").toLowerCase().includes(q)) {
        seen.add(key);
        out.history.push({
          kind: "history",
          id: key,
          pdfId: h.id,
          pdfName: h.name,
          page: h.page,
          meta: new Date(h.openedAt).toLocaleString(),
        });
      }
    }
  } catch {}

  // Cap groups for performance
  out.pages = out.pages.slice(0, 6);
  out.pdfs = out.pdfs.slice(0, 8);
  out.notes = out.notes.slice(0, 8);
  out.bookmarks = out.bookmarks.slice(0, 8);
  out.annotations = out.annotations.slice(0, 8);
  out.history = out.history.slice(0, 6);
  out.total = out.pages.length + out.pdfs.length + out.notes.length + out.bookmarks.length + out.annotations.length + out.history.length;
  return out;
}

const RECENT_QUERIES_KEY = "inkwell_recent_queries_v1";
export function getRecentQueries(): string[] {
  if (typeof window === "undefined") return [];
  try { return JSON.parse(localStorage.getItem(RECENT_QUERIES_KEY) || "[]"); } catch { return []; }
}
export function pushRecentQuery(q: string) {
  if (typeof window === "undefined" || !q.trim()) return;
  const list = [q, ...getRecentQueries().filter((x) => x !== q)].slice(0, 6);
  try { localStorage.setItem(RECENT_QUERIES_KEY, JSON.stringify(list)); } catch {}
}
