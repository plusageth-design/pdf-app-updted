import { useSyncExternalStore } from "react";

export type NudgeState = {
  isOpen: boolean;
  message: string;
};

const DEFAULTS: NudgeState = { isOpen: false, message: "" };
let state: NudgeState = DEFAULTS;
const listeners = new Set<() => void>();

function notify() { listeners.forEach((l) => l()); }

export const useNudgeStore = () => {
  return useSyncExternalStore(
    (cb) => { listeners.add(cb); return () => listeners.delete(cb); },
    () => state,
    () => DEFAULTS,
  );
};

export const openNudge = (message?: string) => {
  state = { isOpen: true, message: message || "" };
  notify();
};

export const closeNudge = () => {
  state = { ...state, isOpen: false };
  notify();
};

// Compatibility export to match previous hook-like access
export const getNudgeState = () => state;
