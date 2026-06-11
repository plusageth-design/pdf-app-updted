import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { useSpaceStore } from "@/lib/spaces-store";
import { useState, useEffect } from "react";
import { Button } from "@/components/ui/button";
import { toast } from "sonner";
import { Globe, Shield, FileText, CheckCircle2, Loader2 } from "lucide-react";
import { supabase } from "@/integrations/client";

export const Route = createFileRoute("/join")({
  component: JoinSpacePage,
  validateSearch: (search: Record<string, unknown>) => {
    return {
      inviteId: search.inviteId as string | undefined,
    }
  }
});

function JoinSpacePage() {
  const { inviteId } = Route.useSearch();
  const navigate = useNavigate();
  const { joinSpaceByInvite, spaces } = useSpaceStore();
  
  const [loading, setLoading] = useState(true);
  const [inviteData, setInviteData] = useState<any>(null);
  const [isJoining, setIsJoining] = useState(false);

  useEffect(() => {
    async function fetchInvite() {
      if (!inviteId) {
        toast.error("Invalid invitation link");
        navigate({ to: "/dashboard" });
        return;
      }

      setLoading(true);
      const { data, error } = await (supabase as any)
        .from("invitations")
        .select("*, space:space_id(name, icon)")
        .eq("id", inviteId)
        .single();

      if (error || !data) {
        toast.error("Invitation not found or expired");
        navigate({ to: "/dashboard" });
      } else {
        setInviteData(data);
      }
      setLoading(false);
    }
    fetchInvite();
  }, [inviteId]);

  const handleJoin = async () => {
    setIsJoining(true);
    try {
      await joinSpaceByInvite(inviteId!);
      toast.success(`Successfully joined ${inviteData.space.name}`);
      navigate({ to: `/${inviteData.space_id}/dashboard` });
    } catch (err: any) {
      toast.error(err.message || "Failed to join space");
    } finally {
      setIsJoining(false);
    }
  };

  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-background">
        <div className="flex flex-col items-center gap-4">
          <Loader2 className="h-8 w-8 animate-spin text-muted-foreground" />
          <p className="text-xs font-bold uppercase tracking-widest text-muted-foreground">Verifying invitation...</p>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen flex items-center justify-center bg-background/50 backdrop-blur-xl p-6">
      <div className="w-full max-w-[420px] bg-card border border-border/50 shadow-2xl rounded-2xl overflow-hidden animate-in fade-in zoom-in-95 duration-500">
        <div className="p-10 space-y-8 text-center">
          {/* Visual Indicator */}
          <div className="mx-auto h-20 w-20 rounded-full bg-violet-500/10 border border-violet-500/20 flex items-center justify-center shadow-lg shadow-violet-500/5 transition-transform hover:scale-110 duration-300">
            <CheckCircle2 className="h-10 w-10 text-violet-600" />
          </div>

          <div className="space-y-2">
            <h1 className="text-2xl font-bold tracking-tight text-foreground">Workspace Invitation</h1>
            <p className="text-sm text-muted-foreground">
              You've been invited to collaborate in <span className="text-violet-600 font-bold">{inviteData.space.name}</span>
            </p>
          </div>

          {/* Role Card */}
          <div className="p-5 rounded-xl border border-border/60 bg-muted/30 text-left space-y-4">
            <div className="flex items-center justify-between">
              <span className="text-xs font-bold uppercase tracking-widest text-muted-foreground/60">Privilege</span>
              <span className="text-xs font-bold text-violet-700 bg-violet-100 dark:bg-violet-900/40 px-3 py-1 rounded-lg border border-violet-200 dark:border-violet-800 capitalize">{inviteData.role}</span>
            </div>
            <div className="flex items-center justify-between">
              <span className="text-xs font-bold uppercase tracking-widest text-muted-foreground/60">Sharing Scope</span>
              <div className="flex items-center gap-2 text-foreground">
                {inviteData.pdf_id ? (
                  <>
                    <FileText className="h-4 w-4 text-slate-500" />
                    <span className="text-xs font-bold">Targeted PDF</span>
                  </>
                ) : (
                  <>
                    <Globe className="h-4 w-4 text-emerald-500" />
                    <span className="text-xs font-bold">Full Workspace</span>
                  </>
                )}
              </div>
            </div>
          </div>

          <div className="space-y-3 pt-4">
            <Button 
              onClick={handleJoin} 
              disabled={isJoining}
              className="w-full h-12 bg-violet-600 hover:bg-violet-700 text-white font-bold rounded-xl shadow-lg shadow-violet-600/20 transition-all active:scale-[0.98]"
            >
              {isJoining ? "Processing..." : "Accept & Join Workspace"}
            </Button>
            <Button 
              variant="ghost" 
              onClick={() => navigate({ to: "/dashboard" })}
              className="w-full h-12 text-muted-foreground font-bold hover:text-foreground"
            >
              No thanks, decline
            </Button>
          </div>
        </div>
        
        <div className="px-10 py-5 bg-muted/50 border-t border-border/50 text-center">
          <p className="text-[11px] text-muted-foreground/60 font-medium leading-relaxed">
            By accepting, you will gain access to shared documents and resources within this workspace.
          </p>
        </div>
      </div>
    </div>
  );
}
