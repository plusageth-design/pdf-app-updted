import { useState } from "react";
import {
  MousePointer2, Pen, Highlighter, Eraser, Square, Circle, ArrowRight, Minus, Type, StickyNote,
  Undo2, Redo2, ZoomIn, ZoomOut, ChevronLeft, ChevronRight, Maximize2,
  Bookmark, Grid3x3, Bold, Italic, Underline, Strikethrough, AlignLeft, AlignCenter, AlignRight, AlignJustify,
  Copy, Scissors, Clipboard, Image as ImageIcon, Link2, MessageSquare,
  ArrowUpToLine, ArrowDownToLine, ChevronsUp, ChevronsDown, Lock, Unlock, Group, Ungroup,
  AlignStartVertical, AlignCenterVertical, AlignEndVertical, AlignStartHorizontal, AlignCenterHorizontal, AlignEndHorizontal,
  RotateCw, FlipHorizontal, FlipVertical, Map as MapIcon, PanelLeft, PanelRight, Trash2,
  Columns2, Maximize, Minimize, Sparkles,
} from "lucide-react";
import type { Tool, Anno, TextAnno } from "@/lib/annotation-store";
import { cn } from "@/lib/utils";
import { Slider } from "@/components/ui/slider";
import { Input } from "@/components/ui/input";
import { ExportDropdown } from "./ExportDropdown";
import { SaveButton, type SaveState } from "./SaveButton";
import { toast } from "sonner";

type RibbonTab = "home" | "insert" | "draw" | "shapes" | "arrange" | "view";

const TABS: { key: RibbonTab; label: string }[] = [
  { key: "home", label: "Home" },
  { key: "insert", label: "Insert" },
  { key: "draw", label: "Draw" },
  { key: "shapes", label: "Shapes" },
  { key: "arrange", label: "Arrange" },
  { key: "view", label: "View" },
];

const PALETTE = ["#1f2937", "#ef4444", "#f59e0b", "#10b981", "#3b82f6", "#8b5cf6", "#ec4899", "#ffffff"];
const FONT_FAMILIES = ["Inter", "Arial", "Helvetica", "Times New Roman", "Georgia", "Courier New", "Monaco"];

export type PowerRibbonProps = {
  tool: Tool; setTool: (t: Tool) => void;
  onUndo: () => void; onRedo: () => void; canUndo: boolean; canRedo: boolean;
  zoom: number; setZoom: (z: number) => void;
  page: number; pageCount: number; setPage: (p: number) => void;
  focusMode: boolean; toggleFocus: () => void;
  splitView: boolean; toggleSplit: () => void;
  snap: boolean; toggleSnap: () => void;
  onBookmark: () => void; onSave: () => void;
  onExport: (fileName: string) => Promise<void> | void;
  saveState?: SaveState;
  docName: string;
  shareUrl?: string;
  // Style globals
  color: string; setColor: (c: string) => void;
  size: number; setSize: (n: number) => void;
  opacity: number; setOpacity: (n: number) => void;
  // Selection-aware
  selected: Anno | null;
  updateSelected: (patch: Partial<Anno>) => void;
  duplicateSelected: () => void;
  deleteSelected: () => void;
  bringForward: () => void;
  sendBackward: () => void;
  bringFront: () => void;
  sendBottom: () => void;
  // Layout toggles
  miniMapVisible: boolean; toggleMiniMap: () => void;
  rightPanelOpen: boolean; toggleRightPanel: () => void;
  leftCollapsed: boolean; toggleLeft: () => void;
  // Power mode
  onExitPowerMode: () => void;
};

export function PowerRibbon(props: PowerRibbonProps) {
  const [tab, setTab] = useState<RibbonTab>("home");

  return (
    <div className="flex w-full min-w-0 flex-col border-b border-border bg-card/70 backdrop-blur animate-fade-in">
      {/* Tab strip */}
      <div className="flex w-full min-w-0 items-center gap-2 border-b border-border px-2 py-1.5">
        <div className="flex min-w-0 flex-1 items-center overflow-x-auto overflow-y-hidden whitespace-nowrap [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
          {TABS.map((t) => (
            <button
              key={t.key}
              onClick={() => setTab(t.key)}
              className={cn(
                "relative h-9 shrink-0 px-3 text-xs font-medium tracking-wide uppercase transition-colors",
                tab === t.key ? "text-primary" : "text-muted-foreground hover:text-foreground",
              )}
            >
              {t.label}
              {tab === t.key && <span className="absolute inset-x-2 -bottom-px h-0.5 rounded-full bg-primary" />}
            </button>
          ))}
        </div>
        <div className="flex shrink-0 items-center gap-1.5">
          <SaveButton state={props.saveState ?? "idle"} onClick={props.onSave} />
          <ExportDropdown
            defaultName={props.docName}
            onExportPdf={(fn) => props.onExport(fn)}
            shareUrl={props.shareUrl}
          />
          <button
            onClick={props.onExitPowerMode}
            title="Exit Advanced Editor"
            className="ml-1 hidden h-8 items-center gap-1 rounded-md border border-border px-2 text-[11px] text-muted-foreground hover:bg-muted hover:text-foreground transition active:scale-[0.97] sm:inline-flex"
          >
            <Sparkles className="h-3.5 w-3.5" /> Power
          </button>
          <button
            onClick={props.onExitPowerMode}
            title="Exit Advanced Editor"
            aria-label="Exit Advanced Editor"
            className="ml-1 inline-flex h-8 w-8 items-center justify-center rounded-md border border-border text-muted-foreground hover:bg-muted hover:text-foreground transition active:scale-[0.97] sm:hidden"
          >
            <Sparkles className="h-3.5 w-3.5" />
          </button>
        </div>
      </div>

      {/* Ribbon body */}
      <div className="flex h-[88px] w-full min-w-0 items-stretch gap-0 overflow-x-auto overflow-y-hidden px-2 py-1.5 animate-fade-in [scrollbar-width:thin] [&::-webkit-scrollbar]:h-1.5 [&::-webkit-scrollbar-thumb]:rounded-full [&::-webkit-scrollbar-thumb]:bg-border" key={tab}>
        {tab === "home" && <HomeTab {...props} />}
        {tab === "insert" && <InsertTab {...props} />}
        {tab === "draw" && <DrawTab {...props} />}
        {tab === "shapes" && <ShapesTab {...props} />}
        {tab === "arrange" && <ArrangeTab {...props} />}
        {tab === "view" && <ViewTab {...props} />}
      </div>
    </div>
  );
}

/* ============================== TAB BODIES ============================== */

function HomeTab(p: PowerRibbonProps) {
  const t = p.selected?.type === "text" ? (p.selected as TextAnno) : null;
  return (
    <>
      {/* Font group */}
      <RGroup label="Font">
        <div className="flex items-center gap-1">
          <select
            value={(t as any)?.fontFamily || "Inter"}
            onChange={(e) => t && p.updateSelected({ fontFamily: e.target.value } as any)}
            disabled={!t}
            className="h-8 w-32 rounded-md border border-border bg-background px-2 text-xs disabled:opacity-50"
          >
            {FONT_FAMILIES.map((f) => <option key={f} value={f}>{f}</option>)}
          </select>
          <Input
            type="number"
            value={t?.fontSize ?? 16}
            min={6} max={144}
            onChange={(e) => t && p.updateSelected({ fontSize: Number(e.target.value) } as any)}
            disabled={!t}
            className="h-8 w-14 px-1 text-center text-xs"
          />
          <RibbonBtn icon={ZoomIn} label="A+" onClick={() => t && p.updateSelected({ fontSize: Math.min(144, (t.fontSize || 16) + 2) } as any)} disabled={!t} compact />
          <RibbonBtn icon={ZoomOut} label="A-" onClick={() => t && p.updateSelected({ fontSize: Math.max(6, (t.fontSize || 16) - 2) } as any)} disabled={!t} compact />
        </div>
        <div className="flex items-center gap-0.5">
          <RibbonBtn icon={Bold} label="Bold" onClick={() => t && p.updateSelected({ fontWeight: (t.fontWeight ?? 400) >= 600 ? 400 : 700 } as any)} active={(t?.fontWeight ?? 400) >= 600} disabled={!t} compact />
          <RibbonBtn icon={Italic} label="Italic" onClick={() => t && p.updateSelected({ fontStyle: (t as any).fontStyle === "italic" ? "normal" : "italic" } as any)} active={(t as any)?.fontStyle === "italic"} disabled={!t} compact />
          <RibbonBtn icon={Underline} label="Underline" onClick={() => t && p.updateSelected({ textDecoration: (t as any).textDecoration === "underline" ? "none" : "underline" } as any)} active={(t as any)?.textDecoration === "underline"} disabled={!t} compact />
          <RibbonBtn icon={Strikethrough} label="Strikethrough" onClick={() => t && p.updateSelected({ textDecoration: (t as any).textDecoration === "line-through" ? "none" : "line-through" } as any)} active={(t as any)?.textDecoration === "line-through"} disabled={!t} compact />
          <ColorSwatch value={p.color} onChange={(c) => { p.setColor(c); if (p.selected) p.updateSelected({ color: c } as any); }} title="Text color" />
        </div>
      </RGroup>

      <Divider />

      {/* Paragraph */}
      <RGroup label="Paragraph">
        <div className="flex items-center gap-0.5">
          <RibbonBtn icon={AlignLeft} label="Align left" onClick={() => t && p.updateSelected({ textAlign: "left" } as any)} active={(t as any)?.textAlign === "left"} disabled={!t} compact />
          <RibbonBtn icon={AlignCenter} label="Align center" onClick={() => t && p.updateSelected({ textAlign: "center" } as any)} active={(t as any)?.textAlign === "center"} disabled={!t} compact />
          <RibbonBtn icon={AlignRight} label="Align right" onClick={() => t && p.updateSelected({ textAlign: "right" } as any)} active={(t as any)?.textAlign === "right"} disabled={!t} compact />
          <RibbonBtn icon={AlignJustify} label="Justify" onClick={() => t && p.updateSelected({ textAlign: "justify" } as any)} active={(t as any)?.textAlign === "justify"} disabled={!t} compact />
        </div>
        <div className="flex items-center gap-1.5">
          <span className="text-[10px] text-muted-foreground">Line</span>
          <select
            value={(t as any)?.lineHeight ?? 1.4}
            onChange={(e) => t && p.updateSelected({ lineHeight: Number(e.target.value) } as any)}
            disabled={!t}
            className="h-7 rounded-md border border-border bg-background px-1 text-xs disabled:opacity-50"
          >
            {[1, 1.15, 1.5, 2].map((n) => <option key={n} value={n}>{n}</option>)}
          </select>
        </div>
      </RGroup>

      <Divider />

      {/* Clipboard */}
      <RGroup label="Clipboard">
        <div className="flex items-center gap-0.5">
          <RibbonBtn icon={Copy} label="Duplicate" onClick={p.duplicateSelected} disabled={!p.selected} />
          <RibbonBtn icon={Scissors} label="Delete" onClick={p.deleteSelected} disabled={!p.selected} />
          <RibbonBtn icon={Clipboard} label="Paste" onClick={() => toast.message("Use Ctrl+V on the canvas")} />
        </div>
        <div className="flex items-center gap-0.5">
          <RibbonBtn icon={Undo2} label="Undo" onClick={p.onUndo} disabled={!p.canUndo} compact />
          <RibbonBtn icon={Redo2} label="Redo" onClick={p.onRedo} disabled={!p.canRedo} compact />
        </div>
      </RGroup>
    </>
  );
}

function InsertTab(p: PowerRibbonProps) {
  return (
    <>
      <RGroup label="Elements">
        <div className="flex items-center gap-0.5">
          <RibbonBtn icon={Type} label="Text Box" onClick={() => p.setTool("text")} active={p.tool === "text"} />
          <RibbonBtn icon={StickyNote} label="Sticky Note" onClick={() => p.setTool("note")} active={p.tool === "note"} />
          <RibbonBtn icon={MessageSquare} label="Comment" onClick={() => { p.setTool("note"); toast.message("Click on the page to drop a comment"); }} />
        </div>
      </RGroup>
      <Divider />
      <RGroup label="Media">
        <div className="flex items-center gap-0.5">
          <RibbonBtn icon={ImageIcon} label="Insert Image (coming soon)" onClick={() => toast.message("Image insert is coming soon")} />
        </div>
      </RGroup>
      <Divider />
      <RGroup label="Links">
        <div className="flex items-center gap-0.5">
          <RibbonBtn icon={Link2} label="Hyperlink (coming soon)" onClick={() => toast.message("Hyperlinks are coming soon")} />
          <RibbonBtn icon={Bookmark} label="Bookmark page" onClick={p.onBookmark} />
        </div>
      </RGroup>
    </>
  );
}

function DrawTab(p: PowerRibbonProps) {
  return (
    <>
      <RGroup label="Tools">
        <div className="flex items-center gap-0.5">
          <RibbonBtn icon={MousePointer2} label="Select" onClick={() => p.setTool("select")} active={p.tool === "select"} />
          <RibbonBtn icon={Pen} label="Pen" onClick={() => p.setTool("pen")} active={p.tool === "pen"} />
          <RibbonBtn icon={Highlighter} label="Highlighter" onClick={() => p.setTool("highlighter")} active={p.tool === "highlighter"} />
          <RibbonBtn icon={Eraser} label="Eraser" onClick={() => p.setTool("eraser")} active={p.tool === "eraser"} />
        </div>
      </RGroup>
      <Divider />
      <RGroup label="Stroke">
        <div className="flex w-44 items-center gap-2">
          <span className="text-[10px] text-muted-foreground w-8">Size</span>
          <Slider value={[p.size]} min={1} max={20} step={1} onValueChange={(v) => p.setSize(v[0])} />
          <span className="w-6 text-right text-[10px] tabular-nums text-muted-foreground">{p.size}</span>
        </div>
        <div className="flex w-44 items-center gap-2">
          <span className="text-[10px] text-muted-foreground w-8">Opac</span>
          <Slider value={[p.opacity * 100]} min={10} max={100} step={5} onValueChange={(v) => p.setOpacity(v[0] / 100)} />
          <span className="w-9 text-right text-[10px] tabular-nums text-muted-foreground">{Math.round(p.opacity * 100)}%</span>
        </div>
      </RGroup>
      <Divider />
      <RGroup label="Color">
        <Palette value={p.color} onChange={p.setColor} />
      </RGroup>
    </>
  );
}

function ShapesTab(p: PowerRibbonProps) {
  return (
    <>
      <RGroup label="Basic Shapes">
        <div className="flex items-center gap-0.5">
          <RibbonBtn icon={Square} label="Rectangle" onClick={() => p.setTool("rect")} active={p.tool === "rect"} />
          <RibbonBtn icon={Circle} label="Ellipse" onClick={() => p.setTool("circle")} active={p.tool === "circle"} />
          <RibbonBtn icon={Minus} label="Line" onClick={() => p.setTool("line")} active={p.tool === "line"} />
          <RibbonBtn icon={ArrowRight} label="Arrow" onClick={() => p.setTool("arrow")} active={p.tool === "arrow"} />
        </div>
      </RGroup>
      <Divider />
      <RGroup label="Style">
        <Palette value={p.color} onChange={(c) => { p.setColor(c); if (p.selected) p.updateSelected({ color: c } as any); }} />
        <div className="flex w-40 items-center gap-2">
          <span className="text-[10px] text-muted-foreground w-10">Border</span>
          <Slider value={[p.size]} min={1} max={12} step={1} onValueChange={(v) => p.setSize(v[0])} />
          <span className="w-5 text-right text-[10px] tabular-nums text-muted-foreground">{p.size}</span>
        </div>
      </RGroup>
      <Divider />
      <RGroup label="Transform">
        <div className="flex items-center gap-0.5">
          <RibbonBtn icon={RotateCw} label="Rotate 15°" onClick={() => {
            if (!p.selected) return;
            const r = ((p.selected as any).rotation || 0) + 15;
            p.updateSelected({ rotation: r % 360 } as any);
          }} disabled={!p.selected} />
          <RibbonBtn icon={FlipHorizontal} label="Flip H (coming soon)" onClick={() => toast.message("Flip is coming soon")} disabled={!p.selected} />
          <RibbonBtn icon={FlipVertical} label="Flip V (coming soon)" onClick={() => toast.message("Flip is coming soon")} disabled={!p.selected} />
        </div>
      </RGroup>
    </>
  );
}

function ArrangeTab(p: PowerRibbonProps) {
  return (
    <>
      <RGroup label="Layering">
        <div className="flex items-center gap-0.5">
          <RibbonBtn icon={ChevronsUp} label="Bring forward" onClick={p.bringForward} disabled={!p.selected} />
          <RibbonBtn icon={ChevronsDown} label="Send backward" onClick={p.sendBackward} disabled={!p.selected} />
          <RibbonBtn icon={ArrowUpToLine} label="Bring to front" onClick={p.bringFront} disabled={!p.selected} />
          <RibbonBtn icon={ArrowDownToLine} label="Send to back" onClick={p.sendBottom} disabled={!p.selected} />
        </div>
      </RGroup>
      <Divider />
      <RGroup label="Align">
        <div className="flex items-center gap-0.5">
          <RibbonBtn icon={AlignStartVertical} label="Align left" onClick={() => toast.message("Multi-select align is coming soon")} disabled={!p.selected} compact />
          <RibbonBtn icon={AlignCenterVertical} label="Align center" onClick={() => toast.message("Multi-select align is coming soon")} disabled={!p.selected} compact />
          <RibbonBtn icon={AlignEndVertical} label="Align right" onClick={() => toast.message("Multi-select align is coming soon")} disabled={!p.selected} compact />
          <RibbonBtn icon={AlignStartHorizontal} label="Align top" onClick={() => toast.message("Multi-select align is coming soon")} disabled={!p.selected} compact />
          <RibbonBtn icon={AlignCenterHorizontal} label="Align middle" onClick={() => toast.message("Multi-select align is coming soon")} disabled={!p.selected} compact />
          <RibbonBtn icon={AlignEndHorizontal} label="Align bottom" onClick={() => toast.message("Multi-select align is coming soon")} disabled={!p.selected} compact />
        </div>
      </RGroup>
      <Divider />
      <RGroup label="Group">
        <div className="flex items-center gap-0.5">
          <RibbonBtn icon={Group} label="Group (coming soon)" onClick={() => toast.message("Grouping is coming soon")} disabled={!p.selected} />
          <RibbonBtn icon={Ungroup} label="Ungroup" onClick={() => toast.message("Grouping is coming soon")} disabled={!p.selected} />
          <RibbonBtn
            icon={(p.selected as any)?.locked ? Unlock : Lock}
            label={(p.selected as any)?.locked ? "Unlock" : "Lock"}
            onClick={() => p.selected && p.updateSelected({ locked: !(p.selected as any).locked } as any)}
            disabled={!p.selected}
          />
          <RibbonBtn icon={Trash2} label="Delete" onClick={p.deleteSelected} disabled={!p.selected} />
        </div>
      </RGroup>
      <Divider />
      <RGroup label="Grid">
        <div className="flex items-center gap-0.5">
          <RibbonBtn icon={Grid3x3} label="Snap to grid" onClick={p.toggleSnap} active={p.snap} />
        </div>
      </RGroup>
    </>
  );
}

function ViewTab(p: PowerRibbonProps) {
  return (
    <>
      <RGroup label="Zoom">
        <div className="flex items-center gap-0.5">
          <RibbonBtn icon={ZoomOut} label="Zoom out" onClick={() => p.setZoom(Math.max(0.4, +(p.zoom - 0.1).toFixed(2)))} compact />
          <div className="flex w-36 items-center gap-2 px-1">
            <Slider value={[p.zoom * 100]} min={40} max={300} step={10} onValueChange={(v) => p.setZoom(v[0] / 100)} />
            <span className="w-9 text-right text-[10px] tabular-nums text-muted-foreground">{Math.round(p.zoom * 100)}%</span>
          </div>
          <RibbonBtn icon={ZoomIn} label="Zoom in" onClick={() => p.setZoom(Math.min(3, +(p.zoom + 0.1).toFixed(2)))} compact />
        </div>
        <div className="flex items-center gap-0.5">
          <button onClick={() => p.setZoom(1)} className="h-7 rounded-md border border-border px-2 text-[11px] hover:bg-muted">100%</button>
          <button onClick={() => p.setZoom(1.5)} className="h-7 rounded-md border border-border px-2 text-[11px] hover:bg-muted">Fit width</button>
          <button onClick={() => p.setZoom(0.8)} className="h-7 rounded-md border border-border px-2 text-[11px] hover:bg-muted">Fit page</button>
        </div>
      </RGroup>
      <Divider />
      <RGroup label="Navigation">
        <div className="flex items-center gap-1">
          <RibbonBtn icon={ChevronLeft} label="Previous page" onClick={() => p.setPage(Math.max(1, p.page - 1))} disabled={p.page <= 1} compact />
          <Input
            type="number"
            value={p.page}
            onChange={(e) => { const n = Number(e.target.value); if (n >= 1 && n <= p.pageCount) p.setPage(n); }}
            className="h-8 w-14 px-1 text-center text-xs"
          />
          <span className="text-[11px] text-muted-foreground">/ {p.pageCount || "—"}</span>
          <RibbonBtn icon={ChevronRight} label="Next page" onClick={() => p.setPage(Math.min(p.pageCount, p.page + 1))} disabled={p.page >= p.pageCount} compact />
        </div>
      </RGroup>
      <Divider />
      <RGroup label="Layout">
        <div className="flex items-center gap-0.5">
          <RibbonBtn icon={PanelLeft} label="Left sidebar" onClick={p.toggleLeft} active={!p.leftCollapsed} />
          <RibbonBtn icon={PanelRight} label="Right panel" onClick={p.toggleRightPanel} active={p.rightPanelOpen} />
          <RibbonBtn icon={MapIcon} label="Mini-map" onClick={p.toggleMiniMap} active={p.miniMapVisible} />
          <RibbonBtn icon={Columns2} label="Split view" onClick={p.toggleSplit} active={p.splitView} />
          <RibbonBtn icon={p.focusMode ? Minimize : Maximize} label="Focus mode" onClick={p.toggleFocus} active={p.focusMode} />
        </div>
      </RGroup>
    </>
  );
}

/* ============================== ATOMS ============================== */

function RGroup({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div className="flex h-full shrink-0 flex-col items-stretch justify-between px-2 py-0.5">
      <div className="flex flex-1 items-center gap-2">{children}</div>
      <div className="mt-0.5 text-center text-[9px] uppercase tracking-wider text-muted-foreground/80">{label}</div>
    </div>
  );
}

function Divider() {
  return <div className="my-1 w-px self-stretch bg-border/70" />;
}

function RibbonBtn({
  icon: Icon, label, onClick, active, disabled, compact,
}: {
  icon: React.ElementType; label: string; onClick: () => void;
  active?: boolean; disabled?: boolean; compact?: boolean;
}) {
  return (
    <button
      onClick={onClick}
      disabled={disabled}
      title={label}
      className={cn(
        "flex items-center justify-center rounded-md transition active:scale-[0.97]",
        compact ? "h-8 w-8" : "h-9 w-9",
        active ? "bg-primary/15 text-primary ring-1 ring-primary/30" : "text-muted-foreground hover:bg-muted hover:text-foreground",
        "disabled:opacity-30 disabled:hover:bg-transparent disabled:active:scale-100",
      )}
    >
      <Icon className="h-4 w-4" />
    </button>
  );
}

function ColorSwatch({ value, onChange, title }: { value: string; onChange: (c: string) => void; title: string }) {
  return (
    <label title={title} className="relative flex h-8 w-8 cursor-pointer items-center justify-center rounded-md border border-border hover:bg-muted">
      <span className="h-4 w-4 rounded" style={{ backgroundColor: value }} />
      <input type="color" value={value} onChange={(e) => onChange(e.target.value)} className="absolute inset-0 cursor-pointer opacity-0" />
    </label>
  );
}

function Palette({ value, onChange }: { value: string; onChange: (c: string) => void }) {
  return (
    <div className="flex items-center gap-1">
      {PALETTE.map((c) => (
        <button
          key={c}
          onClick={() => onChange(c)}
          title={c}
          className={cn(
            "h-5 w-5 rounded-full border transition",
            value === c ? "ring-2 ring-primary ring-offset-1 ring-offset-background" : "border-border hover:scale-110",
          )}
          style={{ backgroundColor: c }}
        />
      ))}
      <ColorSwatch value={value} onChange={onChange} title="Custom color" />
    </div>
  );
}
