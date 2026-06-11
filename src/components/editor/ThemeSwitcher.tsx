import { Palette, Check, Sun, Moon, Monitor } from "lucide-react";
import { useSettings, setSettings, type ThemeMode, type ThemePreset } from "@/lib/settings-store";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { cn } from "@/lib/utils";
import { Hint } from "@/components/ui/hint";

type ThemeOption = {
  id: string;
  label: string;
  mode: ThemeMode;
  preset: ThemePreset;
  swatch: string; 
  accent: string; 
};

const THEMES: ThemeOption[] = [
  { id: "light",   label: "Light",   mode: "light", preset: "default", swatch: "oklch(0.99 0.002 260)", accent: "oklch(0.55 0.18 265)" },
  { id: "dark",    label: "Dark",    mode: "dark",  preset: "default", swatch: "oklch(0.16 0.008 265)", accent: "oklch(0.72 0.16 270)" },
  { id: "slate",   label: "Slate",   mode: "dark",  preset: "slate",   swatch: "oklch(0.20 0.008 250)", accent: "oklch(0.85 0.02 250)" },
  { id: "indigo",  label: "Indigo",  mode: "light", preset: "indigo",  swatch: "oklch(0.99 0.002 260)", accent: "oklch(0.52 0.22 275)" },
  { id: "emerald", label: "Emerald", mode: "light", preset: "emerald", swatch: "oklch(0.99 0.002 260)", accent: "oklch(0.58 0.16 160)" },
];

export function ThemeSwitcher({ compact }: { compact?: boolean }) {
  const s = useSettings();

  return (
    <Popover>
      <Hint label="Change theme" side="bottom">
        <PopoverTrigger asChild>
          <button
            className={cn(
              "flex h-8 shrink-0 items-center justify-center gap-1.5 rounded-md text-muted-foreground transition-colors hover:bg-muted hover:text-foreground",
              compact ? "w-8" : "px-2.5"
            )}
          >
            <Palette className="h-3.5 w-3.5" />
            {!compact && <span className="text-xs font-medium">Theme</span>}
          </button>
        </PopoverTrigger>
      </Hint>
      <PopoverContent align="end" className="w-64 p-3">
        <div className="space-y-4">
          <div>
            <p className="mb-2 text-[10px] font-semibold uppercase tracking-wider text-muted-foreground/70">Mode</p>
            <div className="grid grid-cols-3 gap-1.5">
              {([
                { k: "light" as ThemeMode, icon: Sun, label: "Light" },
                { k: "dark" as ThemeMode, icon: Moon, label: "Dark" },
                { k: "system" as ThemeMode, icon: Monitor, label: "Auto" },
              ]).map(({ k, icon: Icon, label }) => (
                <button
                  key={k}
                  onClick={() => setSettings({ theme: k })}
                  className={cn(
                    "flex flex-col items-center gap-1 rounded-md border py-2 text-[10px] font-medium transition",
                    s.theme === k
                      ? "border-primary bg-primary/5 text-primary"
                      : "border-transparent bg-muted/30 text-muted-foreground hover:bg-muted"
                  )}
                >
                  <Icon className="h-3.5 w-3.5" />
                  {label}
                </button>
              ))}
            </div>
          </div>

          <div>
            <p className="mb-2 text-[10px] font-semibold uppercase tracking-wider text-muted-foreground/70">Presets</p>
            <div className="grid grid-cols-1 gap-1.5">
              {THEMES.map((t) => {
                const isCurrent =
                  t.preset === s.themePreset &&
                  (t.preset === "default" ? s.theme === t.mode : true);
                
                return (
                  <button
                    key={t.id}
                    onClick={() => setSettings({ themePreset: t.preset, theme: t.mode })}
                    className={cn(
                      "group flex items-center justify-between rounded-lg border p-1.5 transition",
                      isCurrent
                        ? "border-primary bg-primary/5 text-primary shadow-sm"
                        : "border-transparent hover:bg-muted"
                    )}
                  >
                    <div className="flex items-center gap-2.5">
                      <div
                        className="h-6 w-10 overflow-hidden rounded-md border border-border/50"
                        style={{ background: t.swatch }}
                      >
                         <div className="h-full w-full relative">
                            <span className="absolute bottom-1 left-1 h-1 w-4 rounded-full" style={{ background: t.accent }} />
                         </div>
                      </div>
                      <span className="text-xs font-medium">{t.label}</span>
                    </div>
                    {isCurrent && <Check className="h-3.5 w-3.5" />}
                  </button>
                );
              })}
            </div>
          </div>
        </div>
      </PopoverContent>
    </Popover>
  );
}
