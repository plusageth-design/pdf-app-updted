// Persistent "Power Mode" (Advanced Editor / Ribbon UI) preference.
import { useSyncExternalStore } from "react";

const KEY = "inkwell_power_mode_v1";

let state: boolean = (() => {
  if (typeof window === "undefined") return false;
  try { return localStorage.getItem(KEY) === "1"; } catch { return false; }
})();

const listeners = new Set<() => void>();
const subscribe = (cb: () => void) => { listeners.add(cb); return () => listeners.delete(cb); };
const getSnapshot = () => state;
const getServer = () => false;

export function usePowerMode() {
  return useSyncExternalStore(subscribe, getSnapshot, getServer);
}
export function setPowerMode(v: boolean) {
  state = v;
  if (typeof window !== "undefined") {
    try { localStorage.setItem(KEY, v ? "1" : "0"); } catch {}
  }
  listeners.forEach((l) => l());
}
export function getPowerMode() { return state; }
