import { useState, useEffect } from "react";
import { createFileRoute } from "@tanstack/react-router";
import { Sun, Moon, Monitor, Trash2, RefreshCw, Sparkles, Eye, EyeOff, CheckCircle2, XCircle, Loader2, Check } from "lucide-react";
import { useSettings, setSettings, resetSettings, type ThemeMode, type ThemePreset, type Density, type RenderQuality } from "@/lib/settings-store";
import { useAiKeys, setAiKeys, resolveProvider, providerLabel } from "@/lib/ai-keys-store";
import { testConnection } from "@/lib/ai-service";
import { Slider } from "@/components/ui/slider";
import { Switch } from "@/components/ui/switch";
import { Button } from "@/components/ui/button";
import { toast } from "sonner";
import { supabase } from "@/integrations/client";

export const Route = createFileRoute("/settings")({
  head: () => ({
    meta: [
      { title: "Settings — Inkwell" },
      { name: "description", content: "Customize appearance, editor defaults, and storage." },
    ],
  }),
  component: SettingsPage,
});

// 5 curated themes — combine light/dark mode + preset
type ThemeOption = {
  id: string;
  label: string;
  mode: ThemeMode;
  preset: ThemePreset;
  swatch: string; // background swatch
  accent: string; // accent dot
};
const THEMES: ThemeOption[] = [
  { id: "onyx",    label: "Default", mode: "light", preset: "onyx",    swatch: "oklch(0.99 0.002 260)", accent: "oklch(0.20 0.02 260)" },
  { id: "light",   label: "Light",   mode: "light", preset: "default", swatch: "oklch(0.99 0.002 260)", accent: "oklch(0.55 0.18 265)" },
  { id: "dark",    label: "Dark",    mode: "dark",  preset: "default", swatch: "oklch(0.16 0.008 265)", accent: "oklch(0.72 0.16 270)" },
  { id: "slate",   label: "Slate",   mode: "dark",  preset: "slate",   swatch: "oklch(0.20 0.008 250)", accent: "oklch(0.85 0.02 250)" },
  { id: "indigo",  label: "Indigo",  mode: "light", preset: "indigo",  swatch: "oklch(0.99 0.002 260)", accent: "oklch(0.52 0.22 275)" },
  { id: "emerald", label: "Emerald", mode: "light", preset: "emerald", swatch: "oklch(0.99 0.002 260)", accent: "oklch(0.58 0.16 160)" },
];

function SettingsPage() {
  const s = useSettings();

  const clearCache = () => {
    if (typeof window === "undefined") return;
    const keys = Object.keys(localStorage).filter((k) => k.startsWith("pdf_doc_"));
    keys.forEach((k) => localStorage.removeItem(k));
    toast.success(`Cleared ${keys.length} document cache${keys.length === 1 ? "" : "s"}`);
  };
  const resetAll = async () => {
    if (typeof window === "undefined") return;
    if (!confirm("Reset all Inkwell data? Library, annotations and settings will be removed.")) return;
    Object.keys(localStorage).filter((k) => k.startsWith("pdf_") || k.startsWith("inkwell_")).forEach((k) => localStorage.removeItem(k));
    sessionStorage.clear();
    resetSettings();

    const { data: { session } } = await supabase.auth.getSession();
    if (session?.user) {
      await supabase.from('documents').delete().eq('user_id', session.user.id);
      await supabase.from('user_settings').delete().eq('user_id', session.user.id);
    }
    
    toast.success("All data reset");
  };

  return (
    <main className="flex-1 space-y-8 p-6 lg:p-8">
      <header className="mb-8">
        <h1 className="text-2xl font-semibold tracking-tight">Settings</h1>
        <p className="mt-1 text-sm text-muted-foreground">Customize the look, editor defaults and how data is stored.</p>
      </header>

      <Section title="Appearance" desc="Pick a curated theme and adjust UI density.">
        <Field label="Mode">
          <div className="grid grid-cols-3 gap-2">
            {([
              { k: "light" as ThemeMode, icon: Sun, label: "Light" },
              { k: "dark" as ThemeMode, icon: Moon, label: "Dark" },
              { k: "system" as ThemeMode, icon: Monitor, label: "System" },
            ]).map(({ k, icon: Icon, label }) => (
              <button
                key={k}
                onClick={() => setSettings({ theme: k })}
                className={`flex h-10 items-center justify-center gap-1.5 rounded-lg border px-3 text-xs font-medium transition active:scale-[0.97] ${
                  s.theme === k
                    ? "border-primary bg-primary/10 text-primary shadow-sm"
                    : "border-border bg-background text-muted-foreground hover:border-primary/30 hover:bg-muted hover:text-foreground"
                }`}
              >
                <Icon className="h-3.5 w-3.5" /> {label}
              </button>
            ))}
          </div>
        </Field>

        <Field label="Theme">
          <div className="grid grid-cols-2 gap-2 sm:grid-cols-5">
            {THEMES.map((t) => {
              const isCurrent =
                t.preset === s.themePreset &&
                (t.preset === "default" ? s.theme === t.mode : true);
              return (
                <button
                  key={t.id}
                  onClick={() => setSettings({ themePreset: t.preset, theme: t.mode })}
                  className={`group relative flex flex-col items-stretch overflow-hidden rounded-xl border bg-background p-2 text-left transition active:scale-[0.98] ${
                    isCurrent
                      ? "border-primary shadow-md ring-2 ring-primary/20"
                      : "border-border hover:border-primary/40 hover:shadow-sm"
                  }`}
                >
                  <div
                    className="relative mb-2 h-14 w-full overflow-hidden rounded-md border border-border"
                    style={{ background: t.swatch }}
                  >
                    <span
                      className="absolute bottom-1.5 left-1.5 h-2 w-10 rounded-full"
                      style={{ background: t.accent }}
                    />
                    <span
                      className="absolute right-1.5 top-1.5 h-1.5 w-1.5 rounded-full opacity-60"
                      style={{ background: t.accent }}
                    />
                  </div>
                  <div className="flex items-center justify-between px-0.5">
                    <span className="text-xs font-medium">{t.label}</span>
                    {isCurrent && <Check className="h-3.5 w-3.5 text-primary" />}
                  </div>
                </button>
              );
            })}
          </div>
          <p className="mt-2 text-[11px] text-muted-foreground">6 curated palettes — tuned for contrast and consistency.</p>
        </Field>

        <Field label="UI density">
          <div className="grid grid-cols-2 gap-2">
            {(["compact", "comfortable"] as Density[]).map((d) => (
              <button
                key={d}
                onClick={() => setSettings({ density: d })}
                className={`h-10 rounded-lg border px-3 text-xs font-medium capitalize transition active:scale-[0.97] ${
                  s.density === d
                    ? "border-primary bg-primary/10 text-primary shadow-sm"
                    : "border-border bg-background text-muted-foreground hover:border-primary/30 hover:bg-muted hover:text-foreground"
                }`}
              >
                {d}
              </button>
            ))}
          </div>
        </Field>
      </Section>


      <Section title="Editor" desc="Defaults applied when opening a new document.">
        <Field label={`Default zoom · ${Math.round(s.defaultZoom * 100)}%`}>
          <Slider value={[s.defaultZoom * 100]} min={50} max={200} step={10} onValueChange={(v) => setSettings({ defaultZoom: v[0] / 100 })} />
        </Field>
        <Toggle label="Snap to grid" desc="Align shapes and strokes to a 20px grid." checked={s.snap} onChange={(v) => setSettings({ snap: v })} />
        <Toggle label="Smooth drawing" desc="Apply midpoint smoothing to pen strokes." checked={s.smoothPen} onChange={(v) => setSettings({ smoothPen: v })} />
      </Section>

      <Section title="Performance" desc="Tune how PDFs are rendered.">
        <Field label="Rendering quality">
          <div className="flex gap-1.5">
            {(["balanced", "high"] as RenderQuality[]).map((q) => (
              <button key={q} onClick={() => setSettings({ renderQuality: q })}
                className={`flex-1 rounded-md border px-3 py-2 text-xs capitalize transition ${
                  s.renderQuality === q ? "border-primary bg-primary/10 text-primary" : "border-border hover:bg-muted"
                }`}>{q}</button>
            ))}
          </div>
        </Field>
        <Toggle label="Lazy load pages" desc="Only render pages near the viewport." checked={s.lazyLoad} onChange={(v) => setSettings({ lazyLoad: v })} />
      </Section>

      <AiSection />

      <Section title="Storage" desc="Data is securely synced to your account.">
        <div className="flex flex-wrap gap-2">
          <Button variant="outline" size="sm" onClick={clearCache} className="gap-1.5"><RefreshCw className="h-3.5 w-3.5" /> Clear document cache</Button>
          <Button variant="destructive" size="sm" onClick={resetAll} className="gap-1.5"><Trash2 className="h-3.5 w-3.5" /> Reset all data</Button>
        </div>
      </Section>
    </main>
  );
}

function Section({ title, desc, children }: { title: string; desc?: string; children: React.ReactNode }) {
  return (
    <section className="mb-8 rounded-2xl border border-border bg-card p-6">
      <header className="mb-4">
        <h2 className="text-base font-semibold">{title}</h2>
        {desc && <p className="mt-0.5 text-xs text-muted-foreground">{desc}</p>}
      </header>
      <div className="space-y-5">{children}</div>
    </section>
  );
}

function Field({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div>
      <label className="mb-2 block text-xs font-medium text-muted-foreground">{label}</label>
      {children}
    </div>
  );
}

function Toggle({ label, desc, checked, onChange }: { label: string; desc?: string; checked: boolean; onChange: (v: boolean) => void }) {
  return (
    <div className="flex items-center justify-between gap-4">
      <div className="min-w-0">
        <p className="text-sm font-medium">{label}</p>
        {desc && <p className="mt-0.5 text-xs text-muted-foreground">{desc}</p>}
      </div>
      <Switch checked={checked} onCheckedChange={onChange} />
    </div>
  );
}

function AiSection() {
  const keys = useAiKeys();
  const provider = resolveProvider(keys);
  const [showOpenai, setShowOpenai] = useState(false);
  const [showGemini, setShowGemini] = useState(false);
  const [openaiDraft, setOpenaiDraft] = useState(keys.openaiKey);
  const [geminiDraft, setGeminiDraft] = useState(keys.geminiKey);
  const [testing, setTesting] = useState<"openai" | "gemini" | null>(null);
  const [status, setStatus] = useState<{ openai?: "ok" | "fail"; gemini?: "ok" | "fail" }>({});

  // Sync draft with store after SSR hydration
  useEffect(() => {
    setOpenaiDraft(keys.openaiKey);
    setGeminiDraft(keys.geminiKey);
  }, [keys.openaiKey, keys.geminiKey]);

  const save = (which: "openai" | "gemini") => {
    const val = which === "openai" ? openaiDraft.trim() : geminiDraft.trim();
    
    if (val && which === "openai" && !val.startsWith("sk-")) {
      toast.error("Invalid OpenAI key. Must start with 'sk-'");
      return;
    }

    if (which === "openai") setAiKeys({ openaiKey: val });
    else setAiKeys({ geminiKey: val });
    
    toast.success(`${which === "openai" ? "OpenAI" : "Gemini"} key saved`);
    setStatus((s) => ({ ...s, [which]: undefined }));
  };

  const test = async (which: "openai" | "gemini") => {
    const key = which === "openai" ? openaiDraft.trim() : geminiDraft.trim();
    if (!key) { toast.error("Enter a key first"); return; }
    setTesting(which);
    const res = await testConnection(which, key);
    setTesting(null);
    setStatus((s) => ({ ...s, [which]: res.ok ? "ok" : "fail" }));
    if (res.ok) toast.success(`${which === "openai" ? "OpenAI" : "Gemini"} connected`);
    else toast.error(res.error || "Connection failed");
  };

  return (
    <Section title="AI" desc="Bring your own OpenAI or Gemini key. Without keys, Inkwell uses the built-in Lovable AI.">
      <div className="rounded-lg border border-dashed border-border bg-muted/30 p-3 text-xs">
        <div className="flex items-center gap-2">
          <Sparkles className="h-3.5 w-3.5 text-primary" />
          <span className="font-medium">Active provider:</span>
          <span className="rounded-md bg-primary/10 px-2 py-0.5 text-primary">{providerLabel(provider)}</span>
        </div>
      </div>

      <KeyField
        label="OpenAI API key"
        hint="Used for GPT models. Stored only in this browser."
        value={openaiDraft}
        onChange={setOpenaiDraft}
        show={showOpenai}
        toggleShow={() => setShowOpenai((v) => !v)}
        onSave={() => save("openai")}
        onTest={() => test("openai")}
        testing={testing === "openai"}
        status={status.openai}
        savedHasValue={!!keys.openaiKey}
      />

      <KeyField
        label="Gemini API key"
        hint="Used for Google Gemini models. Stored only in this browser."
        value={geminiDraft}
        onChange={setGeminiDraft}
        show={showGemini}
        toggleShow={() => setShowGemini((v) => !v)}
        onSave={() => save("gemini")}
        onTest={() => test("gemini")}
        testing={testing === "gemini"}
        status={status.gemini}
        savedHasValue={!!keys.geminiKey}
      />

      {keys.openaiKey && keys.geminiKey && (
        <Field label="Preferred model when both are set">
          <div className="flex gap-1.5">
            {(["openai", "gemini"] as const).map((p) => (
              <button key={p} onClick={() => setAiKeys({ preferred: p })}
                className={`flex-1 rounded-md border px-3 py-2 text-xs capitalize transition ${
                  keys.preferred === p ? "border-primary bg-primary/10 text-primary" : "border-border hover:bg-muted"
                }`}>{p === "openai" ? "GPT (OpenAI)" : "Gemini"}</button>
            ))}
          </div>
        </Field>
      )}
    </Section>
  );
}

function KeyField({
  label, hint, value, onChange, show, toggleShow, onSave, onTest, testing, status, savedHasValue,
}: {
  label: string; hint: string; value: string; onChange: (v: string) => void;
  show: boolean; toggleShow: () => void; onSave: () => void; onTest: () => void;
  testing: boolean; status?: "ok" | "fail"; savedHasValue: boolean;
}) {
  return (
    <div>
      <div className="mb-1.5 flex items-center justify-between gap-2">
        <label className="block text-xs font-medium text-muted-foreground">{label}</label>
        {savedHasValue && <span className="text-[10px] text-emerald-600 dark:text-emerald-400">● saved</span>}
      </div>
      <div className="flex items-stretch gap-1.5">
        <div className="relative flex-1">
          <input
            type={show ? "text" : "password"}
            value={value}
            onChange={(e) => onChange(e.target.value)}
            placeholder="sk-…"
            className="h-9 w-full rounded-md border border-border bg-background pl-2 pr-9 text-xs outline-none focus:ring-2 focus:ring-primary/30"
          />
          <button type="button" onClick={toggleShow} className="absolute right-1.5 top-1/2 -translate-y-1/2 rounded p-1 text-muted-foreground hover:text-foreground" title={show ? "Hide" : "Show"}>
            {show ? <EyeOff className="h-3.5 w-3.5" /> : <Eye className="h-3.5 w-3.5" />}
          </button>
        </div>
        <Button size="sm" variant="outline" onClick={onTest} disabled={testing} className="gap-1.5">
          {testing ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> :
            status === "ok" ? <CheckCircle2 className="h-3.5 w-3.5 text-emerald-500" /> :
            status === "fail" ? <XCircle className="h-3.5 w-3.5 text-destructive" /> : null}
          Test
        </Button>
        <Button size="sm" onClick={onSave}>Save</Button>
      </div>
      <p className="mt-1 text-[10px] text-muted-foreground">{hint}</p>
    </div>
  );
}
