import { useEffect, useState } from "react";
import { Link, useRouterState } from "@tanstack/react-router";
import {
  BarChart3, FolderKanban, Users as UsersIcon, Star,
  LayoutDashboard, Library, StickyNote, Bookmark, History as HistoryIcon,
  Sparkles, Settings as SettingsIcon, User, BookOpen,
  MessageSquare, PenTool, ChevronLeft
} from "lucide-react";
import { useSpaceStore } from "@/lib/spaces-store";
import { Sheet, SheetContent, SheetHeader, SheetTitle } from "@/components/ui/sheet";
import { cn } from "@/lib/utils";
import { SpaceIcon } from "@/components/SpaceIcon";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";

import { CreateSpaceModal } from "@/components/modals/CreateSpaceModal";
import { Plus } from "lucide-react";

type Item = { to: string; label: string; icon: React.ElementType };

const GLOBAL_NAV: Item[] = [
  { to: "/dashboard", label: "Analytics", icon: BarChart3 },
  { to: "/spaces",    label: "My Workspaces", icon: FolderKanban },
  { to: "/shared",    label: "Shared with me", icon: UsersIcon },
  { to: "/starred",   label: "Starred", icon: Star },
];

const WORKSPACE_NAV: Item[] = [
  { to: "/$spaceId/dashboard", label: "Dashboard", icon: LayoutDashboard },
  { to: "/$spaceId/library",   label: "Library",   icon: Library         },
  { to: "/$spaceId/notes",     label: "Notes",     icon: StickyNote      },
  { to: "/$spaceId/bookmarks", label: "Bookmarks", icon: Bookmark        },
  { to: "/$spaceId/history",   label: "History",   icon: HistoryIcon     },
  { to: "/$spaceId/ai-chat",   label: "AI Chat",   icon: Sparkles        },
];
const FOOT: Item[] = [
  { to: "/settings", label: "Settings", icon: SettingsIcon },
  { to: "/profile",  label: "Profile",  icon: User         },
];

export function MobileNav({ open, onOpenChange }: { open: boolean; onOpenChange: (v: boolean) => void }) {
  const path = useRouterState({ select: (r) => r.location.pathname });
  const { spaces, currentSpaceId, setCurrentSpaceId } = useSpaceStore();
  const [createSpaceOpen, setCreateSpaceOpen] = useState(false);

  useEffect(() => { if (open) onOpenChange(false); /* eslint-disable-next-line */ }, [path]);

  const isActive = (to: string) => {
    const resolvedTo = to.replace("/$spaceId", `/${currentSpaceId || "default"}`);
    return path === resolvedTo || path.startsWith(resolvedTo + "/");
  };

  const segments = path.split("/").filter(Boolean);
  const isGlobalPage = segments.length === 0 || ["dashboard", "spaces", "profile", "settings", "shared", "starred"].includes(segments[0]);
  const showWorkspaceNav = !isGlobalPage && currentSpaceId;
  const showGeneralNav = isGlobalPage;

  const renderItem = (it: Item) => {
    const active = isActive(it.to);
    return (
      <li key={it.to}>
        <Link
          to={it.to as any}
          params={{ spaceId: currentSpaceId || "default" } as any}
          className={cn(
            "flex h-10 items-center gap-3 rounded-lg px-3 text-sm transition-all",
            active
              ? "bg-muted text-foreground font-semibold"
              : "font-medium text-muted-foreground/80 hover:bg-muted/50 hover:text-foreground",
          )}
        >
          <it.icon className={cn("h-4 w-4 shrink-0", active ? "text-violet-600" : "")} />
          <span className="truncate">{it.label}</span>
        </Link>
      </li>
    );
  };

  return (
    <Sheet open={open} onOpenChange={onOpenChange}>
      <SheetContent side="left" className="w-[300px] p-0 border-r border-border/50">
        <SheetHeader className="border-b border-border/50 px-4 py-4">
          <SheetTitle className="flex items-center gap-2.5 text-sm font-semibold">
            <div className="flex h-8 w-8 items-center justify-center rounded-xl bg-gradient-to-br from-violet-500 to-violet-700 shadow-lg shadow-violet-500/20">
              <BookOpen className="h-4 w-4 text-white" />
            </div>
            Inkwell
          </SheetTitle>
        </SheetHeader>
        <nav className="flex h-[calc(100%-4rem)] flex-col overflow-y-auto px-2 py-4 space-y-6 sidebar-scrollbar">
          {showGeneralNav && (
            <div>
              <span className="px-4 text-[10px] font-bold uppercase tracking-[0.2em] text-foreground/40 block mb-2">
                General
              </span>
              <ul className="space-y-1">
                {GLOBAL_NAV.map(renderItem)}
              </ul>
            </div>
          )}

          {showWorkspaceNav && (
            <div>
              <span className="px-4 text-[10px] font-bold uppercase tracking-[0.2em] text-muted-foreground/30 block mb-2">
                Workspace
              </span>
              <ul className="space-y-1">
                {WORKSPACE_NAV.map(renderItem)}
              </ul>
            </div>
          )}

          <div>
            <div className="flex items-center justify-between px-4 mb-2">
              <span className="text-[10px] font-bold uppercase tracking-[0.2em] text-foreground/40">
                Workspaces
              </span>
              <button 
                onClick={() => setCreateSpaceOpen(true)}
                className="p-1 rounded hover:bg-muted text-muted-foreground transition-colors"
              >
                <Plus className="h-3.5 w-3.5" />
              </button>
            </div>
            <ul className="space-y-1">
              {spaces.map(space => (
                <li key={space.id}>
                  <Link
                    to="/$spaceId/dashboard"
                    params={{ spaceId: space.id }}
                    onClick={() => {
                      setCurrentSpaceId(space.id);
                      onOpenChange(false);
                    }}
                    className={cn(
                      "flex h-10 items-center gap-3 rounded-lg px-3 text-sm transition-all",
                      space.id === currentSpaceId
                        ? "bg-muted text-foreground font-semibold"
                        : "text-muted-foreground/80 hover:bg-muted/50 hover:text-foreground",
                    )}
                  >
                    <SpaceIcon 
                      icon={space.icon} 
                      name={space.name} 
                      className={cn(
                        "h-4 w-4 shrink-0 transition-transform group-hover:scale-110",
                        space.id === currentSpaceId ? "text-violet-600" : ""
                      )} 
                      iconClassName="h-3.5 w-3.5"
                    />
                    <span className="truncate flex-1">{space.name}</span>
                  </Link>
                </li>
              ))}
            </ul>
          </div>

          {showGeneralNav && (
            <div className="pt-4 border-t border-border/40">
              <span className="px-4 text-[10px] font-bold uppercase tracking-[0.2em] text-foreground/40 block mb-2">
                Quick Go
              </span>
              <div className="space-y-1">
                <DropdownMenu>
                  <DropdownMenuTrigger asChild>
                    <button className="flex h-10 w-full items-center rounded-lg text-sm font-medium transition-all px-3 text-muted-foreground/80 hover:bg-muted/50 hover:text-foreground group">
                      <MessageSquare className="h-4 w-4 shrink-0 transition-colors group-hover:text-violet-600" />
                      <span className="ml-3 truncate flex-1 text-left">AI Chat</span>
                    </button>
                  </DropdownMenuTrigger>
                  <DropdownMenuContent align="start" side="bottom" className="w-56 ml-2">
                    <DropdownMenuLabel>Select Workspace</DropdownMenuLabel>
                    <DropdownMenuSeparator />
                    {spaces.map(s => (
                      <DropdownMenuItem key={s.id} onClick={() => {
                        setCurrentSpaceId(s.id);
                        window.open(`/${s.id}/ai-chat`, '_blank');
                        onOpenChange(false);
                      }}>
                        <SpaceIcon icon={s.icon} name={s.name} className="h-4 w-4 mr-2" />
                        <span className="truncate">{s.name}</span>
                      </DropdownMenuItem>
                    ))}
                  </DropdownMenuContent>
                </DropdownMenu>

                <DropdownMenu>
                  <DropdownMenuTrigger asChild>
                    <button className="flex h-10 w-full items-center rounded-lg text-sm font-medium transition-all px-3 text-muted-foreground/80 hover:bg-muted/50 hover:text-foreground group">
                      <PenTool className="h-4 w-4 shrink-0 transition-colors group-hover:text-violet-600" />
                      <span className="ml-3 truncate flex-1 text-left">Editor</span>
                    </button>
                  </DropdownMenuTrigger>
                  <DropdownMenuContent align="start" side="bottom" className="w-56 ml-2">
                    <DropdownMenuLabel>Select Workspace</DropdownMenuLabel>
                    <DropdownMenuSeparator />
                    {spaces.map(s => (
                      <DropdownMenuItem key={s.id} onClick={() => {
                        setCurrentSpaceId(s.id);
                        window.open(`/${s.id}/dashboard`, '_blank');
                        onOpenChange(false);
                      }}>
                        <SpaceIcon icon={s.icon} name={s.name} className="h-4 w-4 mr-2" />
                        <span className="truncate">{s.name}</span>
                      </DropdownMenuItem>
                    ))}
                  </DropdownMenuContent>
                </DropdownMenu>
              </div>
            </div>
          )}

          <div className="mt-auto pt-4 border-t border-border/40">
            <ul className="space-y-1">
              {FOOT.map(renderItem)}
            </ul>
          </div>
        </nav>
      </SheetContent>
      <CreateSpaceModal open={createSpaceOpen} onOpenChange={setCreateSpaceOpen} />
    </Sheet>
  );
}
