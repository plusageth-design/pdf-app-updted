import { Shimmer } from "./Shimmer";
import type { SkeletonVariant } from "./loaderConfig";

/** Premium per-route skeletons mirroring real layouts. */
export function RouteSkeleton({ variant }: { variant: SkeletonVariant }) {
  switch (variant) {
    case "dashboard":
      return <DashboardSkeleton />;
    case "library":
      return <LibrarySkeleton />;
    case "editor":
      return <EditorSkeleton />;
    case "chat":
      return <ChatPageSkeleton />;
    case "settings":
      return <SettingsSkeleton />;
    case "list":
      return <ListSkeleton />;
    default:
      return <GenericSkeleton />;
  }
}

function PageHeader() {
  return (
    <div className="mb-8 flex items-end justify-between gap-3">
      <div className="space-y-2">
        <Shimmer className="h-7 w-48 rounded-md" />
        <Shimmer className="h-3.5 w-64 rounded" />
      </div>
      <Shimmer className="h-9 w-28 rounded-md" />
    </div>
  );
}

function DashboardSkeleton() {
  return (
    <main className="mx-auto w-full max-w-6xl flex-1 px-4 py-8 animate-[fade-in_0.35s_ease-out]">
      <PageHeader />
      <div className="grid grid-cols-2 gap-4 md:grid-cols-4">
        {Array.from({ length: 4 }).map((_, i) => (
          <Shimmer key={i} className="h-24 rounded-xl" />
        ))}
      </div>
      <div className="mt-8 grid gap-4 md:grid-cols-2">
        {Array.from({ length: 4 }).map((_, i) => (
          <div key={i} className="space-y-3 rounded-xl border border-border/60 bg-card/60 p-4">
            <Shimmer className="h-4 w-1/3 rounded" />
            <Shimmer className="h-3 w-2/3 rounded" />
            <Shimmer className="h-3 w-1/2 rounded" />
          </div>
        ))}
      </div>
    </main>
  );
}

function LibrarySkeleton() {
  return (
    <main className="mx-auto w-full max-w-6xl flex-1 px-4 py-8 animate-[fade-in_0.35s_ease-out]">
      <PageHeader />
      <div className="grid grid-cols-2 gap-4 sm:grid-cols-3 lg:grid-cols-4">
        {Array.from({ length: 8 }).map((_, i) => (
          <div key={i} className="space-y-2">
            <Shimmer className="aspect-[3/4] w-full rounded-lg" />
            <Shimmer className="h-3 w-3/4 rounded" />
            <Shimmer className="h-2.5 w-1/2 rounded" />
          </div>
        ))}
      </div>
    </main>
  );
}

function EditorSkeleton() {
  return (
    <div className="flex min-h-screen flex-1 animate-[fade-in_0.35s_ease-out]">
      <div className="hidden w-56 border-r border-border/60 bg-card/40 p-3 md:block">
        <Shimmer className="mb-4 h-6 w-32 rounded" />
        <div className="space-y-2">
          {Array.from({ length: 6 }).map((_, i) => (
            <Shimmer key={i} className="h-16 w-full rounded" />
          ))}
        </div>
      </div>
      <div className="flex flex-1 flex-col">
        <div className="flex h-12 items-center gap-2 border-b border-border/60 px-3">
          <Shimmer className="h-7 w-7 rounded" />
          <Shimmer className="h-4 w-40 rounded" />
          <div className="ml-auto flex gap-2">
            <Shimmer className="h-7 w-7 rounded" />
            <Shimmer className="h-7 w-7 rounded" />
            <Shimmer className="h-7 w-20 rounded" />
          </div>
        </div>
        <div className="flex flex-1 items-center justify-center bg-muted/30 p-8">
          <Shimmer className="h-full max-h-[700px] w-full max-w-[560px] rounded-lg" />
        </div>
      </div>
    </div>
  );
}

function ChatPageSkeleton() {
  return (
    <main className="mx-auto flex w-full max-w-3xl flex-1 flex-col px-4 py-8 animate-[fade-in_0.35s_ease-out]">
      <PageHeader />
      <div className="flex-1 space-y-5">
        {Array.from({ length: 4 }).map((_, i) => {
          const isUser = i % 2 === 1;
          return (
            <div key={i} className={`flex gap-3 ${isUser ? "flex-row-reverse" : ""}`}>
              <Shimmer className="h-8 w-8 shrink-0 rounded-full" />
              <div className={`max-w-[75%] flex-1 space-y-2 ${isUser ? "items-end" : ""}`}>
                <Shimmer className="h-3 w-3/4 rounded" />
                <Shimmer className="h-3 w-2/3 rounded" />
                {!isUser && <Shimmer className="h-3 w-1/2 rounded" />}
              </div>
            </div>
          );
        })}
      </div>
      <Shimmer className="mt-6 h-12 w-full rounded-xl" />
    </main>
  );
}

function SettingsSkeleton() {
  return (
    <main className="mx-auto w-full max-w-3xl flex-1 px-4 py-8 animate-[fade-in_0.35s_ease-out]">
      <PageHeader />
      <div className="space-y-4">
        {Array.from({ length: 5 }).map((_, i) => (
          <div key={i} className="flex items-center justify-between rounded-xl border border-border/60 bg-card/60 p-4">
            <div className="space-y-2">
              <Shimmer className="h-3.5 w-40 rounded" />
              <Shimmer className="h-3 w-64 rounded" />
            </div>
            <Shimmer className="h-7 w-12 rounded-full" />
          </div>
        ))}
      </div>
    </main>
  );
}

function ListSkeleton() {
  return (
    <main className="mx-auto w-full max-w-4xl flex-1 px-4 py-8 animate-[fade-in_0.35s_ease-out]">
      <PageHeader />
      <div className="space-y-2">
        {Array.from({ length: 8 }).map((_, i) => (
          <div key={i} className="flex items-center gap-3 rounded-lg border border-border/60 bg-card/60 p-3">
            <Shimmer className="h-9 w-9 shrink-0 rounded-md" />
            <div className="flex-1 space-y-2">
              <Shimmer className="h-3.5 w-1/3 rounded" />
              <Shimmer className="h-3 w-2/3 rounded" />
            </div>
            <Shimmer className="h-3 w-12 rounded" />
          </div>
        ))}
      </div>
    </main>
  );
}

function GenericSkeleton() {
  return (
    <main className="mx-auto w-full max-w-5xl flex-1 px-4 py-8 animate-[fade-in_0.35s_ease-out]">
      <PageHeader />
      <div className="space-y-3">
        {Array.from({ length: 6 }).map((_, i) => (
          <Shimmer key={i} className="h-14 w-full rounded-lg" />
        ))}
      </div>
    </main>
  );
}
