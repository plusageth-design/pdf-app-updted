import { useState, useEffect } from "react";
import { supabase } from "@/integrations/client";
import { Dialog, DialogContent, DialogTitle } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { toast } from "sonner";
import { Sparkles, CloudUpload, BookOpen, Loader2, X } from "lucide-react";
import { syncLocalToSupabase } from "@/lib/pdf-store";

import { useNudgeStore, openNudge, closeNudge } from "@/lib/nudge-store";

export function LoginNudgeDialog() {
  const { isOpen, message } = useNudgeStore();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [isSignUp, setIsSignUp] = useState(false);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    let interval: any;
    
    const check = async () => {
      const { data: { session } } = await supabase.auth.getSession();
      if (!session && !isOpen) {
        openNudge();
      }
    };

    // Initial check after 1 min
    interval = setInterval(check, 60_000);

    return () => clearInterval(interval);
  }, [isOpen, openNudge]);

  useEffect(() => {
    // Listen for auth changes — close nudge if user logs in elsewhere
    const { data: { subscription } } = supabase.auth.onAuthStateChange((_event, session) => {
      if (session) {
        closeNudge();
      }
    });
    return () => subscription.unsubscribe();
  }, [closeNudge]);

  const handleDismiss = () => {
    closeNudge();
  };

  const handleAuth = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    try {
      if (isSignUp) {
        const { error } = await supabase.auth.signUp({ email, password });
        if (error) throw error;
        toast.success("Account created! Syncing your local data to the cloud…");
      } else {
        const { error } = await supabase.auth.signInWithPassword({ email, password });
        if (error) throw error;
        toast.success("Signed in! Syncing your data to the cloud…");
      }
      // Migrate any locally stored PDFs to Supabase
      await syncLocalToSupabase();
      closeNudge();
    } catch (err: any) {
      toast.error(err.message || "Authentication failed.");
    } finally {
      setLoading(false);
    }
  };

  const handleGoogle = async () => {
    try {
      const { error } = await supabase.auth.signInWithOAuth({
        provider: "google",
        options: { redirectTo: window.location.href },
      });
      if (error) throw error;
    } catch (err: any) {
      toast.error(err.message || "Google sign-in failed.");
    }
  };

  return (
    <Dialog open={isOpen} onOpenChange={(v) => { if (!v) handleDismiss(); }}>
      <DialogContent hideClose className="max-w-md gap-0 overflow-hidden rounded-2xl border-border p-0 shadow-2xl">
        <DialogTitle className="sr-only">Sign in to Inkwell</DialogTitle>

        {/* Hero banner */}
        <div className="relative overflow-hidden bg-gradient-to-br from-primary/90 to-primary-glow/90 px-6 py-8 text-primary-foreground">
          <button
            onClick={handleDismiss}
            className="absolute right-3 top-3 rounded-full p-1 text-primary-foreground/60 hover:bg-white/10 hover:text-primary-foreground transition"
          >
            <X className="h-4 w-4" />
          </button>
          <div className="mb-3 flex h-12 w-12 items-center justify-center rounded-2xl bg-white/20 backdrop-blur">
            <Sparkles className="h-6 w-6" />
          </div>
          <h2 className="text-xl font-bold tracking-tight">{message || "Save your work to the cloud"}</h2>
          <p className="mt-1.5 text-sm text-primary-foreground/80">
            {message ? "Join Inkwell to unlock advanced features like exports and cloud sync." : "You've been using Inkwell as a guest. Sign in to keep your PDFs, notes, and annotations safe across all devices."}
          </p>
          <div className="mt-4 flex flex-col gap-2 text-xs text-primary-foreground/70">
            <div className="flex items-center gap-2"><CloudUpload className="h-3.5 w-3.5" /> All your PDFs backed up securely</div>
            <div className="flex items-center gap-2"><BookOpen className="h-3.5 w-3.5" /> Notes & annotations synced instantly</div>
          </div>
        </div>

        {/* Form */}
        <div className="p-6">
          <form onSubmit={handleAuth} className="space-y-3">
            <Input
              type="email"
              placeholder="Email address"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              required
              className="h-10"
            />
            <Input
              type="password"
              placeholder="Password (6+ characters)"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              required
              className="h-10"
            />
            <Button type="submit" className="w-full" disabled={loading}>
              {loading ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : null}
              {isSignUp ? "Create Account & Sync" : "Sign In & Sync Data"}
            </Button>
          </form>

          <div className="relative my-4">
            <div className="absolute inset-0 flex items-center"><span className="w-full border-t" /></div>
            <div className="relative flex justify-center text-[10px] uppercase">
              <span className="bg-card px-2 text-muted-foreground">or</span>
            </div>
          </div>

          <Button variant="outline" className="w-full" onClick={handleGoogle}>
            <svg className="mr-2 h-4 w-4" viewBox="0 0 488 512" fill="currentColor">
              <path d="M488 261.8C488 403.3 391.1 504 248 504 110.8 504 0 393.2 0 256S110.8 8 248 8c66.8 0 123 24.5 166.3 64.9l-67.5 64.9C258.5 52.6 94.3 116.6 94.3 256c0 86.5 69.1 156.6 153.7 156.6 98.2 0 135-70.4 140.8-106.9H248v-85.3h236.1c2.3 12.7 3.9 24.9 3.9 41.4z"/>
            </svg>
            Continue with Google
          </Button>

          <p className="mt-4 text-center text-xs text-muted-foreground">
            {isSignUp ? "Already have an account?" : "New here?"}{" "}
            <button type="button" className="font-medium text-primary hover:underline" onClick={() => setIsSignUp(!isSignUp)}>
              {isSignUp ? "Sign In" : "Sign Up"}
            </button>
            {" · "}
            <button type="button" className="text-muted-foreground hover:underline" onClick={handleDismiss}>
              Continue as guest
            </button>
          </p>
        </div>
      </DialogContent>
    </Dialog>
  );
}
