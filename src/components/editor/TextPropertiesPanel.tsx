/**
 * Right-sidebar Text tab — contextual rich-text controls.
 *
 * Shown automatically when:
 *   - the Text tool is active (sets defaults for the next text box) OR
 *   - a text annotation is selected (live-edits its style).
 *
 * All updates flow through `updateSelected` so the canvas re-renders instantly
 * (no refresh, no flicker).
 */
import type { TextAnno, TextAlign } from "@/lib/annotation-store";
import { FONT_FAMILIES, findFontByFamily } from "@/lib/text-fonts";
import { Slider } from "@/components/ui/slider";
import { Input } from "@/components/ui/input";
import {
  Bold, Italic, Underline as UnderlineIcon, Strikethrough,
  AlignLeft, AlignCenter, AlignRight, AlignJustify, Trash2,
  Type, Highlighter as HighIcon, Pen as StrokeIcon,
} from "lucide-react";
import { cn } from "@/lib/utils";
import { Hint } from "@/components/ui/hint";

const PALETTE = ["#111827", "#ef4444", "#f59e0b", "#10b981", "#3b82f6", "#8b5cf6", "#ec4899", "#ffffff"];

export function TextPropertiesPanel({
  selected,
  defaults,
  updateSelected,
  setDefaults,
  deleteSelected,
}: {
  /** Currently selected text annotation (or null if just choosing defaults). */
  selected: TextAnno | null;
  /** Defaults to apply to the next text box created via the Text tool. */
  defaults: { color: string; fontSize: number };
  /** Patch the selected annotation. No-op if none selected. */
  updateSelected: (patch: Partial<TextAnno>) => void;
  /** Update tool defaults (color / font size) when nothing is selected. */
  setDefaults: (patch: { color?: string; fontSize?: number }) => void;
  deleteSelected: () => void;
}) {
  // The "model" is whichever is editable: prefer the selected box, else fall back to defaults.
  const t = selected;
  const color = t?.color ?? defaults.color;
  const fontSize = t?.fontSize ?? defaults.fontSize;
  const fontFamily = t?.fontFamily ?? FONT_FAMILIES[0].family;
  const fontWeight = t?.fontWeight ?? 400;
  const isBold = fontWeight >= 600;
  const align: TextAlign = (t?.align ?? "left") as TextAlign;

  const apply = (patch: Partial<TextAnno>) => {
    if (t) updateSelected(patch);
    else setDefaults({
      ...(patch.color !== undefined ? { color: patch.color } : {}),
      ...(patch.fontSize !== undefined ? { fontSize: patch.fontSize } : {}),
    });
  };

  return (
    <div className="space-y-5">
      <div>
        <p className="text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">
          {t ? "Text Properties" : "Text Defaults"}
        </p>
        {!t && (
          <p className="mt-1 text-[11px] text-muted-foreground">
            Click on the page to insert a text box.
          </p>
        )}
      </div>

      {/* Font family */}
      <Section label="Font">
        <select
          value={fontFamily}
          onChange={(e) => apply({ fontFamily: e.target.value })}
          className="h-9 w-full rounded-md border border-border bg-background px-2 text-sm outline-none focus:ring-1 focus:ring-ring"
          style={{ fontFamily }}
        >
          {FONT_FAMILIES.map((f) => (
            <option key={f.label} value={f.family} style={{ fontFamily: f.family }}>
              {f.label}
            </option>
          ))}
        </select>
      </Section>

      {/* Size */}
      <Section label={`Size · ${Math.round(fontSize)}px`}>
        <div className="flex items-center gap-2">
          <Slider
            value={[fontSize]}
            min={8} max={120} step={1}
            onValueChange={(v) => apply({ fontSize: v[0] })}
            className="flex-1"
          />
          <Input
            type="number"
            value={Math.round(fontSize)}
            onChange={(e) => apply({ fontSize: Math.max(6, Math.min(200, Number(e.target.value) || fontSize)) })}
            className="h-8 w-16 text-center"
          />
        </div>
      </Section>

      {/* Style toggles (selection only) */}
      {t && (
        <Section label="Style">
          <div className="grid grid-cols-4 gap-1">
            <Toggle active={isBold} onClick={() => apply({ fontWeight: isBold ? 400 : 700 })} title="Bold">
              <Bold className="h-4 w-4" />
            </Toggle>
            <Toggle active={!!t.italic} onClick={() => apply({ italic: !t.italic })} title="Italic">
              <Italic className="h-4 w-4" />
            </Toggle>
            <Toggle active={!!t.underline} onClick={() => apply({ underline: !t.underline })} title="Underline">
              <UnderlineIcon className="h-4 w-4" />
            </Toggle>
            <Toggle active={!!t.strike} onClick={() => apply({ strike: !t.strike })} title="Strikethrough">
              <Strikethrough className="h-4 w-4" />
            </Toggle>
            <Toggle active={!!t.superscript} onClick={() => apply({ superscript: !t.superscript, subscript: false })} title="Superscript">
              <span className="text-[10px] font-bold">X²</span>
            </Toggle>
            <Toggle active={!!t.subscript} onClick={() => apply({ subscript: !t.subscript, superscript: false })} title="Subscript">
              <span className="text-[10px] font-bold">X₂</span>
            </Toggle>
          </div>
        </Section>
      )}

      {/* Color */}
      <Section label="Text color">
        <div className="flex flex-wrap gap-1.5">
          {PALETTE.map((c) => (
            <Hint key={c} label={`Color: ${c}`} side="top">
              <button
                onClick={() => apply({ color: c })}
                className={cn(
                  "h-7 w-7 rounded-md border border-border transition active:scale-95",
                  color.toLowerCase() === c.toLowerCase() && "ring-2 ring-primary ring-offset-1 ring-offset-background",
                )}
                style={{ background: c }}
              />
            </Hint>
          ))}
          <Hint label="Custom color" side="top">
            <label className="relative flex h-7 w-7 cursor-pointer items-center justify-center rounded-md border border-border">
              <span className="block h-4 w-4 rounded-sm" style={{ background: color }} />
              <input
                type="color"
                value={color}
                onChange={(e) => apply({ color: e.target.value })}
                className="absolute inset-0 opacity-0"
              />
            </label>
          </Hint>
        </div>
      </Section>

      {/* Background highlight (selection only) */}
      {t && (
        <Section label="Highlight & Stroke">
          <div className="flex items-center gap-3">
            <div className="flex items-center gap-1.5">
              <label className="relative inline-flex h-8 w-8 cursor-pointer items-center justify-center rounded-md border border-border bg-muted/30">
                <HighIcon className="h-4 w-4 text-amber-500" />
                <input
                  type="color"
                  value={t.highlight || "#fff59d"}
                  onChange={(e) => apply({ highlight: e.target.value })}
                  className="absolute inset-0 opacity-0"
                />
              </label>
              <button onClick={() => apply({ highlight: undefined })} className="text-[10px] text-muted-foreground hover:text-foreground">Clear</button>
            </div>
            <div className="w-px h-6 bg-border" />
            <div className="flex items-center gap-1.5">
              <label className="relative inline-flex h-8 w-8 cursor-pointer items-center justify-center rounded-md border border-border bg-muted/30">
                <StrokeIcon className="h-4 w-4 text-primary" />
                <input
                  type="color"
                  value={t.strokeColor || "#000000"}
                  onChange={(e) => apply({ strokeColor: e.target.value, strokeWidth: t.strokeWidth || 0.5 })}
                  className="absolute inset-0 opacity-0"
                />
              </label>
              {t.strokeWidth != null && (
                 <button onClick={() => apply({ strokeWidth: 0 })} className="text-[10px] text-muted-foreground hover:text-foreground">None</button>
              )}
            </div>
          </div>
          {t.strokeWidth != null && t.strokeWidth > 0 && (
            <div className="mt-2 flex items-center gap-2">
              <span className="text-[10px] text-muted-foreground">Stroke:</span>
              <Slider value={[t.strokeWidth]} min={0.1} max={5} step={0.1} onValueChange={(v) => apply({ strokeWidth: v[0] })} />
            </div>
          )}
        </Section>
      )}

      {/* Alignment (selection only) */}
      {t && (
        <Section label="Alignment">
          <div className="flex items-center gap-1">
            {(["left", "center", "right", "justify"] as TextAlign[]).map((a) => {
              const I = a === "left" ? AlignLeft : a === "center" ? AlignCenter : a === "right" ? AlignRight : AlignJustify;
              return (
                <Toggle key={a} active={align === a} onClick={() => apply({ align: a })} title={`Align ${a}`}>
                  <I className="h-4 w-4" />
                </Toggle>
              );
            })}
          </div>
        </Section>
      )}

      {/* Spacing (selection only) */}
      {t && (
        <>
          <Section label={`Line height · ${(t.lineHeight ?? 1.4).toFixed(2)}`}>
            <Slider
              value={[Math.round((t.lineHeight ?? 1.4) * 100)]}
              min={80} max={300} step={5}
              onValueChange={(v) => apply({ lineHeight: v[0] / 100 })}
            />
          </Section>
          <Section label={`Letter spacing · ${(t.letterSpacing ?? 0).toFixed(1)}px`}>
            <Slider
              value={[t.letterSpacing ?? 0]}
              min={-2} max={20} step={0.5}
              onValueChange={(v) => apply({ letterSpacing: v[0] })}
            />
          </Section>
          <Section label={`Opacity · ${Math.round((t.opacity ?? 1) * 100)}%`}>
            <Slider
              value={[(t.opacity ?? 1) * 100]}
              min={10} max={100} step={1}
              onValueChange={(v) => apply({ opacity: v[0] / 100 })}
            />
          </Section>

          <button
            onClick={deleteSelected}
            className="flex w-full items-center justify-center gap-2 rounded-md border border-destructive/30 bg-destructive/5 py-2 text-xs font-medium text-destructive transition hover:bg-destructive/10"
          >
            <Trash2 className="h-3.5 w-3.5" /> Delete text box
          </button>
        </>
      )}
    </div>
  );
}

function Section({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div className="space-y-1.5">
      <p className="text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">{label}</p>
      {children}
    </div>
  );
}

function Toggle({ active, onClick, title, children }: { active?: boolean; onClick: () => void; title: string; children: React.ReactNode }) {
  return (
    <Hint label={title} side="top">
      <button
        onClick={onClick}
        aria-pressed={!!active}
        className={cn(
          "flex h-8 w-8 items-center justify-center rounded-md border transition active:scale-95",
          active
            ? "border-primary/40 bg-primary/15 text-primary"
            : "border-border bg-background text-muted-foreground hover:bg-muted hover:text-foreground",
        )}
      >
        {children}
      </button>
    </Hint>
  );
}
