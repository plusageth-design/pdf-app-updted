import { cn } from "@/lib/utils";

/**
 * Skeleton block with shimmer sweep. Use for placeholder UI.
 * Inherits border-radius from caller via className.
 */
export function Shimmer({ className }: { className?: string }) {
  return (
    <div
      className={cn(
        "relative overflow-hidden rounded-md bg-muted/70",
        "before:absolute before:inset-0 before:-translate-x-full",
        "before:bg-gradient-to-r before:from-transparent before:via-white/40 before:to-transparent",
        "before:animate-[shimmer_1.6s_linear_infinite]",
        "dark:before:via-white/10",
        className,
      )}
      style={{ backgroundSize: "200% 100%" }}
    />
  );
}
