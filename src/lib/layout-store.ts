// Persistent layout preferences for the editor (sidebar/right panel widths, mini-map).
import { useSyncExternalStore } from "react";

export type LayoutState = {
  sidebarWidth: number;       // px
  rightPanelWidth: number;    // px
  rightPanelOpen: boolean;
  rightPanelCollapsed: boolean; // icon-only mode
  miniMapVisible: boolean;
  miniMapPos: { x: number; y: number } | null; // null = default bottom-right
};

const KEY = "inkwell_layout_v1";
const DEFAULTS: LayoutState = {
  sidebarWidth: 256,
  rightPanelWidth: 300,
  rightPanelOpen: true,
  rightPanelCollapsed: false,
  miniMapVisible: true,
  miniMapPos: null,
};

export const SIDEBAR_MIN = 60;
export const SIDEBAR_MAX = 360;
export const RIGHT_MIN = 220;
export const RIGHT_MAX = 520;

let state: LayoutState = (() => {
  if (typeof window === "undefined") return DEFAULTS;
  try { return { ...DEFAULTS, ...(JSON.parse(localStorage.getItem(KEY) || "null") || {}) }; }
  catch { return DEFAULTS; }
})();

const listeners = new Set<() => void>();
const subscribe = (cb: () => void) => { listeners.add(cb); return () => listeners.delete(cb); };
const getSnapshot = () => state;
const getServer = () => DEFAULTS;

export function useLayout() { return useSyncExternalStore(subscribe, getSnapshot, getServer); }
export function setLayout(patch: Partial<LayoutState>) {
  state = { ...state, ...patch };
  if (typeof window !== "undefined") {
    try { localStorage.setItem(KEY, JSON.stringify(state)); } catch {}
  }
  listeners.forEach((l) => l());
}
export function getLayout() { return state; }
