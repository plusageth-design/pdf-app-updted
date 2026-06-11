import { Link, useRouterState } from "@tanstack/react-router";
import { FileText, Bookmark, StickyNote, Clock, Save, ChevronLeft, ChevronRight, Plus, Sparkles, Settings, LogOut, LogIn } from "lucide-react";
import { cn } from "@/lib/utils";
import { useSpaceStore } from "@/lib/spaces-store";
import { fetchLibrary, type LibraryItem } from "@/lib/pdf-store";
import { getSavedIds, type Bookmark as Bm, type Note } from "@/lib/annotation-store";
import { useEffect, useState } from "react";
import { usePowerMode, setPowerMode } from "@/lib/power-mode-store";
import { useProfile } from "@/lib/profile-store";
import { supabase } from "@/integrations/client";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuLabel, DropdownMenuSeparator, DropdownMenuTrigger } from "@/components/ui/dropdown-menu";
import { Hint } from "@/components/ui/hint";
import { PdfThumbnail } from "@/components/PdfThumbnail";

type Section = "files" | "saved" | "bookmarks" | "notes" | "recent";

export function EditorSidebar({
  collapsed,
  onToggle,
  bookmarks,
  notes,
  currentId,
  onJumpPage,
  isMobile,
}: {
  collapsed: boolean;
  onToggle: () => void;
  bookmarks: Bm[];
  notes: Note[];
  currentId: string;
  onJumpPage: (p: number) => void;
  isMobile?: boolean;
}) {
  const [section, setSection] = useState<Section>("files");
  const power = usePowerMode();
  const { currentSpaceId } = useSpaceStore();
  const profile = useProfile();
  const isGuest = profile.name === "Guest";

  const handleSignOut = async () => {
    await supabase.auth.signOut();
    window.location.href = "/";
  };

  const [mounted, setMounted] = useState(false);
  const [library, setLibrary] = useState<LibraryItem[]>([]);
  const [saved, setSaved] = useState<string[]>([]);

  const navItems: { key: Section; label: string; icon: React.ElementType }[] = [
    { key: "files", label: "My PDFs", icon: FileText },
    { key: "saved", label: "Saved", icon: Save },
    { key: "bookmarks", label: "Bookmarks", icon: Bookmark },
    { key: "notes", label: "My Notes", icon: StickyNote },
    { key: "recent", label: "Recent", icon: Clock },
  ];

  useEffect(() => {
    setMounted(true);
    setSaved(getSavedIds());
    fetchLibrary().then(lib => setLibrary(lib));
  }, [currentId]);

  const savedItems = library.filter((r) => saved.includes(r.id));

  return (
    <aside className="relative flex h-full w-full flex-col border-r border-border bg-card/40 backdrop-blur transition-all duration-300">
      <div className="flex h-12 items-center justify-between border-b border-border px-2">
        <Link
          to="/$spaceId/dashboard"
          params={{ spaceId: currentSpaceId || "default" } as any}
          className="flex items-center gap-2 px-2 text-sm font-semibold"
        >
          <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-md bg-gradient-to-br from-primary to-primary-glow text-primary-foreground text-[10px] font-bold">I</span>
          {!collapsed && <span>Inkwell</span>}
        </Link>
      </div>

      {/* Section nav */}
      <nav className="flex flex-col gap-0.5 p-2 flex-1 overflow-y-auto">
        {navItems.map(({ key, label, icon: Icon }) => (
          <Hint key={key} label={label} side="right" sideOffset={10} disabled={!collapsed}>
            <button
              onClick={() => setSection(key)}
              className={cn(
                "group flex items-center gap-3 rounded-lg px-2.5 py-2 text-sm transition",
                section === key
                  ? "bg-primary/10 text-primary font-medium"
                  : "text-muted-foreground hover:bg-muted hover:text-foreground",
              )}
            >
              <Icon className="h-4 w-4 shrink-0" />
              {!collapsed && <span className="truncate">{label}</span>}
            </button>
          </Hint>
        ))}

        {/* Content Area */}
        {!collapsed && (
          <div className="mt-2 border-t border-border/50 pt-2 px-0.5">
            {!mounted ? (
              <p className="px-2 text-[10px] text-muted-foreground">Loading…</p>
            ) : section === "files" || section === "recent" ? (
              <FileList items={library} currentId={currentId} />
            ) : section === "saved" ? (
              <FileList items={savedItems} currentId={currentId} />
            ) : section === "bookmarks" ? (
              <ListBlock
                empty="No bookmarks yet"
                items={bookmarks.map((b) => ({
                  key: b.id,
                  primary: b.label,
                  secondary: `Page ${b.page}`,
                  onClick: () => onJumpPage(b.page),
                }))}
              />
            ) : (
              <ListBlock
                empty="No notes yet"
                items={notes.map((n) => ({
                  key: n.id,
                  primary: n.text.slice(0, 60) || "Untitled note",
                  secondary: `Page ${n.page}`,
                  onClick: () => onJumpPage(n.page),
                }))}
              />
            )}
          </div>
        )}
      </nav>

      {/* Footer Tools */}
      <div className="mt-auto border-t border-border p-2 space-y-1">
        <div className="flex flex-col gap-1 px-1 mb-2">
          <Hint label="Advanced Editor" side="right" sideOffset={10} disabled={!collapsed}>
            <button
              onClick={() => setPowerMode(!power)}
              className="group flex items-center gap-2 rounded-md px-2 py-1.5 text-xs text-muted-foreground transition-colors hover:bg-muted hover:text-foreground"
            >
              <Settings className="h-3.5 w-3.5" />
              {!collapsed && <span>Advanced Editor</span>}
              {!collapsed && <span className={cn("ml-auto h-1.5 w-1.5 rounded-full", power ? "bg-primary" : "bg-border group-hover:bg-primary/50")} />}
            </button>
          </Hint>
          <Hint label="Open new PDF" side="right" sideOffset={10} disabled={!collapsed}>
            <button
              onClick={() => window.open("/", "_blank")}
              className="flex items-center gap-2 rounded-md px-2 py-1.5 text-xs text-muted-foreground transition-colors hover:bg-muted hover:text-foreground"
            >
              <Plus className="h-3.5 w-3.5" />
              {!collapsed && <span>Open new PDF</span>}
            </button>
          </Hint>
        </div>

        <DropdownMenu>
          <DropdownMenuTrigger asChild>
            <button className={cn(
              "flex items-center gap-2 w-full rounded-lg p-1.5 transition-colors hover:bg-muted overflow-hidden",
              collapsed ? "justify-center" : "px-2"
            )}>
              <Avatar className="h-7 w-7 shrink-0 border border-border/50">
                <AvatarImage src={profile.avatarDataUrl} />
                <AvatarFallback className="text-[10px] bg-primary/5 text-primary">
                  {profile.name.slice(0, 2).toUpperCase()}
                </AvatarFallback>
              </Avatar>
              {!collapsed && (
                <div className="flex flex-1 flex-col items-start min-w-0 overflow-hidden">
                  <span className="truncate w-full text-xs font-semibold text-foreground leading-none">{profile.name}</span>
                  <span className="truncate w-full text-[10px] text-muted-foreground mt-0.5">{profile.email || "Guest User"}</span>
                </div>
              )}
            </button>
          </DropdownMenuTrigger>
          <DropdownMenuContent align={collapsed ? "center" : "end"} className="w-56" side={collapsed ? "right" : "bottom"}>
            <DropdownMenuLabel>My Account</DropdownMenuLabel>
            <DropdownMenuSeparator />
            <DropdownMenuItem onClick={() => window.location.href = "/settings"}>
              <Settings className="mr-2 h-4 w-4" />
              Settings
            </DropdownMenuItem>
            <DropdownMenuSeparator />
            {isGuest ? (
              <DropdownMenuItem onClick={() => window.location.href = "/auth"}>
                <LogIn className="mr-2 h-4 w-4" />
                Sign In
              </DropdownMenuItem>
            ) : (
              <DropdownMenuItem onClick={handleSignOut} className="text-destructive focus:text-destructive">
                <LogOut className="mr-2 h-4 w-4" />
                Sign Out
              </DropdownMenuItem>
            )}
          </DropdownMenuContent>
        </DropdownMenu>
      </div>
    </aside>
  );
}

function FileList({ items, currentId }: { items: LibraryItem[]; currentId: string }) {
  if (!items.length) return <p className="px-2 text-xs text-muted-foreground">Nothing here yet.</p>;
  const { currentSpaceId } = useSpaceStore();

  return (
    <div className="flex flex-col gap-1">
      {items.map((item) => {
        const isActive = item.id === currentId;
        return (
          <Link
            key={item.id}
            to="/$spaceId/editor/$id"
            params={{ spaceId: currentSpaceId || "default", id: item.id } as any}
            className={cn(
              "group flex items-center gap-2.5 rounded-lg px-1.5 py-1.5 text-xs transition-all duration-150",
              isActive
                ? "bg-primary/10 text-primary font-medium"
                : "text-muted-foreground hover:bg-muted hover:text-foreground",
            )}
          >
            {/* PDF Cover Thumbnail — portrait card, A4-ratio */}
            <div className={cn(
              "relative h-10 w-[28px] shrink-0 overflow-hidden rounded-[3px] border bg-muted/30 shadow-sm transition-all duration-150",
              isActive
                ? "border-primary/50 shadow-primary/10"
                : "border-border/50 group-hover:border-border"
            )}>
              <PdfThumbnail item={item} />
            </div>

            {/* File name */}
            <span className="truncate leading-tight flex-1">{item.name}</span>

            {/* Active dot */}
            {isActive && (
              <span className="ml-auto h-1.5 w-1.5 shrink-0 rounded-full bg-primary" />
            )}
          </Link>
        );
      })}
    </div>
  );
}

function ListBlock({ empty, items }: { empty: string; items: { key: string; primary: string; secondary: string; onClick: () => void }[] }) {
  if (!items.length) return <p className="px-2 text-xs text-muted-foreground">{empty}</p>;
  return (
    <div className="flex flex-col gap-1">
      {items.map((it) => (
        <button
          key={it.key}
          onClick={it.onClick}
          className="flex flex-col items-start gap-0.5 rounded-lg px-2.5 py-2 text-left hover:bg-muted transition"
        >
          <span className="line-clamp-1 text-xs font-medium">{it.primary}</span>
          <span className="text-[10px] text-muted-foreground">{it.secondary}</span>
        </button>
      ))}
    </div>
  );
}
