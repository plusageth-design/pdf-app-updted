// Cross-document Notes / Bookmarks / History aggregation.
// Notes & bookmarks live inside annotation-store per PDF — we just collate them here.
// History is its own list, persisted to localStorage and updated when the editor opens a doc.
import { useSyncExternalStore } from "react";
import { fetchLibrary } from "@/lib/pdf-store";
import { loadDoc, type Note, type Bookmark } from "@/lib/annotation-store";

/* -------- Notes (read-only, derived) -------- */
export type NoteRow = Note & { pdfId: string; pdfName: string };
export async function getAllNotes(): Promise<NoteRow[]> {
  const lib = await fetchLibrary();
  const rows: NoteRow[] = [];
  for (const item of lib) {
    const doc = loadDoc(item.id);
    for (const n of doc.notes || []) rows.push({ ...n, pdfId: item.id, pdfName: item.name });
  }
  return rows.sort((a, b) => (b.createdAt || 0) - (a.createdAt || 0));
}

export type BookmarkRow = Bookmark & { pdfId: string; pdfName: string };
export async function getAllBookmarks(): Promise<BookmarkRow[]> {
  const lib = await fetchLibrary();
  const rows: BookmarkRow[] = [];
  for (const item of lib) {
    const doc = loadDoc(item.id);
    for (const b of doc.bookmarks || []) rows.push({ ...b, pdfId: item.id, pdfName: item.name });
  }
  return rows.sort((a, b) => (b.createdAt || 0) - (a.createdAt || 0));
}

/* -------- History (open events) -------- */
export type HistoryEntry = {
  id: string;            // pdf id
  name: string;
  page?: number;
  openedAt: number;
};

const KEY = "inkwell_history_v1";
const listeners = new Set<() => void>();

let historyCache: HistoryEntry[] = read();

function read(): HistoryEntry[] {
  if (typeof window === "undefined") return [];
  try { return JSON.parse(localStorage.getItem(KEY) || "[]"); } catch { return []; }
}
function write(items: HistoryEntry[]) {
  if (typeof window === "undefined") return;
  try { localStorage.setItem(KEY, JSON.stringify(items.slice(0, 200))); } catch {}
  historyCache = items;
  listeners.forEach((l) => l());
}

export function logOpen(entry: { id: string; name: string; page?: number }) {
  const next: HistoryEntry = { ...entry, openedAt: Date.now() };
  const list = [next, ...read()];
  write(list);
}
export function clearHistory() { write([]); }
export function getHistory(): HistoryEntry[] { return historyCache; }
export function useHistory(): HistoryEntry[] {
  return useSyncExternalStore(
    (cb) => { listeners.add(cb); return () => listeners.delete(cb); },
    () => historyCache,
    () => [] as HistoryEntry[],
  );
}
