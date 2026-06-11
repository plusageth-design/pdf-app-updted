import { createFileRoute, Link } from "@tanstack/react-router";
import { BackgroundCanvas } from "@/components/BackgroundCanvas";
import { UploadCard } from "@/components/UploadCard";
import { RecentFiles } from "@/components/RecentFiles";
import { useSpaceStore } from "@/lib/spaces-store";
import { supabase } from "@/integrations/client";
import { useState, useEffect } from "react";
import { LogIn, LayoutDashboard, Library, StickyNote, Bookmark, History as HistoryIcon, ArrowRight, FileText, PlusCircle } from "lucide-react";
import { openNudge } from "@/lib/nudge-store";
import { Hint } from "@/components/ui/hint";
import { SpaceIcon } from "@/components/SpaceIcon";

export const Route = createFileRoute("/")({
  head: () => ({
    meta: [
      { title: "Inkwell — Annotate any PDF, instantly" },
      { name: "description", content: "Upload or paste a PDF link and start highlighting, commenting, and annotating in seconds. No signup required." },
      { property: "og:title", content: "Inkwell — Annotate any PDF, instantly" },
      { property: "og:description", content: "Drop a file or paste a URL. Premium PDF annotation in your browser." },
    ],
  }),
  component: Home,
});

function Home() {
  const [isLoggedIn, setIsLoggedIn] = useState(false);
  const { spaces, currentSpaceId } = useSpaceStore();

  useEffect(() => {
    supabase.auth.getSession().then(({ data: { session } }) => setIsLoggedIn(!!session));
    const { data: { subscription } } = supabase.auth.onAuthStateChange((_e, s) => setIsLoggedIn(!!s));
    return () => subscription.unsubscribe();
  }, []);

  if (isLoggedIn) {
    return <LoggedInHome spaces={spaces} currentSpaceId={currentSpaceId} />;
  }

  return (
    <main className="relative flex min-h-screen flex-col items-center justify-center px-4 py-16">
      <BackgroundCanvas />
      
      {/* Floating Login for guests */}
      <div className="fixed top-6 right-6 z-50">
        <Hint label="Sign in to your account" side="left">
          <button
            onClick={() => openNudge("Sign in to your account")}
            className="flex h-11 items-center gap-2 rounded-full bg-violet-600 px-5 text-sm font-semibold text-white shadow-xl shadow-violet-600/20 transition hover:bg-violet-500 hover:scale-105 active:scale-95"
          >
            <LogIn className="h-4 w-4" />
            <span>Sign In</span>
          </button>
        </Hint>
      </div>

      <header className="mb-10 flex flex-col items-center text-center animate-fade-in">
        <div className="mb-5 inline-flex items-center gap-2 rounded-full glass px-4 py-1.5 text-xs font-medium text-foreground">
          <span className="h-1.5 w-1.5 rounded-full bg-primary animate-pulse" />
          No signup · Private by default
        </div>
        <h1 className="text-balance text-5xl font-semibold tracking-tight md:text-6xl text-foreground">
          Annotate any PDF,{" "}
          <span className="text-gradient">instantly.</span>
        </h1>
        <p className="mt-4 max-w-xl text-pretty text-base text-muted-foreground md:text-lg">
          Drop a file or paste a link. Highlight, comment, and mark up — right in your browser.
        </p>
      </header>

      <UploadCard />
      <RecentFiles />

      <footer className="mt-16 text-xs text-muted-foreground">
        Built for thinkers · Inspired by paper
      </footer>
    </main>
  );
}

function LoggedInHome({ spaces, currentSpaceId }: { spaces: any[]; currentSpaceId: string | null }) {
  const { setCurrentSpaceId } = useSpaceStore();
  const [totalDocs, setTotalDocs] = useState(0);

  useEffect(() => {
    supabase.from('documents').select('*', { count: 'exact', head: true })
      .then(({ count }) => setTotalDocs(count || 0));
  }, []);

  return (
    <div className="flex-1 space-y-8 p-6">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between border-b border-border/50 pb-8">
        <div>
          <h2 className="text-2xl font-bold tracking-tight text-foreground">Overview</h2>
          <p className="text-muted-foreground mt-1 text-sm">Monitor your workspaces and active document collections.</p>
        </div>
        <Link 
          to="/spaces" 
          className="inline-flex h-9 items-center justify-center rounded-md bg-violet-600 px-4 text-sm font-semibold text-white shadow-sm hover:bg-violet-700 transition-all active:scale-[0.98]"
        >
          Manage Workspaces
        </Link>
      </div>

      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <div className="rounded-lg border border-border bg-background p-4 shadow-sm group hover:border-border/80 transition-all">
          <div className="flex items-center gap-3">
            <div className="rounded-md bg-muted/50 p-2 text-muted-foreground group-hover:text-violet-600 transition-all">
              <LayoutDashboard className="h-4 w-4" />
            </div>
            <span className="text-[11px] font-bold uppercase tracking-wider text-muted-foreground/60">Total Workspaces</span>
          </div>
          <p className="text-2xl font-bold mt-3 text-foreground">{spaces.length}</p>
        </div>
        
        <div className="rounded-lg border border-border bg-background p-4 shadow-sm group hover:border-border/80 transition-all">
          <div className="flex items-center gap-3">
            <div className="rounded-md bg-muted/50 p-2 text-muted-foreground group-hover:text-violet-600 transition-all">
              <Library className="h-4 w-4" />
            </div>
            <span className="text-[11px] font-bold uppercase tracking-wider text-muted-foreground/60">Current Space</span>
          </div>
          <p className="text-2xl font-bold mt-3 text-foreground truncate">
            {spaces.find(s => s.id === currentSpaceId)?.name || "--"}
          </p>
        </div>

        <div className="rounded-lg border border-border bg-background p-4 shadow-sm group hover:border-border/80 transition-all">
          <div className="flex items-center gap-3">
            <div className="rounded-md bg-muted/50 p-2 text-muted-foreground group-hover:text-violet-600 transition-all">
              <FileText className="h-4 w-4" />
            </div>
            <span className="text-[11px] font-bold uppercase tracking-wider text-muted-foreground/60">Total Documents</span>
          </div>
          <p className="text-2xl font-bold mt-3 text-foreground">{totalDocs}</p>
        </div>

        <div className="rounded-lg border border-border bg-background p-4 shadow-sm group hover:border-border/80 transition-all">
          <div className="flex items-center gap-3">
            <div className="rounded-md bg-muted/50 p-2 text-muted-foreground group-hover:text-violet-600 transition-all">
              <HistoryIcon className="h-4 w-4" />
            </div>
            <span className="text-[11px] font-bold uppercase tracking-wider text-muted-foreground/60">Recent Activity</span>
          </div>
          <p className="text-2xl font-bold mt-3 text-foreground">--</p>
        </div>
      </div>

      <div className="grid gap-8 lg:grid-cols-2">
        <div className="space-y-4">
          <div className="flex items-center justify-between px-1">
            <h3 className="text-lg font-semibold text-foreground">Recently Accessed</h3>
            <Link to="/spaces" className="text-xs font-semibold text-violet-600 hover:underline">View All</Link>
          </div>
          <div className="space-y-1">
            {spaces.slice(0, 3).map((space) => (
              <Link 
                key={space.id} 
                to="/$spaceId/dashboard" 
                params={{ spaceId: space.id }}
                onClick={() => setCurrentSpaceId(space.id)}
                className="flex items-center gap-3 rounded-md border border-border/40 bg-background p-3 shadow-sm transition-all hover:border-border/80 group"
              >
                <SpaceIcon icon={space.icon} name={space.name} className="h-5 w-5 shadow-none border-none bg-muted/30" iconClassName="h-4 w-4" />
                <div className="flex-1 min-w-0">
                  <h4 className="font-semibold text-sm text-foreground group-hover:text-violet-600 transition-colors">{space.name}</h4>
                  <p className="text-[10px] text-muted-foreground uppercase tracking-widest">{space.visibility}</p>
                </div>
                <ArrowRight className="h-3 w-3 text-muted-foreground group-hover:text-violet-600 group-hover:translate-x-0.5 transition-all" />
              </Link>
            ))}
          </div>
        </div>

        <div className="rounded-xl border border-border bg-background p-8 flex flex-col items-center justify-center text-center space-y-6 shadow-sm">
          <div className="h-14 w-14 rounded-lg bg-violet-600/5 border border-violet-500/10 flex items-center justify-center">
            <PlusCircle className="h-7 w-7 text-violet-600" />
          </div>
          <div className="space-y-1">
            <h3 className="text-lg font-bold text-foreground">Need a new space?</h3>
            <p className="text-muted-foreground text-xs max-w-[240px]">Create a new workspace to organize your research, team, or project.</p>
          </div>
          <Link to="/spaces" className="inline-flex h-9 items-center justify-center rounded-lg bg-violet-600 px-6 text-xs font-semibold text-white shadow-sm transition-all hover:bg-violet-700 active:scale-95">
            Create Space
          </Link>
        </div>
      </div>
    </div>
  );
}

function StatCard({ title, value, icon: Icon }: { title: string; value: any; icon: any }) {
  return (
    <div className="rounded-xl border border-border bg-card p-6 shadow-sm">
      <div className="flex items-center gap-4">
        <div className="rounded-lg bg-muted p-2.5 text-muted-foreground">
          <Icon className="h-5 w-5" />
        </div>
        <div>
          <p className="text-sm font-medium text-muted-foreground">{title}</p>
          <p className="text-2xl font-bold text-foreground">{value}</p>
        </div>
      </div>
    </div>
  );
}
