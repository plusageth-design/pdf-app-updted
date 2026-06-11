// Annotation + metadata store keyed by PDF id (localStorage + Supabase)
import { supabase } from "@/integrations/client";

export type Tool = "select" | "text-select" | "pen" | "highlighter" | "eraser" | "rect" | "circle" | "arrow" | "line" | "text" | "note" | "image" | "signature" | "stamp" | "strike" | "pencil" | "brush" | "calligraphy" | "area-highlight" | "underline";

export type AnnoBase = { id: string; page: number; opacity?: number; hidden?: boolean; locked?: boolean; name?: string; rotation?: number; groupId?: string };
export type StrokeStyle = "solid" | "dashed" | "dotted";
export type StrokeAnno = AnnoBase & { type: "pen" | "highlighter" | "pencil" | "brush" | "calligraphy"; points: number[]; color: string; size: number; x?: number; y?: number; pressure?: number[] };
export type ShapeAnno = AnnoBase & { type: "rect" | "circle"; x: number; y: number; w: number; h: number; color: string; size: number; fill?: string; strokeStyle?: StrokeStyle; radius?: number };
export type LineAnno = AnnoBase & { type: "line" | "arrow"; x1: number; y1: number; x2: number; y2: number; color: string; size: number; strokeStyle?: StrokeStyle };
export type TextAlign = "left" | "center" | "right" | "justify";
export type VAlign = "top" | "middle" | "bottom";
export type ListStyle = "none" | "bullet" | "number" | "alpha" | "roman";
export type TextTransform = "none" | "uppercase" | "lowercase" | "capitalize";
export type TextAnno = AnnoBase & {
  type: "text";
  x: number; y: number;
  text: string;
  html?: string;
  color: string;
  bg?: string;
  fontSize: number;
  fontFamily?: string;
  fontWeight?: number;
  bold?: boolean;
  italic?: boolean;
  underline?: boolean;
  strike?: boolean;
  align?: TextAlign;
  vAlign?: VAlign;
  lineHeight?: number;
  letterSpacing?: number;
  paragraphSpacing?: number;
  list?: ListStyle;
  transform?: TextTransform;
  width?: number;
  height?: number;
  padding?: number;
  borderColor?: string;
  borderWidth?: number;
  borderRadius?: number;
  shadowColor?: string;
  shadowBlur?: number;
  shadowOffsetX?: number;
  shadowOffsetY?: number;
  superscript?: boolean;
  subscript?: boolean;
  highlight?: string;
  strokeColor?: string;
  strokeWidth?: number;
};
export type ImageAnno = AnnoBase & {
  type: "image" | "signature" | "stamp";
  x: number; y: number;
  w: number; h: number;
  src: string; // Base64 or URL
};
export type NoteReply = {
  id: string;
  userId: string;
  userName: string;
  content: string;
  createdAt: number;
};

export type NoteAnno = AnnoBase & { 
  type: "note"; 
  x: number; 
  y: number; 
  text: string; 
  color: string;
  replies?: NoteReply[];
  voiceUrl?: string;
  reactions?: { [emoji: string]: string[] }; // emoji -> userIds
};
export type Anno = StrokeAnno | ShapeAnno | LineAnno | TextAnno | ImageAnno | NoteAnno;

export type Bookmark = { id: string; page: number; label: string; createdAt: number; thumb?: string };
export type Note = { id: string; page: number; text: string; createdAt: number; x?: number; y?: number };
export type Version = { id: string; label: string; createdAt: number; annotations: Anno[] };

export type DocState = {
  annotations: Anno[];
  bookmarks: Bookmark[];
  notes: Note[];
  versions?: Version[];
};

const KEY = (id: string) => `pdf_doc_${id}`;
const SAVED_KEY = "pdf_saved_v1";

export function loadDoc(id: string): DocState {
  if (typeof window === "undefined") return { annotations: [], bookmarks: [], notes: [], versions: [] };
  try {
    const parsed = JSON.parse(localStorage.getItem(KEY(id)) || "");
    return { annotations: [], bookmarks: [], notes: [], versions: [], ...(parsed || {}) };
  } catch {
    return { annotations: [], bookmarks: [], notes: [], versions: [] };
  }
}

export async function fetchDocState(id: string): Promise<DocState> {
  const { data: { session } } = await supabase.auth.getSession();
  if (!session?.user) return loadDoc(id);

  const { data } = await (supabase as any)
    .from('document_edits')
    .select('content_json')
    .eq('document_id', id)
    .single();

  if (data?.content_json) {
    const state = data.content_json as unknown as DocState;
    localStorage.setItem(KEY(id), JSON.stringify(state));
    return state;
  }
  return loadDoc(id);
}

export async function saveDoc(id: string, state: DocState) {
  if (typeof window === "undefined") return;
  try {
    localStorage.setItem(KEY(id), JSON.stringify(state));
  } catch {
    try {
      const trimmed = { ...state, bookmarks: state.bookmarks.map((b) => ({ ...b, thumb: undefined })) };
      localStorage.setItem(KEY(id), JSON.stringify(trimmed));
    } catch {}
  }

  // Supabase sync
  const { data: { session } } = await supabase.auth.getSession();
  if (session?.user) {
    const { data } = await (supabase as any).from('document_edits').select('id').eq('document_id', id).maybeSingle();
    if (data) {
      await (supabase as any).from('document_edits')
        .update({ content_json: state as any, updated_at: new Date().toISOString() })
        .eq('document_id', id);
    } else {
      await (supabase as any).from('document_edits')
        .insert({ document_id: id, user_id: session.user.id, content_json: state as any });
    }
  }
}

export function getSavedIds(): string[] {
  if (typeof window === "undefined") return [];
  try { return JSON.parse(localStorage.getItem(SAVED_KEY) || "[]"); } catch { return []; }
}

export function markSaved(id: string) {
  if (typeof window === "undefined") return;
  const list = new Set(getSavedIds());
  list.add(id);
  localStorage.setItem(SAVED_KEY, JSON.stringify([...list]));
}

export function makeId() { return Math.random().toString(36).slice(2, 10); }
