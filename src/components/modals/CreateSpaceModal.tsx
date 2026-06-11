import { useState } from "react";
import { Dialog, DialogContent } from "@/components/ui/dialog";
import { useSpaceStore } from "@/lib/spaces-store";
import { Loader2, Plus, Building, Code, Brush, BookOpen, Briefcase, Smile, Eye, EyeOff } from "lucide-react";
import { toast } from "sonner";
import { useNavigate } from "@tanstack/react-router";
import { cn } from "@/lib/utils";

const ICONS = [
  { id: "Building", icon: Building },
  { id: "Code", icon: Code },
  { id: "Brush", icon: Brush },
  { id: "BookOpen", icon: BookOpen },
  { id: "Briefcase", icon: Briefcase },
  { id: "Smile", icon: Smile },
];

export function CreateSpaceModal({
  open,
  onOpenChange,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
}) {
  const [name, setName] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [selectedIcon, setSelectedIcon] = useState<string>("Building");
  const [isSubmitting, setIsSubmitting] = useState(false);
  const { createSpace } = useSpaceStore();
  const navigate = useNavigate();

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim()) return;
    if (password.length < 6) {
      toast.error("Password is too weak. Minimum 6 characters required.");
      return;
    }
    
    setIsSubmitting(true);
    try {
      // By default, visibility is private. They can change it later.
      const newSpace = await createSpace(name.trim(), selectedIcon, "private", password.trim());
      toast.success("Workspace created!");
      onOpenChange(false);
      setName("");
      setPassword("");
      // Navigate to the new workspace's dashboard
      navigate({ 
        to: "/$spaceId/dashboard", 
        params: { spaceId: newSpace.id } as any 
      });
    } catch (err: any) {
      toast.error(err.message || "Failed to create workspace");
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent hideClose className="max-w-md p-0 overflow-hidden rounded-xl border border-border shadow-2xl">
        <form onSubmit={handleSubmit} className="flex flex-col">
          <div className="border-b border-border p-5 pb-4">
            <h2 className="text-lg font-semibold text-foreground">Create a new workspace</h2>
            <p className="mt-1 text-xs text-muted-foreground">Workspaces help you organize projects and permissions.</p>
          </div>

          <div className="p-5 space-y-5">
            <div className="space-y-2">
              <label className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">Workspace Name</label>
              <input
                autoFocus
                type="text"
                required
                placeholder="e.g. Design Team"
                value={name}
                onChange={(e) => setName(e.target.value)}
                className="flex h-9 w-full rounded-md border border-input bg-background px-3 py-1 text-sm shadow-sm transition-colors focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-primary"
              />
            </div>

            <div className="space-y-2">
              <label className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">Icon</label>
              <div className="flex flex-wrap gap-2">
                {ICONS.map((I) => {
                  const IconComp = I.icon;
                  const active = selectedIcon === I.id;
                  return (
                    <button
                      key={I.id}
                      type="button"
                      onClick={() => setSelectedIcon(I.id)}
                      className={cn(
                        "flex h-10 w-10 items-center justify-center rounded-lg border transition-all hover:scale-105 active:scale-95",
                        active 
                          ? "border-violet-600 bg-violet-100 text-violet-600 dark:bg-violet-900/30" 
                          : "border-border bg-background text-muted-foreground hover:bg-muted"
                      )}
                    >
                      <IconComp className="h-5 w-5" />
                    </button>
                  );
                })}
              </div>
            </div>

            <div className="space-y-2">
              <label className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">Workspace Password</label>
              <div className="relative">
                <input
                  type={showPassword ? "text" : "password"}
                  required
                  placeholder="Enter a strong secret code"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  className={cn(
                    "flex h-9 w-full rounded-md border border-input bg-background px-3 py-1 pr-10 text-sm shadow-sm transition-colors focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-primary",
                    password && password.length < 6 && "border-red-500 focus-visible:ring-red-500"
                  )}
                />
                <button
                  type="button"
                  onClick={() => setShowPassword(!showPassword)}
                  className="absolute right-3 top-1/2 -translate-y-1/2 text-muted-foreground hover:text-foreground transition-colors"
                >
                  {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                </button>
              </div>
              {password && password.length < 6 ? (
                <p className="text-[10px] text-red-500 font-medium">Password must be at least 6 characters for medium strength.</p>
              ) : (
                <p className="text-[10px] text-muted-foreground italic">Required to secure your workspace documents and notes.</p>
              )}
            </div>
          </div>

          <div className="flex items-center justify-end gap-2 border-t border-border bg-muted/20 p-4">
            <button
              type="button"
              onClick={() => onOpenChange(false)}
              className="rounded-md px-4 py-2 text-sm font-medium text-muted-foreground hover:bg-muted transition-colors"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={isSubmitting || !name.trim()}
              className="inline-flex h-9 items-center justify-center rounded-md bg-violet-600 px-4 py-2 text-sm font-medium text-white shadow-sm transition-colors hover:bg-violet-700 disabled:opacity-50"
            >
              {isSubmitting ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : <Plus className="mr-2 h-4 w-4" />}
              Create Workspace
            </button>
          </div>
        </form>
      </DialogContent>
    </Dialog>
  );
}
