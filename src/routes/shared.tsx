import { createFileRoute, Link } from "@tanstack/react-router";
import { Search, Clock, Shield, ArrowRight } from "lucide-react";
import { SpaceIcon } from "@/components/SpaceIcon";
import { useSpaceStore } from "@/lib/spaces-store";
import { supabase } from "@/integrations/client";
import { useEffect, useState } from "react";
import { formatDistanceToNow } from "date-fns";

export const Route = createFileRoute("/shared")({
  component: SharedPage,
});

function SharedPage() {
  const { spaces, setCurrentSpaceId } = useSpaceStore();
  const [userId, setUserId] = useState<string | null>(null);
  const [searchQuery, setSearchQuery] = useState("");

  useEffect(() => {
    supabase.auth.getUser().then(({ data }) => setUserId(data.user?.id || null));
  }, []);

  const sharedSpaces = spaces.filter(s => s.owner_id !== userId && userId);
  const filteredSpaces = sharedSpaces.filter(s => s.name.toLowerCase().includes(searchQuery.toLowerCase()));

  return (
    <div className="flex-1 space-y-8 p-6">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between border-b border-border/50 pb-8">
        <div>
          <h2 className="text-2xl font-bold tracking-tight text-foreground">Shared with me</h2>
          <p className="text-muted-foreground mt-1 text-sm">Workspaces and collections shared by your colleagues.</p>
        </div>
      </div>

      <div className="relative max-w-sm">
        <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-3.5 w-3.5 text-muted-foreground/60" />
        <input 
          type="text" 
          placeholder="Search shared workspaces..." 
          value={searchQuery}
          onChange={(e) => setSearchQuery(e.target.value)}
          className="h-9 w-full rounded-md border border-border bg-background pl-9 pr-4 text-sm transition-all focus:border-violet-500/50 focus:outline-none focus:ring-4 focus:ring-violet-500/5"
        />
      </div>

      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
        {filteredSpaces.map((space) => (
          <div key={space.id} className="group relative">
            <Link
              to="/$spaceId/dashboard" 
              params={{ spaceId: space.id }}
              onClick={() => setCurrentSpaceId(space.id)}
              className="flex h-full flex-col overflow-hidden rounded-lg border border-border bg-background shadow-sm transition-all duration-200 hover:shadow-md hover:border-border/80"
            >
              <div className="p-4">
                <div className="flex items-start justify-between mb-4">
                  <div className="relative">
                    <SpaceIcon icon={space.icon} name={space.name} className="h-10 w-10 text-lg shadow-none border border-border bg-muted/30" iconClassName="h-5 w-5" />
                    <div className="absolute -bottom-1 -right-1 flex h-4 w-4 items-center justify-center rounded-full bg-background border border-border">
                      <Shield className="h-2.5 w-2.5 text-violet-600" />
                    </div>
                  </div>
                  <div className="text-[10px] font-bold uppercase tracking-widest text-violet-600 bg-violet-600/10 px-1.5 py-0.5 rounded">
                    Collaborator
                  </div>
                </div>

                <h3 className="font-semibold text-base text-foreground group-hover:text-violet-600 transition-colors">
                  {space.name}
                </h3>
                
                <div className="mt-4 flex items-center gap-2 pt-3 border-t border-border/40 text-muted-foreground">
                  <Clock className="h-3 w-3" />
                  <span className="text-[10px] font-medium uppercase tracking-tight">Added {formatDistanceToNow(new Date(space.created_at))} ago</span>
                </div>
              </div>

              <div className="mt-auto border-t border-border/40 bg-muted/10 p-3">
                <div className="flex items-center justify-between text-[11px] font-medium text-violet-600">
                  <span>Enter Collection</span>
                  <ArrowRight className="h-3 w-3 group-hover:translate-x-0.5 transition-transform" />
                </div>
              </div>
            </Link>
          </div>
        ))}
      </div>
    </div>
  );
}
