// Persistent editor mode preference (default | thumbnail | notes | gallery)
import { useSyncExternalStore } from "react";

export type EditorMode = "default" | "thumbnail" | "notes" | "gallery";

const KEY = "inkwell_editor_mode_v1";
const DEFAULT: EditorMode = "default";

let state: EditorMode = (() => {
  if (typeof window === "undefined") return DEFAULT;
  try {
    const v = localStorage.getItem(KEY) as EditorMode | null;
    if (v === "default" || v === "thumbnail" || v === "notes" || v === "gallery") return v;
  } catch {}
  return DEFAULT;
})();

const listeners = new Set<() => void>();
const subscribe = (cb: () => void) => { listeners.add(cb); return () => listeners.delete(cb); };
const getSnapshot = () => state;
const getServer = () => DEFAULT;

export function useEditorMode() {
  return useSyncExternalStore(subscribe, getSnapshot, getServer);
}
export function setEditorMode(m: EditorMode) {
  state = m;
  if (typeof window !== "undefined") {
    try { localStorage.setItem(KEY, m); } catch {}
  }
  listeners.forEach((l) => l());
}
export function getEditorMode() { return state; }
