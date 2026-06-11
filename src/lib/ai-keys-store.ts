// Bring-your-own AI keys + smart model selection.
// Keys are stored locally in the browser and forwarded to the chat edge function on each request.
import { useSyncExternalStore } from "react";
import { supabase } from "@/integrations/client";

export type Provider = "lovable" | "openai" | "gemini";
export type ModelChoice = "auto" | "openai" | "gemini";

export type AiKeys = {
  openaiKey: string;
  geminiKey: string;
  preferred: ModelChoice;
};

const KEY = "inkwell_ai_keys_v1";
const DEFAULTS: AiKeys = { openaiKey: "", geminiKey: "", preferred: "auto" };

let state: AiKeys = (() => {
  if (typeof window === "undefined") return DEFAULTS;
  try { return { ...DEFAULTS, ...(JSON.parse(localStorage.getItem(KEY) || "null") || {}) }; }
  catch { return DEFAULTS; }
})();

let initialized = false;
const listeners = new Set<() => void>();

function persist() {
  if (typeof window !== "undefined") {
    try { localStorage.setItem(KEY, JSON.stringify(state)); } catch {}
  }
  listeners.forEach((l) => l());
}

export async function initAiKeys() {
  if (initialized || typeof window === "undefined") return;
  const { data: { session } } = await supabase.auth.getSession();
  if (session?.user) {
    const { data } = await (supabase as any)
      .from('user_settings')
      .select('openai_key, gemini_key')
      .eq('user_id', session.user.id)
      .single();
    if (data) {
      state = {
        ...state,
        openaiKey: data.openai_key ?? state.openaiKey,
        geminiKey: data.gemini_key ?? state.geminiKey,
      };
      persist();
    }
  }
  initialized = true;
}

export function getAiKeys(): AiKeys { return state; }

export async function setAiKeys(patch: Partial<AiKeys>) { 
  state = { ...state, ...patch }; 
  persist(); 
  
  if (typeof window !== "undefined") {
    const { data: { session } } = await supabase.auth.getSession();
    if (session?.user) {
      const { error } = await (supabase as any)
        .from('user_settings')
        .update({
          openai_key: state.openaiKey,
          gemini_key: state.geminiKey,
        })
        .eq('user_id', session.user.id);
        
      if (error) {
        console.error("Failed to sync AI keys to Supabase:", error);
      }
    }
  }
}

if (typeof window !== "undefined") {
  supabase.auth.onAuthStateChange((event) => {
    if (event === "SIGNED_IN" || event === "SIGNED_OUT") {
      initialized = false;
      if (event === "SIGNED_OUT") {
        state = DEFAULTS;
        persist();
      } else {
        initAiKeys();
      }
    }
  });
  // Fetch immediately on load
  initAiKeys();
}
export function useAiKeys(): AiKeys {
  return useSyncExternalStore(
    (cb) => { listeners.add(cb); return () => listeners.delete(cb); },
    () => state,
    () => DEFAULTS,
  );
}

// Decide the active provider for the next request.
// Rules from product spec:
//   - Both keys → use `preferred` (default to OpenAI when "auto")
//   - Only one key → use that one
//   - No keys → fall back to Lovable AI (built-in, no setup)
export function resolveProvider(keys: AiKeys = state): Provider {
  // If user explicitly chose a model, respect it above all (even if key is missing, so they see the config error)
  if (keys.preferred === "openai") return "openai";
  if (keys.preferred === "gemini") return "gemini";

  const hasOpenAi = !!keys.openaiKey.trim();
  const hasGemini = !!keys.geminiKey.trim();
  
  if (hasOpenAi) return "openai";
  if (hasGemini) return "gemini";
  return "lovable";
}

export function showSelector(keys: AiKeys = state): boolean {
  return !!keys.openaiKey.trim() && !!keys.geminiKey.trim();
}

export function providerLabel(p: Provider): string {
  if (p === "openai") return "GPT (OpenAI)";
  if (p === "gemini") return "Gemini (Google)";
  return "Lovable AI";
}
