import { useState, useRef, useEffect } from "react";
import { MousePointer2, Pen, Highlighter, Type, StickyNote, Eraser, ChevronDown, Wrench, GripHorizontal } from "lucide-react";
import type { Tool } from "@/lib/annotation-store";
import { cn } from "@/lib/utils";
import { Hint } from "@/components/ui/hint";

const TOOLS: { key: Tool; icon: React.ElementType; label: string; shortcut?: string }[] = [
  { key: "select", icon: MousePointer2, label: "Select", shortcut: "V" },
  { key: "pen", icon: Pen, label: "Pen", shortcut: "P" },
  { key: "highlighter", icon: Highlighter, label: "Highlighter", shortcut: "H" },
  { key: "text", icon: Type, label: "Text", shortcut: "T" },
  { key: "note", icon: StickyNote, label: "Sticky note", shortcut: "N" },
  { key: "eraser", icon: Eraser, label: "Eraser" },
];

export function FloatingToolPalette({
  tool, setTool, forceShow
}: { tool: Tool; setTool: (t: Tool) => void; forceShow?: boolean }) {
  const [visible, setVisible] = useState(true);
  const [pos, setPos] = useState({ x: 0, y: 0 }); // Offset from center-bottom
  const dragging = useRef(false);
  const startPos = useRef({ x: 0, y: 0 });

  // If forceShow becomes true (e.g. Adv Editor turned on), ensure we are visible
  useEffect(() => {
    if (forceShow) setVisible(true);
  }, [forceShow]);

  const onPointerDown = (e: React.PointerEvent) => {
    if ((e.target as HTMLElement).closest('button')) return;
    dragging.current = true;
    startPos.current = { x: e.clientX - pos.x, y: e.clientY - pos.y };
    (e.target as HTMLElement).setPointerCapture(e.pointerId);
  };

  const onPointerMove = (e: React.PointerEvent) => {
    if (!dragging.current) return;
    setPos({
      x: e.clientX - startPos.current.x,
      y: e.clientY - startPos.current.y
    });
  };

  const onPointerUp = () => {
    dragging.current = false;
  };

  const resetPos = () => {
    setVisible(true);
    setPos({ x: 0, y: 0 });
  };

  if (!visible) {
    return (
      <div 
        style={{ left: "50%", transform: "translateX(-50%)", bottom: "1.5rem" }}
        className="pointer-events-none fixed z-50 flex items-center justify-center"
      >
        <Hint label="Show tools" side="top">
          <button
            onClick={resetPos}
            className="pointer-events-auto flex h-9 items-center gap-2 rounded-full bg-background/95 px-4 text-[10px] font-bold uppercase tracking-wider text-foreground shadow-[0_8px_30px_rgb(0,0,0,0.12)] ring-1 ring-border/50 backdrop-blur-md transition-all duration-300 hover:scale-105 active:scale-95 animate-in fade-in slide-in-from-bottom-4"
          >
            <Wrench className="h-3.5 w-3.5 text-primary" />
            Show tools
          </button>
        </Hint>
      </div>
    );
  }

  return (
    <div
      onPointerDown={onPointerDown}
      onPointerMove={onPointerMove}
      onPointerUp={onPointerUp}
      style={{ 
        bottom: `calc(1.5rem - ${pos.y}px)`, 
        left: `calc(50% + ${pos.x}px)`,
        transform: 'translateX(-50%)'
      }}
      className={cn(
        "pointer-events-auto fixed z-50 flex max-w-[96vw] items-center gap-1 overflow-x-auto rounded-full bg-background/90 p-1 shadow-[0_12px_40px_rgba(0,0,0,0.15)] ring-1 ring-border/50 backdrop-blur-xl transition-shadow animate-in fade-in slide-in-from-bottom-8 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden",
        dragging.current ? "shadow-[0_20px_50px_rgba(0,0,0,0.2)] ring-primary/30 cursor-grabbing" : "cursor-grab"
      )}
    >
      <div className="pl-1.5 pr-0.5 text-muted-foreground/20">
        <GripHorizontal className="h-3 w-3" />
      </div>

      {TOOLS.map(({ key, icon: Icon, label, shortcut }) => {
        const active = tool === key;
        const tooltipLabel = shortcut ? `${label} (${shortcut})` : label;
        
        return (
          <Hint key={key} label={tooltipLabel} side="top" sideOffset={12}>
            <button
              onClick={() => setTool(key)}
              aria-label={label}
              className={cn(
                "group relative flex h-9 w-9 items-center justify-center rounded-full transition-all duration-200 active:scale-90",
                active
                  ? "bg-primary text-primary-foreground shadow-lg shadow-primary/20"
                  : "text-muted-foreground hover:bg-muted hover:text-foreground",
              )}
            >
              <Icon className={cn("h-4 w-4 transition-transform", active && "scale-110")} />
              {active && (
                <div className="absolute bottom-1 h-0.5 w-0.5 rounded-full bg-primary-foreground" />
              )}
            </button>
          </Hint>
        );
      })}
      
      <div className="mx-0.5 h-4 w-px bg-border/40" />
      
      <Hint label="Hide tools" side="top" sideOffset={12}>
        <button
          onClick={() => setVisible(false)}
          aria-label="Hide tools"
          className="flex h-9 w-9 items-center justify-center rounded-full text-muted-foreground transition-all hover:bg-muted hover:text-foreground active:scale-90"
        >
          <ChevronDown className="h-4 w-4" />
        </button>
      </Hint>
    </div>
  );
}
