import { useState } from "react";
import { Link, useRouterState, useNavigate } from "@tanstack/react-router";
import {
  LayoutDashboard, Library, StickyNote, Bookmark, History as HistoryIcon,
  Sparkles, Settings as SettingsIcon, User, ChevronLeft, BarChart3,
  ExternalLink, Plus, Star, Users as UsersIcon, FolderKanban,
  MessageSquare, PenTool, Zap, ArrowLeft
} from "lucide-react";
import { useSpaceStore } from "@/lib/spaces-store";
import { cn } from "@/lib/utils";
import { Hint } from "@/components/ui/hint";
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


type Item = { to: string; label: string; icon: React.ElementType; color?: string };

const NAV: Item[] = [
  { to: "/dashboard",          label: "Analytics",      icon: BarChart3       },
  { to: "/spaces",             label: "My Workspaces",  icon: FolderKanban    },
  { to: "/shared",             label: "Shared with me", icon: UsersIcon      },
  { to: "/starred",            label: "Starred",        icon: Star           },
  { to: "/$spaceId/dashboard", label: "Dashboard",       icon: LayoutDashboard },
  { to: "/$spaceId/library",   label: "Library",         icon: Library         },
  { to: "/$spaceId/notes",     label: "Notes",           icon: StickyNote      },
  { to: "/$spaceId/bookmarks", label: "Bookmarks",       icon: Bookmark        },
  { to: "/$spaceId/history",   label: "History",         icon: HistoryIcon     },
  { to: "/$spaceId/ai-chat",   label: "AI Chat",         icon: Sparkles        },
  { to: "/$spaceId/members",   label: "Members",         icon: UsersIcon       },
];

const FOOT: Item[] = [
  { to: "/settings", label: "Settings", icon: SettingsIcon },
  { to: "/profile",  label: "Profile",  icon: User         },
];

export function DashboardSidebar() {
  const path = useRouterState({ select: (r) => r.location.pathname });
   const { spaces, currentSpaceId, setCurrentSpaceId } = useSpaceStore();
  const navigate = useNavigate();
  const currentSpace = spaces.find(s => s.id === currentSpaceId);
  const [collapsed, setCollapsed] = useState(false);
  const [createSpaceOpen, setCreateSpaceOpen] = useState(false);

  const isActive = (to: string) => {
    const resolvedTo = to.replace("/$spaceId", `/${currentSpaceId}`);
    return path === resolvedTo || path.startsWith(resolvedTo + "/");
  };

  const segments = path.split("/").filter(Boolean);
  const isGlobalPage = segments.length === 0 || ["dashboard", "spaces", "profile", "settings", "shared", "starred"].includes(segments[0]);
  const showWorkspaceNav = !isGlobalPage && currentSpaceId;
  const showGeneralNav = isGlobalPage;

  return (
    <aside
      className={cn(
        "sticky top-14 hidden h-[calc(100vh-3.5rem)] shrink-0 flex-col border-r border-border bg-background transition-[width] duration-200 ease-in-out md:flex",
        collapsed ? "w-14" : "w-60",
      )}
    >
      <div className={cn("flex items-center", collapsed ? "flex-col py-4 gap-4" : "h-12 px-4 justify-between")}>
        {!collapsed && (
          !isGlobalPage ? (
            <Link 
              to="/dashboard" 
              className="flex items-center gap-1.5 text-[10px] font-bold uppercase tracking-[0.2em] text-violet-600 hover:text-violet-700 transition-colors group"
            >
              <ArrowLeft className="h-3 w-3 transition-transform group-hover:-translate-x-0.5" />
              Back to Home
            </Link>
          ) : (
            <span className="text-[10px] font-bold uppercase tracking-[0.2em] text-foreground/40">
              Overview
            </span>
          )
        )}

        <div className={cn("flex items-center gap-1", collapsed && "flex-col")}>
          {collapsed && !isGlobalPage && (
            <Hint label="Back to Home" side="right">
              <Link
                to="/dashboard"
                className="flex h-8 w-8 items-center justify-center rounded-md text-violet-600 hover:bg-violet-50 transition-all active:scale-95 shadow-sm border border-violet-100"
              >
                <ArrowLeft className="h-4 w-4" />
              </Link>
            </Hint>
          )}

          <Hint label={collapsed ? "Expand sidebar" : "Collapse sidebar"} side="right">
            <button
              onClick={() => setCollapsed((c) => !c)}
              className="inline-flex h-8 w-8 items-center justify-center rounded-md text-muted-foreground transition-all hover:bg-muted hover:text-foreground active:scale-95"
            >
              <ChevronLeft className={cn("h-4 w-4 transition-transform duration-200", collapsed && "rotate-180")} />
            </button>
          </Hint>
        </div>
      </div>

      <div className="mx-3 h-px bg-border/60" />

      <nav className="flex-1 overflow-y-auto px-2 py-3 space-y-6 sidebar-scrollbar">
        {showGeneralNav && (
          <div>
            {!collapsed && (
              <span className="px-4 text-[10px] font-bold uppercase tracking-[0.2em] text-foreground/40">
                General
              </span>
            )}
            <div className="mt-2">
              <NavGroup items={NAV.slice(0, 4)} collapsed={collapsed} isActive={isActive} currentSpaceId={currentSpaceId} />
            </div>
          </div>
        )}

        {showWorkspaceNav && (
          <div>
            {!collapsed && (
              <span className="px-4 text-[10px] font-bold uppercase tracking-[0.2em] text-muted-foreground/30">
                Workspace
              </span>
            )}
            <div className="mt-2">
              <NavGroup items={NAV.slice(4)} collapsed={collapsed} isActive={isActive} currentSpaceId={currentSpaceId} />
            </div>
          </div>
        )}

        {showGeneralNav && (
          <div>
            {!collapsed && (
              <div className="flex items-center justify-between px-4 mb-2">
                <span className="text-[10px] font-bold uppercase tracking-[0.2em] text-foreground/40">
                  Workspaces
                </span>
                <Hint label="Create new workspace" side="top">
                  <button 
                    onClick={() => setCreateSpaceOpen(true)}
                    className="p-1 rounded hover:bg-muted text-muted-foreground transition-colors"
                  >
                    <Plus className="h-3 w-3" />
                  </button>
                </Hint>
              </div>
            )}
            <div className={cn("space-y-1", !collapsed && "mt-2")}>
              {spaces.map(space => (
                <Hint key={space.id} label={space.name} side="right" disabled={!collapsed}>
                  <Link
                    to="/$spaceId/dashboard"
                    params={{ spaceId: space.id }}
                    onClick={() => setCurrentSpaceId(space.id)}
                    className={cn(
                      "group relative flex h-9 w-full items-center rounded-md text-sm font-medium transition-all",
                      collapsed ? "justify-center px-0" : "gap-3 px-3 mx-1 w-[calc(100%-8px)]",
                      space.id === currentSpaceId
                        ? "bg-muted text-foreground"
                        : "text-muted-foreground hover:bg-muted/50 hover:text-foreground",
                    )}
                  >
                    <SpaceIcon 
                      icon={space.icon} 
                      name={space.name} 
                      className={cn(
                        "h-4 w-4 shrink-0 shadow-none border-none bg-transparent transition-transform group-hover:scale-110",
                        space.id === currentSpaceId ? "text-violet-600" : "text-muted-foreground"
                      )} 
                      iconClassName="h-3.5 w-3.5" 
                    />
                    {!collapsed && <span className="truncate flex-1">{space.name}</span>}
                    
                    {!collapsed && (
                      <div className="flex items-center gap-1 opacity-0 group-hover:opacity-100 transition-opacity">
                        <a 
                          href={`/${space.id}/dashboard`} 
                          target="_blank" 
                          rel="noopener noreferrer"
                          onClick={(e) => e.stopPropagation()}
                          className="p-1 rounded text-muted-foreground hover:bg-muted hover:text-violet-600 transition-colors"
                        >
                          <ExternalLink className="h-3 w-3" />
                        </a>
                      </div>
                    )}
                    {space.id === currentSpaceId && !collapsed && (
                      <div className="absolute left-0 top-1/2 -translate-y-1/2 h-4 w-0.5 bg-violet-600 rounded-full" />
                    )}
                  </Link>
                </Hint>
              ))}

              {collapsed && (
                <Hint label="Create new workspace" side="right">
                  <button 
                    onClick={() => setCreateSpaceOpen(true)}
                    className="mx-auto flex h-10 w-10 items-center justify-center rounded-xl border border-dashed border-border text-muted-foreground hover:border-violet-500/50 hover:text-violet-600 hover:bg-violet-50/50 dark:hover:bg-violet-900/10 transition-all"
                  >
                    <Plus className="h-4 w-4" />
                  </button>
                </Hint>
              )}
            </div>
          </div>
        )}
        {showGeneralNav && (
          <div className="pt-4 mt-4 border-t border-border/40">
            {!collapsed && (
              <span className="px-4 text-[10px] font-bold uppercase tracking-[0.2em] text-foreground/40 block mb-2">
                Quick Go
              </span>
            )}
            <div className="space-y-1">
              <DropdownMenu>
                <DropdownMenuTrigger asChild>
                  <button className={cn(
                    "flex h-9 w-full items-center rounded-md text-sm font-medium transition-all group",
                    collapsed ? "justify-center px-0" : "px-3 text-muted-foreground hover:bg-muted/50 hover:text-foreground"
                  )}>
                    <MessageSquare className="h-4 w-4 shrink-0 transition-colors group-hover:text-violet-600" />
                    {!collapsed && <span className="ml-3 truncate flex-1 text-left">AI Chat</span>}
                    {!collapsed && <ChevronLeft className="h-3 w-3 opacity-0 group-hover:opacity-40 transition-opacity -rotate-90" />}
                  </button>
                </DropdownMenuTrigger>
                <DropdownMenuContent align="start" side={collapsed ? "right" : "right"} className="w-56 ml-2">
                  <DropdownMenuLabel>Select Workspace</DropdownMenuLabel>
                  <DropdownMenuSeparator />
                  {spaces.map(s => (
                    <DropdownMenuItem key={s.id} onClick={() => {
                      setCurrentSpaceId(s.id);
                      window.open(`/${s.id}/ai-chat`, '_blank');
                    }}>
                      <SpaceIcon icon={s.icon} name={s.name} className="h-4 w-4 mr-2" />
                      <span className="truncate">{s.name}</span>
                    </DropdownMenuItem>
                  ))}
                </DropdownMenuContent>
              </DropdownMenu>

              <DropdownMenu>
                <DropdownMenuTrigger asChild>
                  <button className={cn(
                    "flex h-9 w-full items-center rounded-md text-sm font-medium transition-all group",
                    collapsed ? "justify-center px-0" : "px-3 text-muted-foreground hover:bg-muted/50 hover:text-foreground"
                  )}>
                    <PenTool className="h-4 w-4 shrink-0 transition-colors group-hover:text-violet-600" />
                    {!collapsed && <span className="ml-3 truncate flex-1 text-left">Editor</span>}
                    {!collapsed && <ChevronLeft className="h-3 w-3 opacity-0 group-hover:opacity-40 transition-opacity -rotate-90" />}
                  </button>
                </DropdownMenuTrigger>
                <DropdownMenuContent align="start" side={collapsed ? "right" : "right"} className="w-56 ml-2">
                  <DropdownMenuLabel>Select Workspace</DropdownMenuLabel>
                  <DropdownMenuSeparator />
                  {spaces.map(s => (
                    <DropdownMenuItem key={s.id} onClick={() => {
                      setCurrentSpaceId(s.id);
                      window.open(`/${s.id}/dashboard`, '_blank');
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
      </nav>

      <div className="mx-3 h-px bg-border/50" />
      <div className="px-2 py-3">
        {showWorkspaceNav ? (
          <NavGroup 
            items={[
              { to: "/$spaceId/settings", label: "Settings", icon: SettingsIcon },
              { to: "/profile", label: "Profile", icon: User }
            ]} 
            collapsed={collapsed} 
            isActive={isActive} 
            currentSpaceId={currentSpaceId} 
          />
        ) : (
          <NavGroup items={FOOT} collapsed={collapsed} isActive={isActive} currentSpaceId={currentSpaceId} />
        )}
      </div>
      <CreateSpaceModal open={createSpaceOpen} onOpenChange={setCreateSpaceOpen} />
    </aside>
  );
}

function NavGroup({
  items, collapsed, isActive, currentSpaceId
}: { items: Item[]; collapsed: boolean; isActive: (s: string) => boolean; currentSpaceId: string | null }) {
  return (
    <ul className="space-y-1">
      {items.map((it) => {
        const active = isActive(it.to);
        return (
          <li key={it.to}>
            <Hint label={it.label} side="right" disabled={!collapsed}>
              <Link
                to={it.to as any}
                params={{ spaceId: currentSpaceId || "default" } as any}
                className={cn(
                  "group relative flex h-9 items-center rounded-md text-sm font-medium transition-all px-3",
                  active
                    ? "bg-muted text-foreground"
                    : "text-muted-foreground/80 hover:bg-muted/50 hover:text-foreground",
                )}
              >
                <it.icon className={cn(
                  "h-4 w-4 shrink-0 transition-colors",
                  active ? "text-violet-600" : "group-hover:text-foreground"
                )} />
                {!collapsed && <span className="ml-3 truncate">{it.label}</span>}
                {active && !collapsed && (
                  <div className="absolute left-0 top-1/2 -translate-y-1/2 h-4 w-0.5 bg-violet-600 rounded-full" />
                )}
              </Link>
            </Hint>
          </li>
        );
      })}
    </ul>
  );
}
