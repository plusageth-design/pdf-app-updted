import { useState, useRef, useEffect } from "react";
import {
  MousePointer2, Pen, Highlighter, Eraser, Square, Circle, ArrowRight, Minus, Type, StickyNote,
  Undo2, Redo2, ZoomIn, ZoomOut, ChevronLeft, ChevronRight, Maximize2, Columns2,
  Bookmark, Grid3x3, TextCursor, Image as ImageIcon, FileSignature, Stamp,
  Settings2, Copy, Trash2, SplitSquareHorizontal, Merge, FileKey, ShieldOff,
  Sparkles, FileText, FileImage, Replace, Search, Grid, LayoutList,
  Bold, Italic, ArrowUp, ArrowDown,
  Underline, Pencil, Brush, Mic, Smile, Layers, BoxSelect, Palette,
  Strikethrough, AlignLeft, AlignCenter, AlignRight, AlignJustify,
  ListOrdered,
  ChevronDown as ChevronDownIcon, Check
} from "lucide-react";
import type { Tool } from "@/lib/annotation-store";
import { cn } from "@/lib/utils";
import { Input } from "@/components/ui/input";
import { SaveButton } from "./SaveButton";
import type { SaveState } from "./SaveButton";
export type { SaveState };
import { ExportDropdown } from "./ExportDropdown";
import { Hint } from "@/components/ui/hint";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from "@/components/ui/popover";

export type RibbonCategory = "EDIT" | "ANNOTATE" | "INSERT" | "ORGANIZE" | "CONVERT" | "SECURITY" | "AI" | "VIEW";

type ActionTool =
  | "organize-pages" | "password-protect" | "remove-password" | "convert-word" | "convert-image"
  | "compress" | "ai-summarize" | "ai-explain" | "split-pdf" | "merge-pdf" | "find-replace" | "detect-text"
  | "voice-note" | "emoji-reaction";

export function RibbonToolbar({
  activeTab, setActiveTab,
  tool, setTool, onUndo, onRedo, canUndo, canRedo,
  zoom, setZoom, page, pageCount, setPage,
  focusMode, toggleFocus, splitView, toggleSplit,
  snap, toggleSnap, onBookmark, onSave, onExport,
  onAction, onInsertImage,
  selected, updateAnno,
  saveState, docName, estimatedBytes, shareUrl,
  showLayers, onToggleLayers,
  spaceId, pdfId,
}: {
  activeTab: RibbonCategory; setActiveTab: (t: RibbonCategory) => void;
  tool: Tool; setTool: (t: Tool) => void;
  onUndo: () => void; onRedo: () => void; canUndo: boolean; canRedo: boolean;
  zoom: number; setZoom: (z: number) => void;
  page: number; pageCount: number; setPage: (p: number) => void;
  focusMode: boolean; toggleFocus: () => void;
  splitView: boolean; toggleSplit: () => void;
  snap: boolean; toggleSnap: () => void;
  onBookmark: () => void; onSave: () => void;
  onExport: (fileName: string) => Promise<void> | void;
  onAction: (action: ActionTool) => void;
  onInsertImage: (type: "image" | "signature" | "stamp") => void;
  selected: any | null;
  updateAnno: (id: string, patch: any) => void;
  saveState?: SaveState;
  docName: string;
  estimatedBytes?: number;
  shareUrl?: string;
  showLayers?: boolean;
  onToggleLayers?: () => void;
  spaceId?: string;
  pdfId?: string;
}) {
  const scrollRef = useRef<HTMLDivElement>(null);

  const tabs: { id: RibbonCategory; label: string }[] = [
    { id: "EDIT", label: "Edit" },
    { id: "ANNOTATE", label: "Annotate" },
    { id: "INSERT", label: "Insert" },
    { id: "ORGANIZE", label: "Organize" },
    { id: "CONVERT", label: "Convert" },
    { id: "SECURITY", label: "Security" },
    { id: "AI", label: "AI Tools" },
    { id: "VIEW", label: "View" },
  ];

  const renderTools = () => {
    switch (activeTab) {
      case "EDIT":
        return (
          <>
            <ToolGroup title="History">
              <ToolBtn icon={Undo2} label="Undo" disabled={!canUndo} onClick={onUndo} />
              <ToolBtn icon={Redo2} label="Redo" disabled={!canRedo} onClick={onRedo} />
            </ToolGroup>

            <ToolGroup title="Selection">
              <ToolBtn icon={MousePointer2} label="Select" active={tool === "select"} onClick={() => setTool("select")} />
              <ToolBtn icon={TextCursor} label="Text Select" active={tool === "text-select"} onClick={() => setTool("text-select")} />
            </ToolGroup>

            <ToolGroup title="Font">
              <DropdownMenu>
                <DropdownMenuTrigger asChild>
                  <div className="flex h-7 min-w-[80px] items-center justify-between gap-1.5 rounded border border-border/40 bg-muted/30 px-2 text-[11px] font-medium text-foreground/80 hover:bg-muted cursor-pointer transition select-none">
                    <span className="truncate max-w-[100px]">{selected?.fontFamily?.split(",")[0] || "Inter"}</span>
                    <ChevronDownIcon className="h-3 w-3 opacity-50 shrink-0" />
                  </div>
                </DropdownMenuTrigger>
                <DropdownMenuContent align="start" className="w-48 max-h-[400px] overflow-y-auto">
                  {[
                    "Inter", "Roboto", "Open Sans", "Lato", "Montserrat", "Oswald", "Poppins", "Raleway", 
                    "Playfair Display", "Merriweather", "Lora", "PT Serif", "Libre Baskerville", 
                    "Roboto Mono", "Source Code Pro", "Ubuntu Mono", "Courier New", "Fira Code",
                    "Dancing Script", "Pacifico", "Lobster", "Great Vibes", "Caveat",
                    "Bebas Neue", "Cinzel", "Abril Fatface", "Righteous", "Permanent Marker"
                  ].sort().map(f => (
                    <DropdownMenuItem 
                      key={f} 
                      onClick={() => selected && updateAnno(selected.id, { fontFamily: f })} 
                      className={cn("text-xs", (selected?.fontFamily?.includes(f)) && "bg-primary/10 font-bold")}
                      style={{ fontFamily: f }}
                    >
                      {f}
                    </DropdownMenuItem>
                  ))}
                </DropdownMenuContent>
              </DropdownMenu>

              <DropdownMenu>
                <DropdownMenuTrigger asChild>
                  <div className="flex h-7 w-12 items-center justify-center rounded border border-border/40 bg-muted/30 text-[11px] font-medium text-foreground/80 hover:bg-muted cursor-pointer transition select-none">
                    {selected?.fontSize || 12}
                  </div>
                </DropdownMenuTrigger>
                <DropdownMenuContent align="start" className="min-w-[48px] w-12 max-h-60 overflow-y-auto">
                  {[8, 9, 10, 11, 12, 14, 16, 18, 20, 22, 24, 26, 28, 30, 32, 36, 40, 48, 64, 72, 96].map(s => (
                    <DropdownMenuItem key={s} onClick={() => selected && updateAnno(selected.id, { fontSize: s })} className={cn("text-xs justify-center py-1", selected?.fontSize === s && "bg-primary/10 font-bold")}>
                      {s}
                    </DropdownMenuItem>
                  ))}
                </DropdownMenuContent>
              </DropdownMenu>

              <div className="mx-1 h-4 w-px bg-border/40" />
              <ToolBtn icon={Bold} label="Bold" active={selected?.fontWeight >= 600} onClick={() => selected && updateAnno(selected.id, { fontWeight: selected.fontWeight >= 600 ? 400 : 700 })} disabled={!selected} />
              <ToolBtn icon={Italic} label="Italic" active={!!selected?.italic} onClick={() => selected && updateAnno(selected.id, { italic: !selected.italic })} disabled={!selected} />
              <ToolBtn icon={Underline} label="Underline" active={!!selected?.underline} onClick={() => selected && updateAnno(selected.id, { underline: !selected.underline })} disabled={!selected} />
              <ToolBtn icon={Strikethrough} label="Strikethrough" active={!!selected?.strike} onClick={() => selected && updateAnno(selected.id, { strike: !selected.strike })} disabled={!selected} />
              <ToolBtn icon={ArrowUp} label="Superscript" active={!!selected?.superscript} onClick={() => selected && updateAnno(selected.id, { superscript: !selected.superscript, subscript: false })} disabled={!selected} />
              <ToolBtn icon={ArrowDown} label="Subscript" active={!!selected?.subscript} onClick={() => selected && updateAnno(selected.id, { subscript: !selected.subscript, superscript: false })} disabled={!selected} />
              
              <div className="mx-1 h-4 w-px bg-border/40" />
              
              <Popover>
                <PopoverTrigger asChild>
                  <button disabled={!selected} className={cn("flex h-8 w-8 items-center justify-center rounded-md transition hover:bg-muted active:scale-95", !!selected?.highlight && "bg-amber-100 text-amber-600")}>
                    <Highlighter className="h-4 w-4" />
                  </button>
                </PopoverTrigger>
                <PopoverContent side="bottom" className="w-fit p-1.5 flex flex-col gap-2">
                  <div className="flex gap-1">
                    {["transparent", "#fff59d", "#b3e5fc", "#c8e6c9", "#ffccbc", "#f8bbd0"].map(c => (
                      <div 
                        key={c} 
                        onClick={() => selected && updateAnno(selected.id, { highlight: c === "transparent" ? undefined : c })}
                        className={cn("h-5 w-5 rounded border border-border/50 cursor-pointer hover:scale-110 transition", c === "transparent" ? "bg-white flex items-center justify-center after:h-px after:w-full after:bg-red-500 after:rotate-45" : "")}
                        style={{ backgroundColor: c !== "transparent" ? c : undefined }}
                      />
                    ))}
                  </div>
                  <div className="flex items-center gap-2 border-t pt-1.5 mt-0.5">
                    <span className="text-[10px] font-bold text-muted-foreground uppercase">Custom</span>
                    <input 
                      type="color" 
                      value={selected?.highlight || "#ffffff"} 
                      onChange={(e) => selected && updateAnno(selected.id, { highlight: e.target.value })}
                      className="h-5 w-5 rounded cursor-pointer bg-transparent border-none p-0"
                    />
                  </div>
                </PopoverContent>
              </Popover>

              <Popover>
                <PopoverTrigger asChild>
                  <button disabled={!selected} className="flex h-8 w-8 items-center justify-center rounded-md transition hover:bg-muted active:scale-95">
                    <Palette className="h-4 w-4" style={{ color: selected?.color || "#000000" }} />
                  </button>
                </PopoverTrigger>
                <PopoverContent side="bottom" className="w-fit p-1.5 flex flex-col gap-2">
                  <div className="grid grid-cols-5 gap-1">
                    {["#000000", "#ff0000", "#0000ff", "#008000", "#ffa500", "#800080", "#ff00ff", "#00ffff", "#a52a2a", "#808080"].map(c => (
                      <div 
                        key={c} 
                        onClick={() => selected && updateAnno(selected.id, { color: c })}
                        className="h-5 w-5 rounded cursor-pointer hover:scale-110 transition"
                        style={{ backgroundColor: c }}
                      />
                    ))}
                  </div>
                  <div className="flex items-center gap-2 border-t pt-1.5 mt-0.5">
                    <span className="text-[10px] font-bold text-muted-foreground uppercase">Custom</span>
                    <input 
                      type="color" 
                      value={selected?.color || "#000000"} 
                      onChange={(e) => selected && updateAnno(selected.id, { color: e.target.value })}
                      className="h-5 w-5 rounded cursor-pointer bg-transparent border-none p-0"
                    />
                  </div>
                </PopoverContent>
              </Popover>
            </ToolGroup>

            <ToolGroup title="Paragraph">
              <ToolBtn icon={AlignLeft} label="Align Left" active={selected?.align === "left"} onClick={() => updateAnno(selected.id, { align: "left" })} disabled={!selected} />
              <ToolBtn icon={AlignCenter} label="Center" active={selected?.align === "center"} onClick={() => updateAnno(selected.id, { align: "center" })} disabled={!selected} />
              <ToolBtn icon={AlignRight} label="Align Right" active={selected?.align === "right"} onClick={() => updateAnno(selected.id, { align: "right" })} disabled={!selected} />
              
              <DropdownMenu>
                <DropdownMenuTrigger asChild>
                  <button disabled={!selected} className={cn(
                    "flex h-8 items-center gap-0.5 px-1 rounded-md transition hover:bg-muted active:scale-95", 
                    selected?.list !== "none" && "bg-primary/10 text-primary"
                  )}>
                    {selected?.list === "number" ? <ListOrdered className="h-4 w-4" /> : 
                     selected?.list === "alpha" ? <span className="text-[10px] font-bold">ABC</span> : 
                     selected?.list === "roman" ? <span className="text-[10px] font-bold italic">III</span> :
                     <LayoutList className="h-4 w-4" />}
                    <ChevronDownIcon className="h-2.5 w-2.5 opacity-50" />
                  </button>
                </DropdownMenuTrigger>
                <DropdownMenuContent align="center" className="w-48 p-1">
                  <DropdownMenuItem onClick={() => selected && updateAnno(selected.id, { list: "none" })} className="gap-2 rounded-sm py-1.5">
                    <Minus className="h-3.5 w-3.5" />
                    <div className="flex flex-col">
                      <span className="text-xs font-medium">None</span>
                      <span className="text-[10px] text-muted-foreground">Normal paragraph style</span>
                    </div>
                    {selected?.list === "none" && <Check className="ml-auto h-3.5 w-3.5" />}
                  </DropdownMenuItem>

                  <DropdownMenuItem onClick={() => selected && updateAnno(selected.id, { list: selected.list === "bullet" ? "none" : "bullet" })} className="gap-2 rounded-sm py-1.5">
                    <LayoutList className="h-3.5 w-3.5" />
                    <div className="flex flex-col">
                      <span className="text-xs font-medium">Bullet Points</span>
                      <span className="text-[10px] text-muted-foreground">• Item one</span>
                    </div>
                    {selected?.list === "bullet" && <Check className="ml-auto h-3.5 w-3.5" />}
                  </DropdownMenuItem>

                  <DropdownMenuItem onClick={() => selected && updateAnno(selected.id, { list: selected.list === "number" ? "none" : "number" })} className="gap-2 rounded-sm py-1.5">
                    <ListOrdered className="h-3.5 w-3.5" />
                    <div className="flex flex-col">
                      <span className="text-xs font-medium">Numbered List</span>
                      <span className="text-[10px] text-muted-foreground">1. Item one</span>
                    </div>
                    {selected?.list === "number" && <Check className="ml-auto h-3.5 w-3.5" />}
                  </DropdownMenuItem>

                  <DropdownMenuItem onClick={() => selected && updateAnno(selected.id, { list: selected.list === "alpha" ? "none" : "alpha" })} className="gap-2 rounded-sm py-1.5">
                    <ListOrdered className="h-3.5 w-3.5" />
                    <div className="flex flex-col">
                      <span className="text-xs font-medium">Alphabetical</span>
                      <span className="text-[10px] text-muted-foreground">A. Item one</span>
                    </div>
                    {selected?.list === "alpha" && <Check className="ml-auto h-3.5 w-3.5" />}
                  </DropdownMenuItem>

                  <DropdownMenuItem onClick={() => selected && updateAnno(selected.id, { list: selected.list === "roman" ? "none" : "roman" })} className="gap-2 rounded-sm py-1.5">
                    <span className="h-3.5 w-3.5 text-[10px] font-bold flex items-center justify-center">IV</span>
                    <div className="flex flex-col">
                      <span className="text-xs font-medium">Roman Numerals</span>
                      <span className="text-[10px] text-muted-foreground">i. Item one</span>
                    </div>
                    {selected?.list === "roman" && <Check className="ml-auto h-3.5 w-3.5" />}
                  </DropdownMenuItem>
                </DropdownMenuContent>
              </DropdownMenu>
            </ToolGroup>

            <ToolGroup title="Editing">
              <ToolBtn icon={Type} label="Add Text" active={tool === "text"} onClick={() => setTool("text")} />
              <ToolBtn icon={Sparkles} label="Smart Detect" onClick={() => onAction("detect-text")} className="text-amber-500 bg-amber-500/10" />
              <ToolBtn icon={Replace} label="Find & Replace" onClick={() => onAction("find-replace")} />
            </ToolGroup>
          </>
        );
      case "ANNOTATE":
        return (
          <>
            <ToolGroup title="Markup">
              <ToolBtn icon={Highlighter} label="Highlight" active={tool === "highlighter"} onClick={() => setTool("highlighter")} />
              <ToolBtn icon={Underline} label="Underline" active={tool === "underline"} onClick={() => setTool("underline")} />
              <ToolBtn icon={Strikethrough} label="Strikethrough" active={tool === "strike"} onClick={() => setTool("strike")} />
            </ToolGroup>

            <ToolGroup title="Drawing">
              <ToolBtn icon={Pencil} label="Pen" active={tool === "pen"} onClick={() => setTool("pen")} />
              <ToolBtn icon={Brush} label="Calligraphy" active={tool === "brush"} onClick={() => setTool("brush")} />
              <ToolBtn icon={Eraser} label="Eraser" active={tool === "eraser"} onClick={() => setTool("eraser")} />
            </ToolGroup>

            <ToolGroup title="Shapes">
              <div className="grid grid-cols-2 gap-0.5">
                <ToolBtn icon={Square} label="Rectangle" active={tool === "rect"} onClick={() => setTool("rect")} className="h-6 w-6" />
                <ToolBtn icon={Circle} label="Circle" active={tool === "circle"} onClick={() => setTool("circle")} className="h-6 w-6" />
                <ToolBtn icon={ArrowRight} label="Arrow" active={tool === "arrow"} onClick={() => setTool("arrow")} className="h-6 w-6" />
                <ToolBtn icon={Minus} label="Line" active={tool === "line"} onClick={() => setTool("line")} className="h-6 w-6" />
              </div>
            </ToolGroup>

            <ToolGroup title="Collaborate">
              <ToolBtn icon={StickyNote} label="Add Note" active={tool === "note"} onClick={() => setTool("note")} />
              <ToolBtn icon={Mic} label="Voice Note" onClick={() => onAction("voice-note")} />
              <ToolBtn icon={Smile} label="Reactions" onClick={() => onAction("emoji-reaction")} />
            </ToolGroup>
          </>
        );
      case "INSERT":
        return (
          <>
            <ToolGroup title="Media">
              <ToolBtn icon={ImageIcon} label="Insert Image" active={tool === "image"} onClick={() => onInsertImage("image")} />
              <ToolBtn icon={FileSignature} label="Signature" active={tool === "signature"} onClick={() => onInsertImage("signature")} />
              <ToolBtn icon={Stamp} label="Stamp" active={tool === "stamp"} onClick={() => onInsertImage("stamp")} />
            </ToolGroup>
            <ToolGroup title="Page Marks">
              <ToolBtn icon={Type} label="Text Box" active={tool === "text"} onClick={() => setTool("text")} />
            </ToolGroup>
          </>
        );
      case "ORGANIZE":
        return (
          <>
            <ToolGroup title="Pages">
              <ToolBtn icon={Grid} label="Organize Pages" onClick={() => onAction("organize-pages")} className="bg-primary/10 text-primary" />
              <ToolBtn icon={SplitSquareHorizontal} label="Split PDF" onClick={() => onAction("split-pdf")} />
              <ToolBtn icon={Merge} label="Merge PDFs" onClick={() => onAction("merge-pdf")} />
            </ToolGroup>
          </>
        );
      case "CONVERT":
        return (
          <>
            <ToolGroup title="Export As">
              <ToolBtn icon={FileText} label="To Word" onClick={() => onAction("convert-word")} />
              <ToolBtn icon={FileImage} label="To Image" onClick={() => onAction("convert-image")} />
            </ToolGroup>
            <ToolGroup title="Optimize">
              <ToolBtn icon={Settings2} label="Compress PDF" onClick={() => onAction("compress")} />
            </ToolGroup>
          </>
        );
      case "SECURITY":
        return (
          <>
            <ToolGroup title="Protection">
              <ToolBtn icon={FileKey} label="Password Protect" onClick={() => onAction("password-protect")} />
              <ToolBtn icon={ShieldOff} label="Remove Password" onClick={() => onAction("remove-password")} />
            </ToolGroup>
          </>
        );
      case "AI":
        return (
          <>
            <ToolGroup title="AI Assistant">
              <ToolBtn icon={Sparkles} label="Summarize" onClick={() => onAction("ai-summarize")} className="text-purple-500 bg-purple-500/10" />
              <ToolBtn icon={Search} label="Explain Selection" onClick={() => onAction("ai-explain")} />
            </ToolGroup>
          </>
        );
      case "VIEW":
        return (
          <>
            <ToolGroup title="Navigation">
              <div className="flex shrink-0 items-center gap-1">
                <ToolBtn icon={ChevronLeft} label="Prev" onClick={() => setPage(Math.max(1, page - 1))} disabled={page <= 1} />
                <Input type="number" value={page} onChange={(e) => { const n = Number(e.target.value); if (n >= 1 && n <= pageCount) setPage(n); }} className="h-8 w-12 px-1 text-center text-xs" />
                <span className="text-xs text-muted-foreground mr-1">/ {pageCount}</span>
                <ToolBtn icon={ChevronRight} label="Next" onClick={() => setPage(Math.min(pageCount, page + 1))} disabled={page >= pageCount} />
              </div>
            </ToolGroup>
            <ToolGroup title="Zoom">
              <ToolBtn icon={ZoomOut} label="Zoom Out" onClick={() => setZoom(Math.max(0.25, zoom - 0.25))} />
              <span className="w-12 text-center text-xs font-medium">{Math.round(zoom * 100)}%</span>
              <ToolBtn icon={ZoomIn} label="Zoom In" onClick={() => setZoom(Math.min(5, zoom + 0.2))} />
            </ToolGroup>
            <ToolGroup title="Layout">
              <ToolBtn icon={Maximize2} label="Focus Mode" active={focusMode} onClick={toggleFocus} />
              <ToolBtn icon={Columns2} label="Split View" active={splitView} onClick={toggleSplit} />
              <ToolBtn icon={Grid3x3} label="Snap Grid" active={snap} onClick={toggleSnap} />
              <ToolBtn icon={Layers} label="Toggle Layers" active={showLayers} onClick={() => onToggleLayers?.()} />
            </ToolGroup>
          </>
        );
    }
  };

  return (
    <div className="flex flex-col w-full border-b border-border bg-card/95 backdrop-blur z-30 shadow-sm relative">
      {/* Top row: Tabs & Global Actions */}
      <div className="flex items-end justify-between px-2 pt-2 gap-4 overflow-x-auto [scrollbar-width:none]">
        <div className="flex items-center gap-1">
          {tabs.map((t) => (
            <button
              key={t.id}
              onClick={() => setActiveTab(t.id)}
              className={cn(
                "px-3 py-1.5 text-xs font-semibold rounded-t-lg transition-colors border-b-2",
                activeTab === t.id
                  ? "bg-muted/50 text-primary border-primary"
                  : "text-muted-foreground hover:bg-muted/30 border-transparent hover:text-foreground"
              )}
            >
              {t.label}
            </button>
          ))}
        </div>
        <div className="flex items-center gap-2 pb-1 pr-2 shrink-0">
          <SaveButton onClick={onSave} state={saveState ?? "idle"} />
          <ExportDropdown 
            onExportPdf={onExport} 
            defaultName={docName} 
            estimatedBytes={estimatedBytes} 
            shareUrl={shareUrl} 
            spaceId={spaceId}
            pdfId={pdfId}
          />
        </div>
      </div>

      {/* Bottom row: Ribbon Tools */}
      <div className="h-16 flex items-center px-4 bg-muted/20 overflow-x-auto [scrollbar-width:none] [&::-webkit-scrollbar]:hidden gap-0">
        {renderTools()}
      </div>
    </div>
  );
}

function ToolGroup({ title, children }: { title: string, children: React.ReactNode }) {
  return (
    <div className="flex flex-col h-full items-center justify-between py-1.5 border-r border-border/40 px-3 min-w-fit">
      <div className="flex items-center gap-1 flex-1">
        {children}
      </div>
      <span className="text-[9px] font-bold uppercase tracking-wider text-muted-foreground/50 mt-1 select-none">
        {title}
      </span>
    </div>
  );
}

function ToolBtn({ icon: Icon, label, active, onClick, disabled, className }: { icon: React.ComponentType<{ className?: string }>, label: string, active?: boolean, onClick: () => void, disabled?: boolean, className?: string }) {
  return (
    <Hint label={label} side="bottom" sideOffset={8}>
      <button
        onClick={onClick}
        disabled={disabled}
        className={cn(
          "flex h-8 w-8 items-center justify-center rounded-md transition active:scale-95",
          active ? "bg-primary text-primary-foreground shadow-sm" : "text-muted-foreground hover:bg-muted hover:text-foreground",
          disabled && "opacity-50 pointer-events-none",
          className
        )}
      >
        <Icon className="h-4 w-4" />
      </button>
    </Hint>
  );
}


