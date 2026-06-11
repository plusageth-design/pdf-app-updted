/**
 * Clean, static PDF page placeholder used when switching pages or while a page renders.
 * Provides a highly professional, instant feel with no distracting animations.
 */
export function PageSkeleton({
  width = 612,
  height = 792,
}: {
  width?: number;
  height?: number;
}) {
  return (
    <div
      className="relative overflow-hidden bg-card border border-border/50 shadow-sm transition-opacity"
      style={{ width, height }}
      aria-busy="true"
      aria-label="Loading page"
    />
  );
}
