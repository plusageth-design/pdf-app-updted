import { useEffect, useSyncExternalStore } from "react";
import { supabase } from "@/integrations/client";

export type ThemeMode = "light" | "dark" | "system";
export type ThemePreset = "default" | "slate" | "indigo" | "emerald" | "onyx";
export type Density = "compact" | "comfortable";
export type RenderQuality = "balanced" | "high";

export type AppSettings = {
  theme: ThemeMode;
  themePreset: ThemePreset;
  accent: string;
  density: Density;
  defaultZoom: number;
  snap: boolean;
  smoothPen: boolean;
  renderQuality: RenderQuality;
  lazyLoad: boolean;
};

const DEFAULTS: AppSettings = {
  theme: "system",
  themePreset: "onyx",
  accent: "",
  density: "comfortable",
  defaultZoom: 1,
  snap: false,
  smoothPen: true,
  renderQuality: "balanced",
  lazyLoad: true,
};

let state: AppSettings = DEFAULTS;
let initialized = false;

const listeners = new Set<() => void>();
const subscribe = (cb: () => void) => { 
  listeners.add(cb); 
  if (!initialized) initSettings();
  return () => listeners.delete(cb); 
};
const getSnapshot = () => state;
const getServerSnapshot = () => DEFAULTS;

export function getSettings(): AppSettings { return state; }

export async function initSettings() {
  if (initialized || typeof window === "undefined") return;
  
  const { data: { session } } = await supabase.auth.getSession();
  if (session?.user) {
    const { data } = await (supabase as any)
      .from('user_settings')
      .select('*')
      .eq('user_id', session.user.id)
      .single();
      
    if (data) {
      state = {
        theme: (data.theme as ThemeMode) || DEFAULTS.theme,
        themePreset: (data.theme_preset as ThemePreset) || DEFAULTS.themePreset,
        accent: DEFAULTS.accent,
        density: (data.ui_density as Density) || DEFAULTS.density,
        defaultZoom: data.default_zoom || DEFAULTS.defaultZoom,
        snap: data.snap ?? DEFAULTS.snap,
        smoothPen: data.smooth_pen ?? DEFAULTS.smoothPen,
        renderQuality: (data.render_quality as RenderQuality) || DEFAULTS.renderQuality,
        lazyLoad: data.lazy_load ?? DEFAULTS.lazyLoad,
      };
      initialized = true;
      listeners.forEach((l) => l());
    } else {
      // Create default settings row
      await supabase.from('user_settings').insert({
        user_id: session.user.id,
        theme: state.theme,
        theme_preset: state.themePreset,
        ui_density: state.density,
        default_zoom: state.defaultZoom,
        snap: state.snap,
        smooth_pen: state.smoothPen,
        render_quality: state.renderQuality,
        lazy_load: state.lazyLoad,
      } as any);
      initialized = true;
    }
  }
}

export async function setSettings(patch: Partial<AppSettings>) {
  state = { ...state, ...patch };
  listeners.forEach((l) => l());
  
  if (typeof window !== "undefined") {
    const { data: { session } } = await supabase.auth.getSession();
    if (session?.user) {
      await (supabase as any)
        .from('user_settings')
        .update({
          theme: state.theme,
          theme_preset: state.themePreset,
          ui_density: state.density,
          default_zoom: state.defaultZoom,
          snap: state.snap,
          smooth_pen: state.smoothPen,
          render_quality: state.renderQuality,
          lazy_load: state.lazyLoad,
        })
        .eq('user_id', session.user.id);
    }
  }
}

export function resetSettings() { setSettings(DEFAULTS); }

export function useSettings() {
  return useSyncExternalStore(subscribe, getSnapshot, getServerSnapshot);
}

export function useApplySettings() {
  const s = useSettings();
  useEffect(() => {
    if (typeof document === "undefined") return;
    const root = document.documentElement;
    const dark = s.theme === "dark" || (s.theme === "system" && window.matchMedia?.("(prefers-color-scheme: dark)").matches);
    root.classList.toggle("dark", !!dark);
    root.dataset.theme = s.themePreset;
    root.style.removeProperty("--primary");
    root.dataset.density = s.density;
  }, [s.theme, s.density, s.themePreset]);

  useEffect(() => {
    if (typeof window === "undefined" || s.theme !== "system") return;
    const mq = window.matchMedia("(prefers-color-scheme: dark)");
    const onChange = () => document.documentElement.classList.toggle("dark", mq.matches);
    mq.addEventListener("change", onChange);
    return () => mq.removeEventListener("change", onChange);
  }, [s.theme]);
}

if (typeof window !== "undefined") {
  supabase.auth.onAuthStateChange((event) => {
    if (event === "SIGNED_IN" || event === "SIGNED_OUT") {
      initialized = false;
      if (event === "SIGNED_OUT") {
        state = DEFAULTS;
        listeners.forEach((l) => l());
      } else {
        initSettings();
      }
    }
  });
}
