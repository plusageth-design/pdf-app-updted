import { useEffect, useState } from "react";
import { useRouterState } from "@tanstack/react-router";

/**
 * Lightweight top progress bar for route transitions.
 * Short transitions stay invisible; longer ones animate with coarse updates.
 */
export function TopProgressBar() {
  const isLoading = useRouterState({
    select: (s) => s.status === "pending" || s.isLoading || s.isTransitioning,
  });
  const [progress, setProgress] = useState(0);
  const [visible, setVisible] = useState(false);

  useEffect(() => {
    let timeout: ReturnType<typeof setTimeout> | null = null;

    if (isLoading && !visible) {
      timeout = setTimeout(() => {
        setVisible(true);
        setProgress(8);
      }, 120);
    } else if (!isLoading && visible) {
      setProgress(100);
      timeout = setTimeout(() => {
        setVisible(false);
        setProgress(0);
      }, 240);
    }

    return () => {
      if (timeout) clearTimeout(timeout);
    };
  }, [isLoading, visible]);

  useEffect(() => {
    if (!isLoading || !visible) return;

    const interval = window.setInterval(() => {
      setProgress((p) => {
        if (p >= 85) return p;
        const inc = Math.max(0.6, (85 - p) * 0.08);
        return Math.min(85, p + inc);
      });
    }, 120);

    return () => window.clearInterval(interval);
  }, [isLoading, visible]);

  if (!visible) return null;

  return (
    <div
      className="pointer-events-none fixed inset-x-0 top-0 z-[100] h-[2px] bg-transparent"
      aria-hidden
    >
      <div
        className="h-full origin-left bg-gradient-to-r from-primary via-primary-glow to-primary shadow-[0_0_8px_var(--primary)] transition-[transform,opacity] duration-200 ease-out"
        style={{
          transform: `scaleX(${progress / 100})`,
          opacity: progress >= 100 ? 0 : 1,
        }}
      />
    </div>
  );
}
