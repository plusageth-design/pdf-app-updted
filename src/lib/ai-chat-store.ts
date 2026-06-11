// AI chat conversations persisted to localStorage.
import { useEffect, useSyncExternalStore } from "react";

export type ChatMsg = { id: string; role: "user" | "assistant"; content: string; createdAt: number; image?: string; feedback?: "like" | "dislike" };
export type Conversation = {
  id: string;
  title: string;
  createdAt: number;
  updatedAt: number;
  pdfId?: string;       // optional PDF context
  pdfName?: string;
  messages: ChatMsg[];
};

const KEY = "inkwell_ai_chats_v1";

let conversations: Conversation[] = (() => {
  if (typeof window === "undefined") return [];
  try { return JSON.parse(localStorage.getItem(KEY) || "[]"); } catch { return []; }
})();

const listeners = new Set<() => void>();
const subscribe = (cb: () => void) => { listeners.add(cb); return () => listeners.delete(cb); };
const getSnapshot = () => conversations;
const getServerSnapshot = (): Conversation[] => [];

function persist() {
  if (typeof window === "undefined") return;
  try { localStorage.setItem(KEY, JSON.stringify(conversations)); } catch {}
  listeners.forEach((l) => l());
}

export function useConversations() {
  return useSyncExternalStore(subscribe, getSnapshot, getServerSnapshot);
}

export function makeId() { return Math.random().toString(36).slice(2, 10); }

export function createConversation(seed?: Partial<Conversation>): Conversation {
  const c: Conversation = {
    id: makeId(),
    title: seed?.title || "New chat",
    createdAt: Date.now(),
    updatedAt: Date.now(),
    pdfId: seed?.pdfId,
    pdfName: seed?.pdfName,
    messages: seed?.messages || [],
  };
  conversations = [c, ...conversations];
  persist();
  return c;
}

export function getConversation(id: string): Conversation | undefined {
  return conversations.find((c) => c.id === id);
}

export function updateConversation(id: string, patch: Partial<Conversation>) {
  conversations = conversations.map((c) => (c.id === id ? { ...c, ...patch, updatedAt: Date.now() } : c));
  persist();
}

export function appendMessage(id: string, msg: ChatMsg) {
  conversations = conversations.map((c) =>
    c.id === id ? { ...c, messages: [...c.messages, msg], updatedAt: Date.now() } : c,
  );
  persist();
}

export function patchLastAssistant(id: string, content: string) {
  conversations = conversations.map((c) => {
    if (c.id !== id) return c;
    const msgs = [...c.messages];
    const last = msgs[msgs.length - 1];
    if (last && last.role === "assistant") msgs[msgs.length - 1] = { ...last, content };
    return { ...c, messages: msgs, updatedAt: Date.now() };
  });
  persist();
}

export function deleteConversation(id: string) {
  conversations = conversations.filter((c) => c.id !== id);
  persist();
}

export function renameConversation(id: string, title: string) {
  updateConversation(id, { title });
}

export function updateMessageFeedback(conversationId: string, messageId: string, feedback?: "like" | "dislike") {
  conversations = conversations.map((c) => {
    if (c.id !== conversationId) return c;
    const messages = c.messages.map((m) =>
      m.id === messageId ? { ...m, feedback } : m
    );
    return { ...c, messages, updatedAt: Date.now() };
  });
  persist();
}

// Optional: pass-through hook for using one conversation reactively
export function useConversation(id: string | undefined) {
  const all = useConversations();
  return id ? all.find((c) => c.id === id) : undefined;
}

// Special hook for the editor sidebar to keep a persistent "session" per PDF
export function useSidebarChat(pdfId?: string) {
  const all = useConversations();
  const existing = pdfId ? all.find((c) => c.pdfId === pdfId) : undefined;
  return existing;
}

// Helper: lazily read PDF text via pdf.js
export async function extractPdfText(url: string, maxPages = 40): Promise<string> {
  const { pdfjsLib } = await import("@/lib/pdfjs");
  const doc = await pdfjsLib.getDocument(url).promise;
  const pages = Math.min(doc.numPages, maxPages);
  const out: string[] = [];
  for (let i = 1; i <= pages; i++) {
    const page = await doc.getPage(i);
    const tc = await page.getTextContent();
    const text = tc.items.map((it: any) => ("str" in it ? it.str : "")).join(" ");
    out.push(`--- Page ${i} ---\n${text}`);
  }
  return out.join("\n\n");
}

// Simple non-streaming wrapper used by editor AI panel.
// Routes through the unified AI service (provider auto-resolved from saved keys).
import { askOnce } from "@/lib/ai-service";
export async function askAI(messages: ChatMsg[], pdfContext?: string): Promise<string> {
  return askOnce({
    messages: messages.map((m) => ({ role: m.role, content: m.content })),
    pdfContext,
  });
}

useEffect; // keep import
