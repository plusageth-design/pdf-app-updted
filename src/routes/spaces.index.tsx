import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { useSpaceStore } from "@/lib/spaces-store";
import { Globe, Lock, PlusCircle, Users, MoreVertical, Edit, Trash2, Share, Search, Clock, ShieldCheck, Activity, ExternalLink, ArrowRight } from "lucide-react";
import { formatDistanceToNow } from "date-fns";
import { cn } from "@/lib/utils";

export const Route = createFileRoute('/spaces/')({
  component: SpacesDashboard,
});

import { useState } from "react";
import { CreateSpaceModal } from "@/components/modals/CreateSpaceModal";
import { SharePopover } from "@/components/modals/ShareModal";
import { SpaceIcon } from "@/components/SpaceIcon";

function SpacesDashboard() {
  const { spaces, setCurrentSpaceId } = useSpaceStore();
  const [createSpaceOpen, setCreateSpaceOpen] = useState(false);
  const [searchQuery, setSearchQuery] = useState("");

  const filteredSpaces = spaces.filter(s => s.name.toLowerCase().includes(searchQuery.toLowerCase()));

  return (
    <div className="flex-1 space-y-8 p-6">
      <CreateSpaceModal open={createSpaceOpen} onOpenChange={setCreateSpaceOpen} />
      
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between border-b border-border/50 pb-8">
        <div>
          <h2 className="text-2xl font-bold tracking-tight text-foreground">Workspaces</h2>
          <p className="text-muted-foreground mt-1 text-sm">Manage your projects and collaborate with your team.</p>
        </div>
        <button 
          onClick={() => setCreateSpaceOpen(true)}
          className="inline-flex h-9 items-center justify-center rounded-md bg-violet-600 px-4 text-sm font-semibold text-white shadow-sm hover:bg-violet-700 transition-all active:scale-[0.98]"
        >
          <PlusCircle className="mr-2 h-4 w-4" />
          New Workspace
        </button>
      </div>

      <div className="flex items-center gap-4">
        <div className="relative flex-1 max-w-sm">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-3.5 w-3.5 text-muted-foreground/60" />
          <input 
            type="text" 
            placeholder="Search workspaces..." 
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            className="h-9 w-full rounded-md border border-border bg-background pl-9 pr-4 text-sm transition-all focus:border-violet-500/50 focus:outline-none focus:ring-4 focus:ring-violet-500/5"
          />
        </div>
        <div className="hidden sm:flex items-center gap-2 text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">
          <ShieldCheck className="h-3.5 w-3.5 text-emerald-600" />
          Production Environment
        </div>
      </div>

      <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
        {filteredSpaces.map((space) => (
          <div key={space.id} className="group relative">
            <div className="flex h-full flex-col overflow-hidden rounded-lg border border-border bg-background shadow-sm transition-all duration-200 hover:shadow-md hover:border-border/80">
              <div className="p-5">
                <div className="flex items-start justify-between mb-5">
                  <div className="relative">
                    <SpaceIcon icon={space.icon} name={space.name} className="h-10 w-10 text-lg shadow-none border border-border bg-muted/30" iconClassName="h-5 w-5" />
                    <div className="absolute -bottom-1 -right-1 flex h-4 w-4 items-center justify-center rounded-full bg-background border border-border">
                      {space.visibility === 'private' && <Lock className="h-2 w-2 text-muted-foreground" />}
                      {space.visibility === 'public' && <Globe className="h-2 w-2 text-muted-foreground" />}
                      {space.visibility === 'shareable' && <Users className="h-2 w-2 text-muted-foreground" />}
                    </div>
                  </div>
                  <div className="flex items-center gap-2">
                    <a 
                      href={`/${space.id}/dashboard`} 
                      target="_blank" 
                      rel="noopener noreferrer"
                      className="inline-flex h-8 w-8 items-center justify-center rounded-md border border-border bg-background text-muted-foreground transition-all hover:bg-muted hover:text-violet-600"
                    >
                      <ExternalLink className="h-4 w-4" />
                    </a>
                    <SpaceActions space={space} />
                  </div>
                </div>

                <Link
                  to="/$spaceId/dashboard" 
                  params={{ spaceId: space.id }}
                  onClick={() => setCurrentSpaceId(space.id)}
                  className="block"
                >
                  <h3 className="font-semibold text-lg text-foreground group-hover:text-violet-600 transition-colors truncate">
                    {space.name}
                  </h3>
                </Link>
                
                <div className="mt-4 flex flex-wrap gap-2">
                  <div className="text-[10px] font-bold uppercase tracking-widest text-muted-foreground/60 bg-muted/40 px-1.5 py-0.5 rounded border border-border/30">
                    {space.visibility}
                  </div>
                </div>
              </div>

              <Link
                to="/$spaceId/dashboard" 
                params={{ spaceId: space.id }}
                onClick={() => setCurrentSpaceId(space.id)}
                className="mt-auto border-t border-border/50 bg-muted/10 p-4 block"
              >
                <div className="flex items-center justify-between text-[11px] font-medium">
                  <div className="flex items-center gap-1.5 text-muted-foreground">
                    <Activity className="h-3 w-3" />
                    <span>Created {formatDistanceToNow(new Date(space.created_at))} ago</span>
                  </div>
                  <span className="flex items-center gap-1 text-violet-600 opacity-0 group-hover:opacity-100 transition-opacity font-semibold">
                    Open Space <ArrowRight className="h-3 w-3" />
                  </span>
                </div>
              </Link>
            </div>
          </div>
        ))}
        
        {spaces.length === 0 && (
          <div className="col-span-full py-12 text-center border-2 border-dashed border-border rounded-xl">
            <h3 className="text-lg font-semibold text-foreground">No Workspaces Found</h3>
            <p className="text-sm text-muted-foreground mt-2">You don't belong to any workspaces yet.</p>
            <button 
              onClick={() => setCreateSpaceOpen(true)}
              className="inline-flex items-center justify-center rounded-md bg-violet-600 px-4 py-2 text-sm font-medium text-white shadow mt-4"
            >
              <PlusCircle className="mr-2 h-4 w-4" />
              Create One Now
            </button>
          </div>
        )}
      </div>
    </div>
  );
}

import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { toast } from "sonner";

function SpaceActions({ space }: { space: any }) {
  const { deleteSpace } = useSpaceStore();
  const [open, setOpen] = useState(false);

  const handleDelete = async () => {
    if (confirm(`Are you sure you want to delete ${space.name}? This action cannot be undone.`)) {
      try {
        await deleteSpace(space.id);
        toast.success("Workspace deleted");
      } catch (err: any) {
        toast.error(err.message || "Failed to delete workspace");
      }
    }
  };

  return (
    <DropdownMenu open={open} onOpenChange={setOpen}>
      <DropdownMenuTrigger asChild>
        <button className="flex h-8 w-8 items-center justify-center rounded-md text-muted-foreground transition-colors hover:bg-muted hover:text-foreground">
          <MoreVertical className="h-4 w-4" />
        </button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" className="w-48">
        <DropdownMenuItem onClick={() => toast.info("Edit workspace coming soon!")}>
          <Edit className="mr-2 h-4 w-4" /> Edit Workspace
        </DropdownMenuItem>
        
        {/* We use a sub-menu style or just trigger the popover */}
        <SharePopover spaceId={space.id} side="left" align="start">
          <DropdownMenuItem onSelect={(e) => e.preventDefault()}>
            <Share className="mr-2 h-4 w-4" /> Share Workspace
          </DropdownMenuItem>
        </SharePopover>

        <DropdownMenuSeparator />
        <DropdownMenuItem onClick={handleDelete} className="text-red-600 hover:text-red-700 hover:bg-red-50 dark:hover:bg-red-950/50">
          <Trash2 className="mr-2 h-4 w-4" /> Delete Workspace
        </DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}

