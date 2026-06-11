import { useEffect, useState } from "react";

const STEPS = [
  "Loading document…",
  "Reading pages…",
  "Rendering canvas…",
  "Preparing tools…",
  "Almost ready…",
];

/**
 * Premium full-screen editor boot loader.
 * Uses a clean, monochrome, typographic aesthetic.
 */
export function EditorBootLoader({ docName }: { docName?: string }) {
  const [stepIdx, setStepIdx] = useState(0);

  useEffect(() => {
    const intervals = [600, 700, 800, 900];
    let cancelled = false;
    let i = 0;
    const advance = () => {
      if (cancelled) return;
      i = Math.min(STEPS.length - 1, i + 1);
      setStepIdx(i);
      if (i < STEPS.length - 1) {
        setTimeout(advance, intervals[i] ?? 900);
      }
    };
    const t = setTimeout(advance, intervals[0]);
    return () => {
      cancelled = true;
      clearTimeout(t);
    };
  }, []);

  return (
    <div className="absolute inset-0 z-20 flex items-center justify-center bg-background/95 backdrop-blur-sm animate-[fade-in_0.4s_ease-out]">
      <div className="flex w-full max-w-sm flex-col items-center gap-8 text-center">
        
        {/* Monochromatic typographic layout */}
        <div className="flex flex-col items-center gap-3">
          {docName && (
            <p className="text-[10px] font-semibold uppercase tracking-[0.25em] text-muted-foreground/70 truncate max-w-[16rem]">
              {docName}
            </p>
          )}
          
          <div className="flex h-6 items-center justify-center overflow-hidden">
            <p
              key={stepIdx}
              className="text-sm font-medium tracking-wide text-foreground animate-[fade-in_0.35s_ease-out]"
            >
              {STEPS[stepIdx]}
            </p>
          </div>
        </div>

        {/* Ultra-minimalist progress bar */}
        <div className="relative w-32 h-[1px] overflow-hidden bg-border">
          <div 
            className="absolute inset-y-0 left-0 bg-foreground transition-all duration-[800ms] ease-[cubic-bezier(0.65,0,0.35,1)]" 
            style={{ width: `${((stepIdx + 1) / STEPS.length) * 100}%` }}
          />
        </div>

      </div>
    </div>
  );
}
