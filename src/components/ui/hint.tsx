"use client";

import {
  Tooltip,
  TooltipContent,
  TooltipProvider,
  TooltipTrigger,
} from "@/components/ui/tooltip";

interface HintProps {
  label: string;
  children: React.ReactNode;
  side?: "top" | "bottom" | "left" | "right";
  align?: "start" | "center" | "end";
  sideOffset?: number;
  alignOffset?: number;
  disabled?: boolean;
}

export function Hint({
  label,
  children,
  side,
  align,
  sideOffset = 8,
  alignOffset,
  disabled,
}: HintProps) {
  if (disabled) return <>{children}</>;

  return (
    <TooltipProvider delayDuration={200}>
      <Tooltip>
        <TooltipTrigger asChild>{children}</TooltipTrigger>
        <TooltipContent
          side={side}
          align={align}
          sideOffset={sideOffset}
          alignOffset={alignOffset}
          className="bg-slate-950/90 text-white border-none px-3 py-1.5 text-xs font-semibold shadow-xl backdrop-blur-md rounded-lg animate-in fade-in zoom-in-95 duration-200"
        >
          <p>{label}</p>
        </TooltipContent>
      </Tooltip>
    </TooltipProvider>
  );
}
