/**
 * Page-context loading config. Maps a pathname to a friendly title,
 * a sequence of step messages, and a skeleton variant.
 */
export type SkeletonVariant =
  | "dashboard"
  | "library"
  | "editor"
  | "chat"
  | "settings"
  | "list"
  | "generic";

export interface LoaderContext {
  title: string;
  steps: string[];
  skeleton: SkeletonVariant;
}

const CONFIGS: Array<{ test: (p: string) => boolean; ctx: LoaderContext }> = [
  {
    test: (p) => p.startsWith("/dashboard"),
    ctx: {
      title: "Loading your workspace…",
      steps: ["Connecting…", "Fetching documents…", "Organizing recents…", "Finalizing…"],
      skeleton: "dashboard",
    },
  },
  {
    test: (p) => p.startsWith("/library"),
    ctx: {
      title: "Loading your PDFs…",
      steps: ["Connecting…", "Fetching files…", "Organizing library…", "Finalizing…"],
      skeleton: "library",
    },
  },
  {
    test: (p) => p.startsWith("/editor"),
    ctx: {
      title: "Preparing editor…",
      steps: ["Loading document…", "Initializing tools…", "Rendering canvas…", "Almost ready…"],
      skeleton: "editor",
    },
  },
  {
    test: (p) => p.startsWith("/ai-chat"),
    ctx: {
      title: "Opening AI assistant…",
      steps: ["Connecting…", "Restoring conversation…", "Warming up the model…", "Ready"],
      skeleton: "chat",
    },
  },
  {
    test: (p) => p.startsWith("/settings") || p.startsWith("/profile"),
    ctx: {
      title: "Loading preferences…",
      steps: ["Connecting…", "Fetching profile…", "Applying preferences…"],
      skeleton: "settings",
    },
  },
  {
    test: (p) => p.startsWith("/notes"),
    ctx: {
      title: "Loading your notes…",
      steps: ["Connecting…", "Fetching notes…", "Organizing…"],
      skeleton: "list",
    },
  },
  {
    test: (p) => p.startsWith("/bookmarks"),
    ctx: {
      title: "Loading bookmarks…",
      steps: ["Connecting…", "Fetching bookmarks…", "Organizing…"],
      skeleton: "list",
    },
  },
  {
    test: (p) => p.startsWith("/history"),
    ctx: {
      title: "Loading history…",
      steps: ["Connecting…", "Fetching activity…", "Sorting timeline…"],
      skeleton: "list",
    },
  },
];

const DEFAULT: LoaderContext = {
  title: "Loading…",
  steps: ["Connecting…", "Fetching data…", "Rendering UI…", "Finalizing…"],
  skeleton: "generic",
};

export function getLoaderContext(pathname: string): LoaderContext {
  return CONFIGS.find((c) => c.test(pathname))?.ctx ?? DEFAULT;
}
