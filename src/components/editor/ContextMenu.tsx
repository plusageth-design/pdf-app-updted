import { useEffect, useRef, useState } from "react";
import { 
  Copy, Trash2, Palette, ArrowUp, ArrowDown, Eye, EyeOff, ClipboardPaste, 
  ChevronsUp, ChevronsDown, Lock, Unlock, AlignLeft, AlignCenter, AlignRight, AlignJustify,
  BringToFront, SendToBack, Group, Ungroup, Type, Layout, MousePointer2,
  ChevronLeft, ChevronRight, X, Check
} from "lucide-react";

export type ContextAction = 
  | "duplicate" | "delete" | "copyStyle" | "pasteStyle" 
  | "forward" | "back" | "front" | "bottom" 
  | "toggleVisible" | "lock" | "unlock"
  | "alignLeft" | "alignCenter" | "alignRight" | "alignJustify"
  | "group" | "ungroup" | "changeColor" | "changeFont"
  | "bold" | "italic" | "underline";

export function ContextMenu({
  x, y, onClose, onAction, hasTarget, hidden, locked, hasClipboard,
  anno, updateAnno,
}: {
  x: number; y: number; onClose: () => void;
  onAction: (a: ContextAction) => void;
  hasTarget: boolean;
  hidden?: boolean;
  locked?: boolean;
  hasClipboard?: boolean;
  anno?: any;
  updateAnno?: (id: string, patch: any) => void;
}) {
  const ref = useRef<HTMLDivElement>(null);
  const [activeTab, setActiveTab] = useState<"edit" | "style" | "arrange" | "align">("edit");
  const [subView, setSubView] = useState<"none" | "colors" | "fonts">("none");
  const isText = anno?.type === "text";

  useEffect(() => {
    const close = (e: MouseEvent) => { if (ref.current && !ref.current.contains(e.target as Node)) onClose(); };
    const esc = (e: KeyboardEvent) => e.key === "Escape" && onClose();
    document.addEventListener("mousedown", close, true);
    document.addEventListener("keydown", esc);
    return () => { document.removeEventListener("mousedown", close, true); document.removeEventListener("keydown", esc); };
  }, [onClose]);

  if (!hasTarget) return null;

  const renderItem = (key: ContextAction, label: string, icon: React.ElementType, danger?: boolean, disabled?: boolean) => {
    const Icon = icon;
    return (
      <button
        key={key}
        disabled={disabled}
        onClick={() => { onAction(key); onClose(); }}
        className={`flex w-full items-center gap-2 rounded-md px-2 py-1.5 text-left text-[10px] font-medium transition-all disabled:opacity-30 disabled:pointer-events-none ${
          danger ? "text-destructive hover:bg-destructive/10" : "hover:bg-muted text-foreground/80 hover:text-foreground"
        }`}
      >
        <Icon className="h-3.5 w-3.5" />
        <span className="flex-1 leading-none">{label}</span>
      </button>
    );
  };

  const COLORS = [
    "#000000", "#ffffff", "#ef4444", "#f97316", "#f59e0b", 
    "#10b981", "#3b82f6", "#6366f1", "#8b5cf6", "#d946ef",
    "#71717a", "#475569", "#dc2626", "#ea580c", "#d97706",
    "#059669", "#2563eb", "#4f46e5", "#7c3aed", "#c026d3"
  ];

  const FONTS = [
    "Inter", "Roboto", "Outfit", "Serif", "Monospace", 
    "Playfair Display", "Montserrat", "Open Sans", "Poppins", "Lato"
  ];

  const TABS = [
    { id: "edit", icon: MousePointer2, label: "Edit" },
    { id: "style", icon: Palette, label: "Style" },
    { id: "arrange", icon: Layout, label: "Arrange" },
    { id: "align", icon: AlignLeft, label: "Align" },
  ] as const;

  return (
    <div
      ref={ref}
      style={{ 
        left: Math.min(x, typeof window !== "undefined" ? window.innerWidth - 240 : x), 
        top: Math.min(y, typeof window !== "undefined" ? window.innerHeight - 240 : y),
      }}
      className="fixed z-[999] flex w-56 h-[220px] rounded-xl border border-border/60 bg-card/95 shadow-[0_15px_40px_rgba(0,0,0,0.18)] backdrop-blur-xl animate-in fade-in zoom-in-95 duration-150 ring-1 ring-black/5 overflow-hidden"
    >
      {/* Vertical Sidebar Tabs */}
      <div className="w-11 flex flex-col items-center py-2.5 gap-1.5 border-r border-border/40 bg-muted/20">
        {TABS.map((tab) => (
          <button
            key={tab.id}
            onClick={() => { setActiveTab(tab.id); setSubView("none"); }}
            className={`group relative flex h-8 w-8 items-center justify-center rounded-lg transition-all ${
              activeTab === tab.id ? "bg-primary text-primary-foreground shadow-md shadow-primary/10" : "text-muted-foreground hover:bg-muted hover:text-foreground"
            }`}
          >
            <tab.icon className="h-3.5 w-3.5" />
          </button>
        ))}
      </div>

      {/* Tab Content */}
      <div className="flex-1 flex flex-col p-1.5 overflow-hidden">
        <div className="px-2 pb-1.5 mb-1 border-b border-border/40 flex items-center justify-between">
          <div className="flex items-center gap-1.5">
            {subView !== "none" && (
              <button onClick={() => setSubView("none")} className="h-4 w-4 flex items-center justify-center rounded-md hover:bg-muted text-muted-foreground transition-colors">
                <ChevronLeft className="h-3 w-3" />
              </button>
            )}
            <span className="text-[9px] font-bold uppercase tracking-wider text-muted-foreground/70">
              {subView !== "none" ? subView : activeTab} Tools
            </span>
          </div>
          <button onClick={onClose} className="h-4 w-4 flex items-center justify-center rounded-full hover:bg-muted text-muted-foreground transition-colors">
            <X className="h-3 w-3" />
          </button>
        </div>

        <div className="flex-1 overflow-y-auto space-y-0.5 scrollbar-none">
          {subView === "none" && (
            <>
              {activeTab === "edit" && (
                <>
                  {renderItem("duplicate", "Duplicate", Copy)}
                  {renderItem("lock", locked ? "Unlock" : "Lock", locked ? Unlock : Lock)}
                  {renderItem("toggleVisible", hidden ? "Show" : "Hide", hidden ? Eye : EyeOff)}
                  <div className="my-1 h-px bg-border/40" />
                  {renderItem("delete", "Delete", Trash2, true)}
                </>
              )}

              {activeTab === "style" && (
                <>
                  {isText && (
                    <div className="px-2 py-2 space-y-2.5 bg-muted/30 rounded-xl mb-2 border border-border/40">
                      <div className="flex items-center justify-between">
                        <span className="text-[10px] font-bold text-muted-foreground uppercase tracking-widest">Font Size</span>
                        <span className="text-[11px] font-mono font-bold bg-primary/10 text-primary px-2 py-0.5 rounded-full border border-primary/20">
                          {anno.fontSize || 12}px
                        </span>
                      </div>
                      <input 
                        type="range" min="8" max="72" step="1" 
                        value={anno.fontSize || 12}
                        className="w-full"
                        onChange={(e) => updateAnno?.(anno.id, { fontSize: parseInt(e.target.value) })}
                      />
                    </div>
                  )}

                  {!isText && (anno?.type === "pen" || anno?.type === "pencil" || anno?.type === "highlighter" || anno?.type === "rect" || anno?.type === "circle") && (
                    <div className="px-2 py-2 space-y-2.5 bg-muted/30 rounded-xl mb-2 border border-border/40">
                      <div className="flex items-center justify-between">
                        <span className="text-[10px] font-bold text-muted-foreground uppercase tracking-widest">Thickness</span>
                        <span className="text-[11px] font-mono font-bold bg-primary/10 text-primary px-2 py-0.5 rounded-full border border-primary/20">
                          {anno.size || 2}pt
                        </span>
                      </div>
                      <input 
                        type="range" min="1" max="20" step="1" 
                        value={anno.size || 2}
                        className="w-full"
                        onChange={(e) => updateAnno?.(anno.id, { size: parseInt(e.target.value) })}
                      />
                    </div>
                  )}

                  {renderItem("copyStyle", "Copy Style", Palette)}
                  {renderItem("pasteStyle", "Paste Style", ClipboardPaste, false, !hasClipboard)}
                  <div className="my-1 h-px bg-border/40" />
                  
                  <button onClick={() => setSubView("colors")} className="flex w-full items-center gap-2 rounded-md px-2 py-1.5 text-left text-[10px] font-medium hover:bg-muted text-foreground/80 group transition-colors">
                    <Palette className="h-3.5 w-3.5" />
                    Color
                    <div className="ml-auto flex items-center gap-1.5">
                      <div className="h-2.5 w-2.5 rounded-full border border-border/50" style={{ backgroundColor: anno?.color || (anno?.stroke) || "#000" }} />
                      <ChevronRight className="h-3 w-3 text-muted-foreground/40 group-hover:text-muted-foreground transition-all" />
                    </div>
                  </button>

                  {isText && (
                    <button onClick={() => setSubView("fonts")} className="flex w-full items-center gap-2 rounded-md px-2 py-1.5 text-left text-[10px] font-medium hover:bg-muted text-foreground/80 group transition-colors">
                      <Type className="h-3.5 w-3.5" />
                      Font
                      <ChevronRight className="ml-auto h-3 w-3 text-muted-foreground/40 group-hover:text-muted-foreground transition-all" />
                    </button>
                  )}
                </>
              )}

              {activeTab === "arrange" && (
                <>
                  {renderItem("front", "To Front", ChevronsUp)}
                  {renderItem("forward", "Forward", ArrowUp)}
                  {renderItem("back", "Backward", ArrowDown)}
                  {renderItem("bottom", "To Back", ChevronsDown)}
                </>
              )}

              {activeTab === "align" && (
                <>
                  {renderItem("alignLeft", "Left", AlignLeft)}
                  {renderItem("alignCenter", "Center", AlignCenter)}
                  {renderItem("alignRight", "Right", AlignRight)}
                  {isText && renderItem("alignJustify", "Justify", AlignJustify)}
                </>
              )}
            </>
          )}

          {subView === "colors" && (
            <div className="p-1 space-y-2 animate-in slide-in-from-right-4 duration-200">
              <div className="grid grid-cols-5 gap-1">
                {COLORS.map((c) => (
                  <button
                    key={c}
                    onClick={() => {
                      if (anno) {
                        updateAnno?.(anno.id, { color: c });
                      }
                      setSubView("none");
                    }}
                    style={{ backgroundColor: c }}
                    className="h-6 w-6 rounded-md border border-border/50 hover:scale-110 active:scale-95 transition-all shadow-xs ring-offset-background hover:ring-1 hover:ring-primary/40"
                    title={c}
                  />
                ))}
              </div>
              <div className="flex items-center gap-2 px-1 py-1.5 bg-muted/30 rounded-lg">
                <span className="text-[9px] font-bold text-muted-foreground flex-1">Custom:</span>
                <input 
                  type="color" 
                  value={anno?.color || "#000000"}
                  className="w-6 h-6 rounded-md border-none bg-transparent cursor-pointer"
                  onChange={(e) => {
                    if (anno) updateAnno?.(anno.id, { color: e.target.value });
                  }}
                />
              </div>
            </div>
          )}

          {subView === "fonts" && (
            <div className="space-y-0.5 animate-in slide-in-from-right-4 duration-200">
              {FONTS.map((f) => (
                <button
                  key={f}
                  onClick={() => {
                    if (anno?.type === "text") updateAnno?.(anno.id, { fontFamily: f });
                    setSubView("none");
                  }}
                  style={{ fontFamily: f }}
                  className="flex w-full items-center gap-2 rounded-md px-2 py-1.5 text-left text-[11px] hover:bg-muted text-foreground/80 transition-colors"
                >
                  <span className="flex-1 truncate">{f}</span>
                  {anno?.fontFamily === f && <Check className="h-3 w-3 text-primary" />}
                </button>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
