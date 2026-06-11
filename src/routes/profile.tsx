import { useMemo, useRef, useState, useEffect } from "react";
import { createFileRoute } from "@tanstack/react-router";
import { Camera, Save } from "lucide-react";
import { useProfile, setProfile } from "@/lib/profile-store";
import { fetchLibrary } from "@/lib/pdf-store";
import { loadDoc } from "@/lib/annotation-store";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { toast } from "sonner";
import { supabase } from "@/integrations/client";
import { useNavigate } from "@tanstack/react-router";

export const Route = createFileRoute("/profile")({
  head: () => ({
    meta: [
      { title: "Profile — Inkwell" },
      { name: "description", content: "Your local profile and usage stats." },
    ],
  }),
  component: ProfilePage,
});

function ProfilePage() {
  const profile = useProfile();
  const navigate = useNavigate();
  const [name, setName] = useState(profile.name);
  const [email, setEmail] = useState(profile.email || "");
  const [bio, setBio] = useState(profile.bio || "");
  const [profession, setProfession] = useState(profile.profession || "");
  const [location, setLocation] = useState(profile.location || "");
  const fileRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    setName(profile.name);
    setEmail(profile.email || "");
    setBio(profile.bio || "");
    setProfession(profile.profession || "");
    setLocation(profile.location || "");
  }, [profile.name, profile.email, profile.bio, profile.profession, profile.location]);

  const [stats, setStats] = useState({ pdfs: 0, notes: 0, anns: 0, bms: 0 });

  useEffect(() => {
    fetchLibrary().then(lib => {
      let notes = 0, anns = 0, bms = 0;
      for (const item of lib) {
        const doc = loadDoc(item.id);
        notes += doc.notes?.length || 0;
        anns += doc.annotations?.length || 0;
        bms += doc.bookmarks?.length || 0;
      }
      setStats({ pdfs: lib.length, notes, anns, bms });
    });
  }, [profile]);

  const initials = (profile.name || "G").split(" ").map((s) => s[0]).slice(0, 2).join("").toUpperCase();

  const onAvatar = async (file: File) => {
    if (!file.type.startsWith("image/")) return toast.error("Please pick an image");
    if (file.size > 1_500_000) return toast.error("Image must be under 1.5MB");
    toast.loading("Uploading avatar...", { id: "avatar" });
    const { data: { session } } = await supabase.auth.getSession();
    if (!session?.user) return;
    
    const fileExt = file.name.split('.').pop();
    const filePath = `${session.user.id}/avatar.${fileExt}`;
    
    const { error: uploadError } = await supabase.storage.from('avatars').upload(filePath, file, { upsert: true });
    if (uploadError) return toast.error("Failed to upload avatar", { id: "avatar" });
    
    const { data: { publicUrl } } = supabase.storage.from('avatars').getPublicUrl(filePath);
    // Add timestamp to force image refresh
    const urlWithCacheBust = `${publicUrl}?t=${Date.now()}`;
    setProfile({ avatarDataUrl: urlWithCacheBust });
    toast.success("Avatar updated", { id: "avatar" });
  };

  const save = () => { 
    setProfile({ 
      name: name.trim() || "Guest", 
      bio: bio.trim(), 
      profession: profession.trim(), 
      location: location.trim() 
    }); 
    toast.success("Profile saved"); 
  };

  const handleLogout = async () => {
    await supabase.auth.signOut();
    toast.success("Logged out");
    navigate({ to: "/" });
  };

  return (
    <main className="mx-auto w-full max-w-4xl flex-1 px-4 py-6 sm:px-6 sm:py-8 lg:px-8">
      <header className="mb-8 flex justify-between items-center">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight">Professional Profile</h1>
          <p className="mt-1 text-sm text-muted-foreground">Customize your identity across the Inkwell platform.</p>
        </div>
        <Button variant="outline" onClick={handleLogout}>Log out</Button>
      </header>

      <div className="grid gap-6 md:grid-cols-3">
        <section className="md:col-span-2 space-y-6">
          <div className="rounded-2xl border border-border bg-card p-6 shadow-sm">
            <h3 className="text-sm font-semibold mb-4 flex items-center gap-2">
              Personal Information
            </h3>
            <div className="grid gap-4 sm:grid-cols-2">
              <div className="sm:col-span-2">
                <label className="mb-1 block text-[11px] font-bold uppercase tracking-wider text-muted-foreground">Full Name</label>
                <Input value={name} onChange={(e) => setName(e.target.value)} placeholder="Your name" />
              </div>
              <div>
                <label className="mb-1 block text-[11px] font-bold uppercase tracking-wider text-muted-foreground">Profession</label>
                <Input value={profession} onChange={(e) => setProfession(e.target.value)} placeholder="e.g. Student, Researcher" />
              </div>
              <div>
                <label className="mb-1 block text-[11px] font-bold uppercase tracking-wider text-muted-foreground">Location</label>
                <Input value={location} onChange={(e) => setLocation(e.target.value)} placeholder="City, Country" />
              </div>
              <div className="sm:col-span-2">
                <label className="mb-1 block text-[11px] font-bold uppercase tracking-wider text-muted-foreground">Email Address</label>
                <Input type="email" value={email} disabled className="bg-muted/50 cursor-not-allowed" />
                <p className="mt-1 text-[10px] text-muted-foreground italic">Your verified login email cannot be changed here.</p>
              </div>
              <div className="sm:col-span-2">
                <label className="mb-1 block text-[11px] font-bold uppercase tracking-wider text-muted-foreground">Bio</label>
                <textarea 
                  value={bio} 
                  onChange={(e) => setBio(e.target.value)} 
                  placeholder="Tell us about your work or studies..." 
                  className="w-full min-h-[100px] rounded-md border border-input bg-background px-3 py-2 text-sm ring-offset-background placeholder:text-muted-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 disabled:cursor-not-allowed disabled:opacity-50"
                />
              </div>
            </div>
            <div className="mt-6 border-t border-border pt-6 flex justify-end">
              <Button onClick={save} className="gap-2 px-8"><Save className="h-4 w-4" /> Update Profile</Button>
            </div>
          </div>

          <section className="rounded-2xl border border-border bg-card p-6 shadow-sm">
            <h2 className="mb-4 text-sm font-semibold">Usage Analytics</h2>
            <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
              <Stat label="PDFs" value={stats.pdfs} />
              <Stat label="Annotations" value={stats.anns} />
              <Stat label="Notes" value={stats.notes} />
              <Stat label="Bookmarks" value={stats.bms} />
            </div>
          </section>
        </section>

        <aside className="space-y-6">
          <div className="rounded-2xl border border-border bg-card p-6 shadow-sm text-center">
            <div className="relative mx-auto mb-4 w-fit">
              <div className="flex h-24 w-24 items-center justify-center overflow-hidden rounded-3xl bg-gradient-to-br from-primary/20 to-primary-glow/20 text-3xl font-bold ring-2 ring-border/50">
                {profile.avatarDataUrl ? <img src={profile.avatarDataUrl} alt="Avatar" className="h-full w-full object-cover" /> : initials}
              </div>
              <button onClick={() => fileRef.current?.click()} className="absolute -bottom-1 -right-1 flex h-8 w-8 items-center justify-center rounded-full bg-primary text-primary-foreground shadow-lg transition hover:scale-110 active:scale-95" title="Change avatar">
                <Camera className="h-4 w-4" />
              </button>
              <input ref={fileRef} type="file" accept="image/*" hidden onChange={(e) => e.target.files?.[0] && onAvatar(e.target.files[0])} />
            </div>
            <h2 className="text-lg font-bold">{profile.name}</h2>
            <p className="text-xs text-muted-foreground font-medium uppercase tracking-tight">{profile.profession || "Inkwell Member"}</p>
            
            <div className="mt-6 pt-6 border-t border-border flex flex-col gap-2">
              <div className="flex justify-between text-xs">
                <span className="text-muted-foreground">Member since</span>
                <span className="font-medium">{new Date(profile.createdAt).toLocaleDateString()}</span>
              </div>
            </div>
          </div>
        </aside>
      </div>
    </main>
  );
}



function Stat({ label, value }: { label: string; value: number }) {
  return (
    <div className="rounded-xl border border-border bg-background p-4">
      <p className="text-2xl font-semibold tabular-nums">{value}</p>
      <p className="mt-0.5 text-xs text-muted-foreground">{label}</p>
    </div>
  );
}
