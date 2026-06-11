/**
 * Floating text format toolbar — pinned above the active text annotation.
 *
 * Two control surfaces:
 *  - Inline (only useful while editing): bold / italic / underline / strike
 *    via document.execCommand on the focused contentEditable.
 *  - Block-level (works whether editing or just selected): font family, size,
 *    color, background, alignment, line height, lists, etc. — those write to
 *    the annotation store.
 */
import { useEffect, useMemo, useRef, useState } from "react";
import {
  Bold, Italic, Underline as UnderlineIcon, Strikethrough,
  AlignLeft, AlignCenter, AlignRight, AlignJustify,
  List, ListOrdered, Type as TypeIcon, ChevronDown, Palette, Highlighter,
} from "lucide-react";
import type { TextAnno, TextAlign } from "@/lib/annotation-store";
import { FONT_FAMILIES, findFontByFamily } from "@/lib/text-fonts";
import { cn } from "@/lib/utils";

export function TextFormatToolbar({
  anno, editing, container, onUpdate,
}: {
  anno: TextAnno;
  editing: boolean;
  container: HTMLElement | null;
  onUpdate: (patch: Partial<TextAnno>) => void;
}) {
  // Position relative to the annotation's bounding box on screen.
  const [pos, setPos] = useState<{ left: number; top: number } | null>(null);

  useEffect(() => {
    if (!container) return;
    const update = () => {
      const node = container.querySelector(`[data-text-id="${anno.id}"]`) as HTMLElement | null;
      if (!node) { setPos(null); return; }
      const r = node.getBoundingClientRect();
      // Position above the box; the toolbar uses fixed positioning relative to the viewport.
      setPos({ left: r.left + r.width / 2, top: Math.max(8, r.top - 50) });
    };
    update();
    const ro = new ResizeObserver(update);
    ro.observe(container);
    window.addEventListener("scroll", update, true);
    window.addEventListener("resize", update);
    const id = window.setInterval(update, 200); // catches transform/zoom changes cheaply
    return () => {
      ro.disconnect();
      window.removeEventListener("scroll", update, true);
      window.removeEventListener("resize", update);
      window.clearInterval(id);
    };
  }, [container, anno.id]);

  if (!pos) return null;

  const exec = (cmd: string, value?: string) => {
    // Run inside the editing element so the change targets selected text.
    const editor = document.querySelector(`[data-text-id="${anno.id}"] [contenteditable="true"]`) as HTMLElement | null;
    if (editor) editor.focus();
    document.execCommand(cmd, false, value);
  };

  const applyToggle = (key: "italic" | "underline" | "strike", cmd: string) => {
    if (editing) exec(cmd);
    else onUpdate({ [key]: !anno[key] } as any);
  };

  const setBoldLike = () => {
    if (editing) exec("bold");
    else {
      const w = (anno.fontWeight || 400) >= 600 ? 400 : 700;
      onUpdate({ fontWeight: w });
    }
  };

  const font = findFontByFamily(anno.fontFamily);

  return (
    <div
      role="toolbar"
      aria-label="Text formatting"
      onPointerDown={(e) => {
        // Prevent the click from collapsing the editor's selection / blurring it.
        e.preventDefault();
        e.stopPropagation();
      }}
      onMouseDown={(e) => e.preventDefault()}
      className="fixed z-[60] -translate-x-1/2 flex max-w-[calc(100vw-1rem)] items-center gap-0.5 overflow-x-auto whitespace-nowrap rounded-xl border border-border bg-popover/95 px-1.5 py-1 text-xs shadow-2xl backdrop-blur animate-fade-in [scrollbar-width:none] [&::-webkit-scrollbar]:hidden"
      style={{ left: pos.left, top: pos.top }}
    >
      {/* Font family */}
      <FontPicker value={anno.fontFamily} onChange={(family) => onUpdate({ fontFamily: family })} label={font.label} />

      {/* Font size */}
      <SizePicker value={anno.fontSize} onChange={(n) => onUpdate({ fontSize: n })} />

      <Sep />

      <ToolbarBtn label="Bold" active={editing ? false : (anno.fontWeight || 400) >= 600} onClick={setBoldLike}>
        <Bold className="h-3.5 w-3.5" />
      </ToolbarBtn>
      <ToolbarBtn label="Italic" active={!editing && !!anno.italic} onClick={() => applyToggle("italic", "italic")}>
        <Italic className="h-3.5 w-3.5" />
      </ToolbarBtn>
      <ToolbarBtn label="Underline" active={!editing && !!anno.underline} onClick={() => applyToggle("underline", "underline")}>
        <UnderlineIcon className="h-3.5 w-3.5" />
      </ToolbarBtn>
      <ToolbarBtn label="Strikethrough" active={!editing && !!anno.strike} onClick={() => applyToggle("strike", "strikeThrough")}>
        <Strikethrough className="h-3.5 w-3.5" />
      </ToolbarBtn>

      <Sep />

      {/* Color (text) */}
      <ColorBtn
        label="Text color"
        icon={<Palette className="h-3.5 w-3.5" />}
        value={anno.color}
        onChange={(c) => { if (editing) exec("foreColor", c); onUpdate({ color: c }); }}
      />
      {/* Background highlight */}
      <ColorBtn
        label="Highlight"
        icon={<Highlighter className="h-3.5 w-3.5" />}
        value={anno.bg || "#fff59d"}
        clearable
        onChange={(c) => onUpdate({ bg: c })}
        onClear={() => onUpdate({ bg: undefined })}
      />

      <Sep />

      {/* Alignment */}
      {(["left", "center", "right", "justify"] as TextAlign[]).map((a) => {
        const I = a === "left" ? AlignLeft : a === "center" ? AlignCenter : a === "right" ? AlignRight : AlignJustify;
        return (
          <ToolbarBtn key={a} label={`Align ${a}`} active={(anno.align || "left") === a} onClick={() => onUpdate({ align: a })}>
            <I className="h-3.5 w-3.5" />
          </ToolbarBtn>
        );
      })}

      <Sep />

      {/* Lists */}
      <ToolbarBtn label="Bulleted list" active={anno.list === "bullet"} onClick={() => onUpdate({ list: anno.list === "bullet" ? "none" : "bullet" })}>
        <List className="h-3.5 w-3.5" />
      </ToolbarBtn>
      <ToolbarBtn label="Numbered list" active={anno.list === "number"} onClick={() => onUpdate({ list: anno.list === "number" ? "none" : "number" })}>
        <ListOrdered className="h-3.5 w-3.5" />
      </ToolbarBtn>
    </div>
  );
}

// ----- Subcomponents -----

function ToolbarBtn({ children, label, onClick, active }: { children: React.ReactNode; label: string; onClick: () => void; active?: boolean }) {
  return (
    <button
      title={label}
      aria-label={label}
      aria-pressed={!!active}
      onClick={onClick}
      onPointerDown={(e) => e.stopPropagation()}
      className={cn(
        "flex h-7 w-7 shrink-0 items-center justify-center rounded-md transition active:scale-95",
        active ? "bg-primary/15 text-primary" : "text-muted-foreground hover:bg-muted hover:text-foreground",
      )}
    >
      {children}
    </button>
  );
}

function Sep() { return <span className="mx-0.5 h-5 w-px shrink-0 bg-border" />; }

function FontPicker({ value, onChange, label }: { value?: string; onChange: (family: string) => void; label: string }) {
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (!open) return;
    const close = (e: MouseEvent) => { if (!ref.current?.contains(e.target as Node)) setOpen(false); };
    document.addEventListener("mousedown", close);
    return () => document.removeEventListener("mousedown", close);
  }, [open]);

  return (
    <div ref={ref} className="relative">
      <button
        onClick={() => setOpen((v) => !v)}
        onPointerDown={(e) => e.stopPropagation()}
        className="flex h-7 shrink-0 items-center gap-1 rounded-md px-2 text-muted-foreground hover:bg-muted hover:text-foreground"
        title="Font family"
      >
        <TypeIcon className="h-3.5 w-3.5" />
        <span className="hidden max-w-[7rem] truncate sm:inline">{label}</span>
        <ChevronDown className="h-3 w-3 opacity-60" />
      </button>
      {open && (
        <div className="absolute left-0 top-full z-[70] mt-1 max-h-72 w-56 overflow-auto rounded-lg border border-border bg-popover p-1 shadow-2xl"
          onPointerDown={(e) => e.stopPropagation()}>
          {FONT_FAMILIES.map((f) => {
            const active = value === f.family;
            return (
              <button
                key={f.label}
                onClick={() => { onChange(f.family); setOpen(false); }}
                className={cn(
                  "flex w-full items-center justify-between rounded-md px-2 py-1.5 text-left text-sm",
                  active ? "bg-primary/10 text-primary" : "text-foreground hover:bg-muted",
                )}
                style={{ fontFamily: f.family }}
              >
                <span>{f.label}</span>
                <span className="text-[10px] uppercase tracking-wider text-muted-foreground">{f.category}</span>
              </button>
            );
          })}
        </div>
      )}
    </div>
  );
}

const SIZES = [10, 12, 14, 16, 18, 20, 24, 28, 32, 36, 48, 64, 72, 96];
function SizePicker({ value, onChange }: { value: number; onChange: (n: number) => void }) {
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (!open) return;
    const close = (e: MouseEvent) => { if (!ref.current?.contains(e.target as Node)) setOpen(false); };
    document.addEventListener("mousedown", close);
    return () => document.removeEventListener("mousedown", close);
  }, [open]);

  return (
    <div ref={ref} className="relative flex items-center">
      <input
        type="number"
        value={Math.round(value)}
        min={6}
        max={200}
        onChange={(e) => onChange(Math.max(6, Math.min(200, Number(e.target.value) || value)))}
        onPointerDown={(e) => e.stopPropagation()}
        className="h-7 w-12 rounded-l-md border border-r-0 border-border bg-background px-1.5 text-center text-xs outline-none focus:ring-1 focus:ring-ring"
      />
      <button
        onClick={() => setOpen((v) => !v)}
        onPointerDown={(e) => e.stopPropagation()}
        className="flex h-7 items-center rounded-r-md border border-border bg-background px-1 text-muted-foreground hover:bg-muted"
      >
        <ChevronDown className="h-3 w-3" />
      </button>
      {open && (
        <div className="absolute left-0 top-full z-[70] mt-1 max-h-60 w-20 overflow-auto rounded-md border border-border bg-popover p-1 shadow-2xl"
          onPointerDown={(e) => e.stopPropagation()}>
          {SIZES.map((s) => (
            <button
              key={s}
              onClick={() => { onChange(s); setOpen(false); }}
              className={cn("block w-full rounded px-2 py-1 text-left text-xs hover:bg-muted",
                Math.round(value) === s && "bg-primary/10 text-primary")}
            >{s}</button>
          ))}
        </div>
      )}
    </div>
  );
}

function ColorBtn({ value, onChange, onClear, clearable, label, icon }: {
  value: string; onChange: (c: string) => void; onClear?: () => void; clearable?: boolean; label: string; icon: React.ReactNode;
}) {
  return (
    <label className="relative flex h-7 shrink-0 cursor-pointer items-center gap-0.5 rounded-md px-1.5 text-muted-foreground hover:bg-muted hover:text-foreground" title={label}>
      {icon}
      <span className="block h-3 w-3 rounded-sm border border-border" style={{ background: value }} />
      <input
        type="color"
        value={value}
        onChange={(e) => onChange(e.target.value)}
        onPointerDown={(e) => e.stopPropagation()}
        className="absolute inset-0 h-full w-full cursor-pointer opacity-0"
      />
      {clearable && onClear && (
        <button
          onClick={(e) => { e.preventDefault(); e.stopPropagation(); onClear(); }}
          onPointerDown={(e) => e.stopPropagation()}
          className="ml-0.5 text-[10px] text-muted-foreground hover:text-foreground"
          title="Clear"
        >×</button>
      )}
    </label>
  );
}
