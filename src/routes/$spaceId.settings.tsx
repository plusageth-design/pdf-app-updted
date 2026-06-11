import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { useSpaceStore } from "@/lib/spaces-store";
import { Settings as SettingsIcon, Save, Trash2, Shield, Globe, Lock, Share2, Info, ChevronLeft, Eye, EyeOff } from "lucide-react";
import { useState, useEffect } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { toast } from "sonner";
import { SpaceIcon } from "@/components/SpaceIcon";

export const Route = createFileRoute("/$spaceId/settings")({
  component: SpaceSettingsPage,
});

function SpaceSettingsPage() {
  const { spaceId } = Route.useParams();
  const { spaces, updateSpace, deleteSpace } = useSpaceStore();
  const space = spaces.find(s => s.id === spaceId);
  const navigate = useNavigate();

  const [name, setName] = useState(space?.name || "");
  const [icon, setIcon] = useState<string | null>(space?.icon || "violet-circle");
  const [showPasswordReset, setShowPasswordReset] = useState(false);
  const [newPassword, setNewPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);

  useEffect(() => {
    if (space) {
      setName(space.name);
      setIcon(space.icon);
    }
  }, [space]);

  if (!space) return <div className="p-8">Space not found</div>;

  const handleSave = () => {
    updateSpace(spaceId, { name, icon });
    toast.success("Space settings updated");
  };

  const handleUpdatePassword = async () => {
    if (newPassword.length < 6) {
      return toast.error("Password must be at least 6 characters");
    }
    await updateSpace(spaceId, { password: newPassword });
    toast.success("Workspace password updated successfully");
    setNewPassword("");
    setShowPasswordReset(false);
    setShowPassword(false);
  };

  const handleExport = () => {
    const data = {
      space,
      timestamp: new Date().toISOString(),
      version: "1.0"
    };
    const blob = new Blob([JSON.stringify(data, null, 2)], { type: "application/json" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `space-${space.name.toLowerCase().replace(/\s+/g, '-')}-export.json`;
    a.click();
    toast.success("Space data exported successfully");
  };

  const handleDelete = () => {
    if (confirm("Are you absolutely sure? This will permanently delete this space and all its contents. This action cannot be undone.")) {
      deleteSpace(spaceId);
      toast.success("Space deleted");
      navigate({ to: "/dashboard" });
    }
  };

  return (
    <div className="flex-1 space-y-8 p-6 lg:p-8">
      <div className="flex flex-col gap-1 border-b border-border/50 pb-8">
        <h2 className="text-2xl font-bold tracking-tight text-foreground flex items-center gap-3">
          <SettingsIcon className="h-6 w-6 text-violet-600" />
          Workspace Settings
        </h2>
        <p className="text-muted-foreground text-sm">
          Configuration for <span className="font-semibold text-foreground">{space.name}</span>
        </p>
      </div>

      <div className="grid gap-6">
        {/* General Settings */}
        <section className="bg-card rounded-2xl border border-border p-6 shadow-sm">
          <h3 className="text-sm font-semibold mb-6 flex items-center gap-2">
             General Information
          </h3>
          <div className="grid gap-6 sm:grid-cols-2">
            <div className="space-y-2">
              <label className="text-[11px] font-bold uppercase tracking-wider text-muted-foreground">Space Name</label>
              <Input 
                value={name} 
                onChange={(e) => setName(e.target.value)} 
                placeholder="My Awesome Project"
                className="h-11"
              />
            </div>

            <div className="space-y-2">
              <label className="text-[11px] font-bold uppercase tracking-wider text-muted-foreground">Space Identity</label>
              <div className="flex items-center gap-4 h-11 px-3 rounded-md border border-border bg-muted/30">
                <SpaceIcon icon={icon} name={name} className="h-5 w-5" />
                <span className="text-sm font-medium truncate">{name}</span>
              </div>
            </div>
          </div>
          <div className="mt-6 flex justify-end">
            <Button onClick={handleSave} className="gap-2 bg-violet-600 hover:bg-violet-700">
              <Save className="h-4 w-4" /> Save Changes
            </Button>
          </div>
        </section>

        {/* Security & Tools */}
        <div className="grid gap-6 md:grid-cols-2">
          <section className="bg-card rounded-2xl border border-border p-6 shadow-sm">
            <h3 className="text-sm font-semibold mb-4 flex items-center gap-2">
              <Lock className="h-4 w-4 text-violet-600" /> Security
            </h3>
            <p className="text-xs text-muted-foreground mb-6">Update your workspace password for enhanced privacy.</p>
            
            {!showPasswordReset ? (
              <Button variant="outline" onClick={() => setShowPasswordReset(true)} className="w-full justify-between group">
                Reset Workspace Password
                <ChevronLeft className="h-4 w-4 rotate-180 group-hover:translate-x-0.5 transition-transform" />
              </Button>
            ) : (
              <div className="space-y-3 animate-in fade-in slide-in-from-top-2 duration-300">
                <div className="relative">
                  <Input 
                    type={showPassword ? "text" : "password"} 
                    placeholder="Enter new 6+ digit password" 
                    value={newPassword}
                    onChange={(e) => setNewPassword(e.target.value)}
                    className="h-10 pr-10"
                    autoFocus
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword(!showPassword)}
                    className="absolute right-3 top-1/2 -translate-y-1/2 text-muted-foreground hover:text-foreground transition-colors"
                  >
                    {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                  </button>
                </div>
                <div className="flex gap-2">
                  <Button onClick={handleUpdatePassword} className="flex-1 bg-violet-600 hover:bg-violet-700 h-10">Save New Password</Button>
                  <Button variant="ghost" onClick={() => { setShowPasswordReset(false); setShowPassword(false); }} className="h-10">Cancel</Button>
                </div>
              </div>
            )}
          </section>

          <section className="bg-card rounded-2xl border border-border p-6 shadow-sm">
            <h3 className="text-sm font-semibold mb-4 flex items-center gap-2">
              <Share2 className="h-4 w-4 text-violet-600" /> Tools
            </h3>
            <p className="text-xs text-muted-foreground mb-6">Download your workspace data for backup or portability.</p>
            <Button variant="outline" onClick={handleExport} className="w-full justify-between group">
              Export this Space
              <ChevronLeft className="h-4 w-4 rotate-180 group-hover:translate-x-0.5 transition-transform" />
            </Button>
          </section>
        </div>

        {/* Danger Zone */}
        <section className="bg-card rounded-2xl border border-red-200/50 dark:border-red-900/30 p-6 shadow-sm mt-4">
          <h3 className="text-sm font-semibold mb-6 flex items-center gap-2 text-red-600">
            <Trash2 className="h-4 w-4" /> Danger Zone
          </h3>
          <div className="flex items-center justify-between p-4 rounded-xl bg-red-50/50 dark:bg-red-950/10 border border-red-100 dark:border-red-900/20">
            <div>
              <p className="text-sm font-bold text-red-600">Delete this space permanently</p>
              <p className="text-xs text-muted-foreground mt-1">Once deleted, all documents and notes will be permanently lost.</p>
            </div>
            <Button onClick={handleDelete} variant="destructive" size="sm" className="font-bold uppercase text-[10px] tracking-wider px-4">
              Delete Space
            </Button>
          </div>
        </section>
      </div>
    </div>
  );
}
