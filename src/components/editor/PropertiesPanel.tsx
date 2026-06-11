import type { Tool, Anno, StrokeStyle } from "@/lib/annotation-store";
import { Slider } from "@/components/ui/slider";
import { Input } from "@/components/ui/input";
import { ChevronsUp, ChevronsDown, Trash2, Lock, Unlock, RotateCw, ArrowUpToLine, ArrowDownToLine, Copy, Minus, MoreHorizontal } from "lucide-react";
import { Hint } from "@/components/ui/hint";

const PALETTE = ["#1f2937", "#ef4444", "#f59e0b", "#10b981", "#3b82f6", "#8b5cf6", "#ec4899", "#ffffff"];

function bbox(a: Anno) {
  if (!a) return null;
  if (a.type === "rect" || a.type === "circle") return { x: a.x, y: a.y, w: a.w, h: a.h };
  if (a.type === "line" || a.type === "arrow") return { x: a.x1, y: a.y1, w: a.x2 - a.x1, h: a.y2 - a.y1 };
  if (a.type === "text") return { x: a.x, y: a.y, w: a.width || 120, h: a.fontSize * 1.2 };
  if (a.type === "note") return { x: a.x, y: a.y, w: 28, h: 28 };
  return null;
}

export function PropertiesPanel({
  tool, color, setColor, size, setSize, opacity, setOpacity,
  selected, updateSelected, bringForward, sendBackward, deleteSelected,
  bringFront, sendBottom, duplicateSelected,
}: {
  tool: Tool;
  color: string; setColor: (c: string) => void;
  size: number; setSize: (n: number) => void;
  opacity: number; setOpacity: (n: number) => void;
  selected: Anno | null;
  updateSelected: (patch: Partial<Anno>) => void;
  bringForward: () => void;
  sendBackward: () => void;
  bringFront?: () => void;
  sendBottom?: () => void;
  deleteSelected: () => void;
  duplicateSelected?: () => void;
}) {
  const showText = tool === "text" || selected?.type === "text";
  const tb = selected ? bbox(selected) : null;

  const setBoxField = (key: "x" | "y" | "w" | "h", v: number) => {
    if (!selected) return;
    const t: any = selected;
    if (selected.type === "rect" || selected.type === "circle") {
      updateSelected({ [key]: v } as any);
    } else if (selected.type === "line" || selected.type === "arrow") {
      if (key === "x") updateSelected({ x1: v, x2: v + (t.x2 - t.x1) } as any);
      if (key === "y") updateSelected({ y1: v, y2: v + (t.y2 - t.y1) } as any);
      if (key === "w") updateSelected({ x2: t.x1 + v } as any);
      if (key === "h") updateSelected({ y2: t.y1 + v } as any);
    } else if (selected.type === "text") {
      if (key === "x" || key === "y") updateSelected({ [key]: v } as any);
      if (key === "w") updateSelected({ width: v } as any);
      if (key === "h") updateSelected({ fontSize: Math.max(8, v / 1.2) } as any);
    } else if (selected.type === "note") {
      if (key === "x" || key === "y") updateSelected({ [key]: v } as any);
    }
  };

  return (
    <div className="space-y-5">
      <div>
        <p className="text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">
          {selected ? `Selection · ${selected.type}` : `${tool} properties`}
        </p>
      </div>

      <Section title="Appearance">
        <div className="grid grid-cols-8 gap-1.5">
          {PALETTE.map((c) => (
            <Hint key={c} label={`Color: ${c}`} side="top" sideOffset={5}>
              <button
                onClick={() => { setColor(c); selected && updateSelected({ color: c } as any); }}
                className="h-6 w-6 rounded-md ring-2 ring-transparent hover:ring-border transition"
                style={{ background: c, ...(c === (selected as any)?.color || c === color ? { boxShadow: "0 0 0 2px var(--ring)" } : {}) }}
              />
            </Hint>
          ))}
        </div>
        <Input
          type="color"
          value={(selected as any)?.color || color}
          onChange={(e) => { setColor(e.target.value); selected && updateSelected({ color: e.target.value } as any); }}
          className="mt-2 h-8 w-full p-0.5 cursor-pointer"
        />
        {(selected?.type === "rect" || selected?.type === "circle") && (
          <div className="mt-2 flex items-center justify-between text-xs">
            <span className="text-muted-foreground">Fill</span>
            <div className="flex items-center gap-1">
              <button onClick={() => updateSelected({ fill: undefined } as any)} className={`rounded-md border px-2 py-0.5 ${!(selected as any).fill ? "border-primary text-primary" : "border-border text-muted-foreground"}`}>None</button>
              <input type="color" value={(selected as any).fill || "#ffffff"} onChange={(e) => updateSelected({ fill: e.target.value } as any)} className="h-7 w-7 rounded cursor-pointer" />
            </div>
          </div>
        )}
      </Section>

      {showText ? (
        <>
          <Section title="Font size">
            <Slider value={[(selected as any)?.fontSize ?? 18]} min={10} max={96} step={1}
              onValueChange={(v) => { selected ? updateSelected({ fontSize: v[0] } as any) : setSize(v[0]); }} />
            <p className="mt-1 text-xs text-muted-foreground">{(selected as any)?.fontSize ?? 18}px</p>
          </Section>
          {selected?.type === "text" && (
            <Section title="Weight">
              <div className="flex gap-1">
                {[400, 600, 800].map((w) => (
                  <button key={w} onClick={() => updateSelected({ fontWeight: w } as any)}
                    className={`flex-1 rounded-md border px-2 py-1 text-xs ${((selected as any).fontWeight || 400) === w ? "border-primary text-primary" : "border-border text-muted-foreground"}`}
                    style={{ fontWeight: w }}>{w === 400 ? "Regular" : w === 600 ? "Semi" : "Bold"}</button>
                ))}
              </div>
            </Section>
          )}
        </>
      ) : (
        <Section title="Stroke size">
          <Slider value={[(selected as any)?.size ?? size]} min={1} max={40} step={1}
            onValueChange={(v) => { setSize(v[0]); selected && updateSelected({ size: v[0] } as any); }} />
          <p className="mt-1 text-xs text-muted-foreground">{(selected as any)?.size ?? size}px</p>
        </Section>
      )}

      <Section title="Opacity">
        <Slider value={[((selected as any)?.opacity ?? opacity) * 100]} min={10} max={100} step={5}
          onValueChange={(v) => { setOpacity(v[0] / 100); selected && updateSelected({ opacity: v[0] / 100 } as any); }} />
        <p className="mt-1 text-xs text-muted-foreground">{Math.round(((selected as any)?.opacity ?? opacity) * 100)}%</p>
      </Section>

      {/* Stroke style — applies to shapes & lines */}
      {(selected?.type === "rect" || selected?.type === "circle" || selected?.type === "line" || selected?.type === "arrow") && (
        <Section title="Stroke style">
          <div className="grid grid-cols-3 gap-1.5">
            {(["solid", "dashed", "dotted"] as StrokeStyle[]).map((s) => {
              const active = ((selected as any).strokeStyle || "solid") === s;
              return (
                <Hint key={s} label={`${s} stroke`} side="top">
                  <button
                    onClick={() => updateSelected({ strokeStyle: s } as any)}
                    className={`flex h-9 items-center justify-center gap-1 rounded-md border text-[11px] capitalize transition ${
                      active ? "border-primary bg-primary/10 text-primary" : "border-border bg-background text-muted-foreground hover:bg-muted"
                    }`}
                  >
                    {s === "solid" && <Minus className="h-3.5 w-3.5" />}
                    {s === "dashed" && <span className="font-mono tracking-widest">- -</span>}
                    {s === "dotted" && <MoreHorizontal className="h-3.5 w-3.5" />}
                    {s}
                  </button>
                </Hint>
              );
            })}
          </div>
        </Section>
      )}

      {/* Border radius — only for rectangles */}
      {selected?.type === "rect" && (
        <Section title="Border radius">
          <Slider value={[(selected as any).radius ?? 0]} min={0} max={64} step={1}
            onValueChange={(v) => updateSelected({ radius: v[0] } as any)} />
          <p className="mt-1 text-xs text-muted-foreground">{(selected as any).radius ?? 0}px</p>
        </Section>
      )}

      {selected && tb && (
        <Section title="Transform">
          <div className="grid grid-cols-2 gap-1.5">
            <NumField label="X" value={Math.round(tb.x)} onChange={(v) => setBoxField("x", v)} />
            <NumField label="Y" value={Math.round(tb.y)} onChange={(v) => setBoxField("y", v)} />
            <NumField label="W" value={Math.round(tb.w)} onChange={(v) => setBoxField("w", v)} />
            <NumField label="H" value={Math.round(tb.h)} onChange={(v) => setBoxField("h", v)} />
          </div>
          <div className="mt-2 flex items-center gap-2">
            <RotateCw className="h-3.5 w-3.5 text-muted-foreground" />
            <Slider value={[selected.rotation || 0]} min={-180} max={180} step={1}
              onValueChange={(v) => updateSelected({ rotation: v[0] } as any)} />
            <span className="w-10 text-right text-xs tabular-nums text-muted-foreground">{Math.round(selected.rotation || 0)}°</span>
          </div>
        </Section>
      )}

      {selected && (
        <Section title="Layer">
          <div className="grid grid-cols-2 gap-1.5">
            <SmallBtn onClick={bringFront} icon={ArrowUpToLine} label="Front" />
            <SmallBtn onClick={bringForward} icon={ChevronsUp} label="Forward" />
            <SmallBtn onClick={sendBackward} icon={ChevronsDown} label="Back" />
            <SmallBtn onClick={sendBottom} icon={ArrowDownToLine} label="Bottom" />
          </div>
          <div className="mt-2 grid grid-cols-2 gap-1.5">
            <Hint label={selected.locked ? "Unlock element" : "Lock element"} side="top">
              <button onClick={() => updateSelected({ locked: !selected.locked } as any)} className="flex h-9 w-full items-center justify-center gap-1.5 rounded-md border border-border bg-background px-2 text-xs hover:bg-muted active:scale-[0.97] transition">
                {selected.locked ? <><Unlock className="h-3.5 w-3.5" /> Unlock</> : <><Lock className="h-3.5 w-3.5" /> Lock</>}
              </button>
            </Hint>
            <Hint label="Duplicate selection" side="top">
              <button onClick={duplicateSelected} disabled={!duplicateSelected} className="flex h-9 w-full items-center justify-center gap-1.5 rounded-md border border-border bg-background px-2 text-xs hover:bg-muted disabled:opacity-40 active:scale-[0.97] transition">
                <Copy className="h-3.5 w-3.5" /> Duplicate
              </button>
            </Hint>
          </div>
          <button onClick={deleteSelected} className="mt-1.5 flex h-9 w-full items-center justify-center gap-1.5 rounded-md bg-destructive/10 px-2 text-xs text-destructive hover:bg-destructive/20 active:scale-[0.97] transition">
            <Trash2 className="h-3.5 w-3.5" /> Delete element
          </button>
        </Section>
      )}
    </div>
  );
}

function NumField({ label, value, onChange }: { label: string; value: number; onChange: (n: number) => void }) {
  return (
    <label className="flex items-center gap-1 rounded-md border border-border bg-background px-1.5 py-1">
      <span className="text-[10px] font-medium text-muted-foreground">{label}</span>
      <input type="number" value={value} onChange={(e) => onChange(Number(e.target.value))}
        className="w-full bg-transparent text-xs outline-none tabular-nums" />
    </label>
  );
}

function SmallBtn({ onClick, icon: Icon, label }: { onClick?: () => void; icon: React.ElementType; label: string }) {
  return (
    <Hint label={label} side="top" sideOffset={5}>
      <button onClick={onClick} className="flex w-full items-center justify-center gap-1 rounded-md border border-border bg-background px-2 py-1.5 text-xs hover:bg-muted disabled:opacity-30 transition" disabled={!onClick}>
        <Icon className="h-3.5 w-3.5" /> {label}
      </button>
    </Hint>
  );
}

function Section({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <div>
      <p className="mb-2 text-[11px] font-medium uppercase tracking-wider text-muted-foreground">{title}</p>
      {children}
    </div>
  );
}
