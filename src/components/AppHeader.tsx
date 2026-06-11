import { useEffect, useState } from "react";
import { Link, useRouterState } from "@tanstack/react-router";
import { Search, BookOpen, Settings as SettingsIcon, User, Library, Menu, LogIn, Bell, PlusCircle, Sun, Moon, Laptop, Palette, FolderKanban, Keyboard, LogOut, TrendingUp, Users, Star } from "lucide-react";
import { GlobalSearchDialog } from "@/components/GlobalSearchDialog";
import { useSettings, setSettings } from "@/lib/settings-store";
import { useProfile } from "@/lib/profile-store";
import { useSpaceStore } from "@/lib/spaces-store";
import { supabase } from "@/integrations/client";
import { cn } from "@/lib/utils";
import {
  DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuLabel, DropdownMenuSeparator, DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { Tabs, TabsList, TabsTrigger, TabsContent } from "@/components/ui/tabs";
import { openNudge } from "@/lib/nudge-store";
import { Hint } from "@/components/ui/hint";
import { CreateSpaceModal } from "@/components/modals/CreateSpaceModal";
import { SpaceIcon } from "@/components/SpaceIcon";

export function AppHeader({ onOpenMobileNav }: { onOpenMobileNav?: () => void } = {}) {
  const [createSpaceOpen, setCreateSpaceOpen] = useState(false);
  const [open, setOpen] = useState(false);
  const [popoverOpen, setPopoverOpen] = useState(false);
  const [isLoggedIn, setIsLoggedIn] = useState(false);
  const profile = useProfile();
  const { spaces, currentSpaceId, setCurrentSpaceId } = useSpaceStore();
  const settings = useSettings();
  const currentSpace = spaces.find(s => s.id === currentSpaceId);
  const path = useRouterState({ select: (r) => r.location.pathname });

  useEffect(() => {
    supabase.auth.getSession().then(({ data: { session } }) => setIsLoggedIn(!!session));
    const { data: { subscription } } = supabase.auth.onAuthStateChange((_e, s) => setIsLoggedIn(!!s));
    return () => subscription.unsubscribe();
  }, []);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "k") { e.preventDefault(); setOpen((v) => !v); }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);

  const initials = (profile.name || "G").split(" ").map((s) => s[0]).slice(0, 2).join("").toUpperCase();
  const segments = path.split("/").filter(Boolean);
  const activePage = segments[0] || "home";
  const isGlobalPage = segments.length === 0 || ["dashboard", "spaces", "profile", "settings", "shared", "starred"].includes(segments[0]);

  return (
    <>
      <CreateSpaceModal open={createSpaceOpen} onOpenChange={setCreateSpaceOpen} />
      <header className="sticky top-0 z-50 h-14 w-full border-b border-border bg-background/80 backdrop-blur-xl">
        <div className="flex h-full w-full items-center gap-3 px-3 sm:px-4">

          {/* Mobile menu button */}
          {onOpenMobileNav && (
            <Hint label="Open navigation" side="bottom">
              <button
                onClick={onOpenMobileNav}
                className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-lg text-muted-foreground transition hover:bg-muted hover:text-foreground md:hidden"
              >
                <Menu className="h-5 w-5" />
              </button>
            </Hint>
          )}

          {/* Logo */}
          <Link 
            to={isLoggedIn ? "/dashboard" : "/" as any} 
            className="flex shrink-0 items-center gap-2.5"
          >
            <div className="flex h-8 w-8 items-center justify-center rounded-xl bg-gradient-to-br from-violet-500 to-violet-700 shadow-lg shadow-violet-500/25">
              <BookOpen className="h-4 w-4 text-white" />
            </div>
            <span className="hidden text-[15px] font-semibold tracking-tight text-foreground sm:inline">
              Inkwell
            </span>
          </Link>

          {/* Space Switcher / Breadcrumb */}
          {isLoggedIn && !isGlobalPage ? (
            <div className="hidden items-center sm:flex shrink-0">
              <span className="text-muted-foreground/40 mr-1.5">/</span>
              <DropdownMenu>
                <DropdownMenuTrigger asChild>
                  <button className="flex items-center gap-2 rounded-md bg-transparent px-2 py-1 text-sm font-medium hover:bg-muted transition-colors text-foreground">
                    <SpaceIcon icon={currentSpace?.icon} name={currentSpace?.name || ""} className="h-5 w-5" />
                    {currentSpace?.name || "Select Space"}
                    <svg className="h-4 w-4 text-muted-foreground" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 9l-7 7-7-7" />
                    </svg>
                  </button>
                </DropdownMenuTrigger>
                <DropdownMenuContent align="start" className="w-56">
                  <DropdownMenuLabel>Switch Workspace</DropdownMenuLabel>
                  <DropdownMenuSeparator />
                  {spaces.map(space => (
                    <DropdownMenuItem 
                      key={space.id} 
                      onClick={() => setCurrentSpaceId(space.id)}
                      className={space.id === currentSpaceId ? "bg-muted font-medium" : ""}
                    >
                      <SpaceIcon icon={space.icon} name={space.name} className="h-5 w-5 mr-2" />
                      {space.name}
                    </DropdownMenuItem>
                  ))}
                  <DropdownMenuSeparator />
                  <DropdownMenuItem asChild>
                    <Link to="/$spaceId/settings" params={{ spaceId: currentSpaceId || "" } as any} className="w-full cursor-pointer flex items-center">
                      <SettingsIcon className="mr-2 h-4 w-4" /> Space Settings
                    </Link>
                  </DropdownMenuItem>
                  <DropdownMenuItem asChild>
                    <Link to="/spaces" className="w-full cursor-pointer">
                      <FolderKanban className="mr-2 h-4 w-4" /> View all workspaces
                    </Link>
                  </DropdownMenuItem>
                  <DropdownMenuItem onClick={() => setCreateSpaceOpen(true)} className="w-full cursor-pointer">
                    <PlusCircle className="mr-2 h-4 w-4" /> Create new workspace
                  </DropdownMenuItem>
                </DropdownMenuContent>
              </DropdownMenu>
            </div>
          ) : (
            <div className="hidden items-center gap-1.5 sm:flex">
              <span className="text-muted-foreground/40">/</span>
              <span className="rounded-md bg-muted px-2.5 py-1 text-xs font-medium capitalize text-muted-foreground">
                {activePage.replace("-", " ")}
              </span>
            </div>
          )}

          {/* Search bar — centered */}
          <Hint label="Search (Ctrl+K)" side="bottom">
            <button
              onClick={() => setOpen(true)}
              className="mx-auto flex h-9 min-w-0 max-w-[520px] flex-1 items-center gap-2.5 rounded-xl border border-border bg-muted/50 px-3 text-left text-sm text-muted-foreground transition hover:border-primary/40 hover:bg-muted hover:text-foreground focus:outline-none"
            >
              <Search className="h-3.5 w-3.5 shrink-0" />
              <span className="hidden flex-1 truncate text-xs sm:inline">Search PDFs, notes, bookmarks…</span>
              <span className="flex-1 truncate text-xs sm:hidden">Search…</span>
              <kbd className="hidden rounded-md border border-border bg-background px-1.5 py-0.5 text-[10px] font-medium text-muted-foreground md:inline-block">
                ⌘K
              </kbd>
            </button>
          </Hint>

          {/* Right cluster */}
          <div className="flex shrink-0 items-center gap-1.5">
            {/* Notification bell placeholder */}
            <Hint label="Notifications" side="bottom">
              <button className="hidden h-9 w-9 items-center justify-center rounded-lg text-muted-foreground transition hover:bg-muted hover:text-foreground sm:inline-flex">
                <Bell className="h-4 w-4" />
              </button>
            </Hint>

            {/* Theme Switcher */}
            <DropdownMenu>
              <DropdownMenuTrigger asChild>
                <button className="flex h-9 w-9 items-center justify-center rounded-lg text-muted-foreground transition hover:bg-muted hover:text-foreground">
                  {settings.theme === "light" && <Sun className="h-4 w-4" />}
                  {settings.theme === "dark" && <Moon className="h-4 w-4" />}
                  {settings.theme === "system" && <Laptop className="h-4 w-4" />}
                </button>
              </DropdownMenuTrigger>
              <DropdownMenuContent align="end" className="w-40 p-1.5 shadow-2xl rounded-xl">
                <DropdownMenuLabel className="px-2 pb-2 text-[10px] font-bold uppercase tracking-widest text-muted-foreground/50">
                  Theme
                </DropdownMenuLabel>
                <DropdownMenuItem onClick={() => setSettings({ theme: "light" })} className={cn("flex items-center gap-2 rounded-lg p-2 cursor-pointer", settings.theme === "light" && "bg-primary/10 text-primary")}>
                  <Sun className="h-3.5 w-3.5" /> <span className="text-xs font-medium">Light</span>
                </DropdownMenuItem>
                <DropdownMenuItem onClick={() => setSettings({ theme: "dark" })} className={cn("flex items-center gap-2 rounded-lg p-2 cursor-pointer", settings.theme === "dark" && "bg-primary/10 text-primary")}>
                  <Moon className="h-3.5 w-3.5" /> <span className="text-xs font-medium">Dark</span>
                </DropdownMenuItem>
                <DropdownMenuItem onClick={() => setSettings({ theme: "system" })} className={cn("flex items-center gap-2 rounded-lg p-2 cursor-pointer", settings.theme === "system" && "bg-primary/10 text-primary")}>
                  <Laptop className="h-3.5 w-3.5" /> <span className="text-xs font-medium">System</span>
                </DropdownMenuItem>
              </DropdownMenuContent>
            </DropdownMenu>

            {!isLoggedIn ? (
              <button
                onClick={() => openNudge("Sign in to your account")}
                className="flex items-center gap-1.5 rounded-lg bg-violet-600 px-3 py-1.5 text-xs font-semibold text-white shadow-lg shadow-violet-600/25 transition hover:bg-violet-500 active:scale-95"
              >
                <LogIn className="h-3.5 w-3.5" />
                <span className="hidden sm:inline">Sign In</span>
              </button>
            ) : (
              <Popover open={popoverOpen} onOpenChange={setPopoverOpen}>
                <PopoverTrigger asChild>
                  <button
                    className="flex h-9 w-9 shrink-0 items-center justify-center overflow-hidden rounded-xl bg-muted ring-1 ring-border transition hover:ring-primary/50"
                  >
                    {profile.avatarDataUrl ? (
                      <img src={profile.avatarDataUrl} alt="" className="h-full w-full object-cover" />
                    ) : (
                      <span className="text-xs font-bold text-foreground">{initials}</span>
                    )}
                  </button>
                </PopoverTrigger>
                <PopoverContent
                  align="end"
                  className="w-56 p-0 overflow-hidden border border-border bg-background shadow-md rounded-xl"
                >
                  <ProfilePopoverContent initials={initials} onClose={() => setPopoverOpen(false)} />
                </PopoverContent>
              </Popover>
            )}
          </div>
        </div>
      </header>

      <GlobalSearchDialog open={open} onOpenChange={setOpen} />
    </>
  );
}

function ProfilePopoverContent({ initials, onClose }: { initials: string; onClose: () => void }) {
  const profile = useProfile();
  const { currentSpaceId } = useSpaceStore();
  const [activeTab, setActiveTab] = useState<"menu" | "shortcuts" | "stats">("menu");

  return (
    <div className="flex flex-col text-left">
      {/* Profile Header (Clean user details matching default style) */}
      <div className="px-3.5 py-2.5 flex flex-col min-w-0 border-b border-border/40">
        <p className="truncate text-sm font-semibold text-foreground">{profile.name}</p>
        {profile.email && <p className="truncate text-xs text-muted-foreground">{profile.email}</p>}
      </div>

      {/* Tabs (Clean text style, no background container, no shadows) */}
      <div className="flex px-3.5 pt-2 border-b border-border/40 gap-4">
        {(["menu", "shortcuts", "stats"] as const).map((tab) => (
          <button
            key={tab}
            onClick={() => setActiveTab(tab)}
            className={cn(
              "pb-2 text-sm font-medium capitalize transition-colors border-b-2 -mb-[1.5px]",
              activeTab === tab
                ? "border-primary text-foreground font-semibold"
                : "border-transparent text-muted-foreground hover:text-foreground"
            )}
          >
            {tab}
          </button>
        ))}
      </div>

      {/* Tab Content */}
      <div className="bg-background min-h-[160px]">
        {activeTab === "menu" && (
          <div className="p-1.5 space-y-0.5 max-h-[260px] overflow-y-auto">
            <Link
              to="/profile"
              onClick={onClose}
              className="flex items-center gap-2.5 rounded-lg cursor-pointer px-2.5 py-1.5 text-sm hover:bg-muted text-foreground transition-colors"
            >
              <User className="h-4 w-4 text-muted-foreground" /> 
              <span className="font-medium">Profile</span>
            </Link>

            <Link
              to="/settings"
              onClick={onClose}
              className="flex items-center gap-2.5 rounded-lg cursor-pointer px-2.5 py-1.5 text-sm hover:bg-muted text-foreground transition-colors"
            >
              <SettingsIcon className="h-4 w-4 text-muted-foreground" /> 
              <span className="font-medium">Settings</span>
            </Link>

            <div className="h-px bg-border/40 my-1" />

            <Link
              to="/spaces"
              onClick={onClose}
              className="flex items-center gap-2.5 rounded-lg cursor-pointer px-2.5 py-1.5 text-sm hover:bg-muted text-foreground transition-colors"
            >
              <FolderKanban className="h-4 w-4 text-muted-foreground" /> 
              <span className="font-medium">All Spaces</span>
            </Link>

            {currentSpaceId && (
              <>
                <Link
                  to="/$spaceId/settings"
                  params={{ spaceId: currentSpaceId } as any}
                  onClick={onClose}
                  className="flex items-center gap-2.5 rounded-lg cursor-pointer px-2.5 py-1.5 text-sm hover:bg-muted text-foreground transition-colors"
                >
                  <SettingsIcon className="h-4 w-4 text-muted-foreground" /> 
                  <span className="font-medium">Space Settings</span>
                </Link>

                <Link
                  to="/$spaceId/members"
                  params={{ spaceId: currentSpaceId } as any}
                  onClick={onClose}
                  className="flex items-center gap-2.5 rounded-lg cursor-pointer px-2.5 py-1.5 text-sm hover:bg-muted text-foreground transition-colors"
                >
                  <Users className="h-4 w-4 text-muted-foreground" /> 
                  <span className="font-medium">Space Members</span>
                </Link>
              </>
            )}

            <div className="h-px bg-border/40 my-1" />

            <Link
              to="/shared"
              onClick={onClose}
              className="flex items-center gap-2.5 rounded-lg cursor-pointer px-2.5 py-1.5 text-sm hover:bg-muted text-foreground transition-colors"
            >
              <Users className="h-4 w-4 text-muted-foreground" /> 
              <span className="font-medium">Shared with me</span>
            </Link>

            <Link
              to="/starred"
              onClick={onClose}
              className="flex items-center gap-2.5 rounded-lg cursor-pointer px-2.5 py-1.5 text-sm hover:bg-muted text-foreground transition-colors"
            >
              <Star className="h-4 w-4 text-muted-foreground" /> 
              <span className="font-medium">Starred</span>
            </Link>

            <div className="h-px bg-border/40 my-1" />

            <button
              onClick={async () => {
                onClose();
                await supabase.auth.signOut();
              }}
              className="w-full flex items-center gap-2.5 rounded-lg cursor-pointer px-2.5 py-1.5 text-sm hover:bg-red-500/10 text-red-600 transition-colors text-left font-medium"
            >
              <LogOut className="h-4 w-4 text-red-600" />
              <span>Sign Out</span>
            </button>
          </div>
        )}

        {activeTab === "shortcuts" && (
          <div className="max-h-[220px] overflow-y-auto p-3.5 space-y-3 text-sm">
            <div className="flex items-center justify-between">
              <span className="text-muted-foreground">Search</span>
              <kbd className="inline-flex h-5 items-center justify-center rounded border border-border bg-muted px-1.5 text-[10px] font-semibold text-muted-foreground shadow-sm">⌘K</kbd>
            </div>
            <div className="flex items-center justify-between">
              <span className="text-muted-foreground">Sidebar</span>
              <kbd className="inline-flex h-5 items-center justify-center rounded border border-border bg-muted px-1.5 text-[10px] font-semibold text-muted-foreground shadow-sm">⌘\</kbd>
            </div>
            <div className="flex items-center justify-between">
              <span className="text-muted-foreground">AI Panel</span>
              <kbd className="inline-flex h-5 items-center justify-center rounded border border-border bg-muted px-1.5 text-[10px] font-semibold text-muted-foreground shadow-sm">⌘I</kbd>
            </div>
            <div className="flex items-center justify-between">
              <span className="text-muted-foreground">Find</span>
              <kbd className="inline-flex h-5 items-center justify-center rounded border border-border bg-muted px-1.5 text-[10px] font-semibold text-muted-foreground shadow-sm">⌘F</kbd>
            </div>
            <div className="h-px bg-border/30 my-1" />
            <div className="flex items-center justify-between">
              <span className="text-muted-foreground">Select / Pen</span>
              <div className="flex gap-1">
                <kbd className="inline-flex h-5 items-center justify-center rounded border border-border bg-muted px-1.5 text-[10px] font-semibold text-muted-foreground shadow-sm">V</kbd>
                <kbd className="inline-flex h-5 items-center justify-center rounded border border-border bg-muted px-1.5 text-[10px] font-semibold text-muted-foreground shadow-sm">P</kbd>
              </div>
            </div>
            <div className="flex items-center justify-between">
              <span className="text-muted-foreground">Highlight / Note</span>
              <div className="flex gap-1">
                <kbd className="inline-flex h-5 items-center justify-center rounded border border-border bg-muted px-1.5 text-[10px] font-semibold text-muted-foreground shadow-sm">H</kbd>
                <kbd className="inline-flex h-5 items-center justify-center rounded border border-border bg-muted px-1.5 text-[10px] font-semibold text-muted-foreground shadow-sm">N</kbd>
              </div>
            </div>
          </div>
        )}

        {activeTab === "stats" && <ProfileStatsView />}
      </div>
    </div>
  );
}

function ProfileStatsView() {
  const { spaces, currentSpaceId } = useSpaceStore();
  const [pdfCount, setPdfCount] = useState<number | null>(null);
  const currentSpace = spaces.find((s) => s.id === currentSpaceId);

  useEffect(() => {
    import("@/lib/pdf-store").then(({ fetchLibrary }) => {
      fetchLibrary().then((lib) => {
        setPdfCount(lib.length);
      }).catch(() => setPdfCount(0));
    });
  }, []);

  return (
    <div className="p-3.5 space-y-3 text-sm">
      <div className="grid grid-cols-2 gap-2 text-left">
        <div className="rounded-lg border border-border/60 bg-muted/10 p-2 text-center">
          <p className="text-[10px] text-muted-foreground font-semibold uppercase tracking-wider">Spaces</p>
          <p className="text-base font-bold mt-0.5">{spaces.length}</p>
        </div>
        <div className="rounded-lg border border-border/60 bg-muted/10 p-2 text-center">
          <p className="text-[10px] text-muted-foreground font-semibold uppercase tracking-wider">PDFs</p>
          <p className="text-base font-bold mt-0.5">{pdfCount === null ? "..." : pdfCount}</p>
        </div>
      </div>
      {currentSpace && (
        <div className="rounded-lg border border-border/50 bg-muted/5 p-2.5 flex items-center justify-between text-left">
          <div className="flex items-center gap-2 min-w-0">
            <div className="flex h-6 w-6 shrink-0 items-center justify-center rounded bg-primary/10">
              <SpaceIcon icon={currentSpace.icon} name={currentSpace.name} className="h-3.5 w-3.5" />
            </div>
            <div className="text-left min-w-0">
              <p className="text-[9px] text-muted-foreground uppercase font-semibold tracking-wider">Active Space</p>
              <p className="text-xs font-semibold text-foreground truncate max-w-[100px]">{currentSpace.name}</p>
            </div>
          </div>
          <span className="h-1.5 w-1.5 rounded-full bg-emerald-500 shrink-0" />
        </div>
      )}
    </div>
  );
}

