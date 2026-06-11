import { useEffect, useMemo, useRef, useState } from "react";
import { useRouterState } from "@tanstack/react-router";
import { Sparkles } from "lucide-react";
import { getLoaderContext } from "./loaderConfig";
import { RouteSkeleton } from "./RouteSkeletons";

/**
 * Unified, context-aware route transition loader.
 *
 * Behavior:
 *  - Triggers on TanStack Router pending/transition state.
 *  - Only appears if the transition exceeds 200ms (instant loads stay instant).
 *  - Phase 1 (overlay): centered glass card with smart title + auto-advancing steps,
 *    soft mesh blur background. Lives ~700ms or until route is ready.
 *  - Phase 2 (skeleton): page-shaped skeleton matching the destination route.
 *  - Smooth fade in / out, no jumps.
 *  - Respects prefers-reduced-motion.
 */
export function RouteLoader() {
  // Disabled the global box-style loader as per user preference for a cleaner UI.
  // The app will now rely purely on the TopProgressBar and local component loaders.
  return null;
}
