import { createFileRoute } from "@tanstack/react-router";
import { useSpaceStore } from "@/lib/spaces-store";
import { Users, UserPlus, Shield, ShieldAlert, ShieldCheck, Mail, Search, FileText, Globe, MoreHorizontal, UserMinus, Link, Copy, Check, Info, ChevronDown } from "lucide-react";
import { useState, useEffect } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { toast } from "sonner";
import { cn } from "@/lib/utils";
import { 
  DropdownMenu, 
  DropdownMenuContent, 
  DropdownMenuItem, 
  DropdownMenuTrigger,
  DropdownMenuSeparator
} from "@/components/ui/dropdown-menu";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger, DialogDescription } from "@/components/ui/dialog";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { SharePopover } from "@/components/modals/ShareModal";

export const Route = createFileRoute("/$spaceId/members")({
  component: SpaceMembersPage,
});

function SpaceMembersPage() {
  const { spaceId } = Route.useParams();
  const { spaces, fetchMembers, inviteMember, updateMemberRole, removeMember, createInviteLink } = useSpaceStore();
  const space = spaces.find(s => s.id === spaceId);
  
  const [members, setMembers] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [searchQuery, setSearchQuery] = useState("");
  

  const loadData = async () => {
    setLoading(true);
    try {
      const membersData = await fetchMembers(spaceId);
      setMembers(membersData || []);
    } catch (err) {
      toast.error("Failed to load data");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadData();
  }, [spaceId]);


  const handleUpdateRole = async (memberId: string, role: 'admin' | 'editor' | 'viewer') => {
    try {
      await updateMemberRole(memberId, role);
      toast.success("Role updated");
      loadData();
    } catch (err) {
      toast.error("Failed to update role");
    }
  };

  const handleRemove = async (memberId: string) => {
    if (!confirm("Are you sure you want to remove this member?")) return;
    try {
      await removeMember(memberId);
      toast.success("Member removed");
      loadData();
    } catch (err) {
      toast.error("Failed to remove member");
    }
  };

  const filteredMembers = members.filter(m => 
    m.user?.email?.toLowerCase().includes(searchQuery.toLowerCase()) ||
    m.role.toLowerCase().includes(searchQuery.toLowerCase())
  );

  if (!space) return <div className="p-12 text-center text-muted-foreground font-medium">Workspace not found</div>;

  return (
    <div className="flex-1 flex flex-col min-h-0 bg-background/50 backdrop-blur-md">
      {/* Header Bar */}
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between px-8 py-8 border-b border-border/50">
        <div className="space-y-1">
          <h2 className="text-2xl font-bold tracking-tight text-foreground flex items-center gap-2">
            <Users className="h-6 w-6 text-violet-500" />
            Members
          </h2>
          <p className="text-sm text-muted-foreground">Manage collaboration and permissions for <span className="text-foreground font-semibold">{space.name}</span></p>
        </div>

        <SharePopover spaceId={spaceId}>
          <Button 
            className="gap-2 bg-zinc-900 hover:bg-black text-white transition-all active:scale-95 rounded-xl px-6"
          >
            <UserPlus className="h-4 w-4" /> Add Collaborator
          </Button>
        </SharePopover>
      </div>

      {/* Main Table Area */}
      <div className="flex-1 overflow-auto px-8 py-6">
        <div className="max-w-6xl mx-auto space-y-8">
          {/* Controls */}
          <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
            <div className="relative flex-1 max-w-md group">
              <Search className="absolute left-4 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground group-focus-within:text-violet-500 transition-colors" />
              <Input 
                placeholder="Search collaborators..." 
                className="pl-11 h-12 bg-card/50 border-border/60 focus:bg-card focus:ring-violet-500/20 rounded-2xl transition-all shadow-sm"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
              />
            </div>
            <div className="flex items-center gap-6 px-6 py-3 bg-muted/40 rounded-2xl border border-border/40 text-sm font-medium shadow-sm">
              <div className="flex flex-col">
                <span className="text-[10px] font-bold text-muted-foreground uppercase tracking-widest">Total Members</span>
                <span className="text-lg font-bold">{members.length}</span>
              </div>
              <div className="h-10 w-px bg-border/40" />
              <div className="flex flex-col">
                <span className="text-[10px] font-bold text-muted-foreground uppercase tracking-widest">Pending</span>
                <span className="text-lg font-bold text-amber-500">{members.filter(m => m.status === 'pending').length}</span>
              </div>
            </div>
          </div>

          {/* Table Container */}
          <div className="rounded-3xl border border-border/60 bg-card/80 backdrop-blur-sm overflow-hidden shadow-xl shadow-foreground/5">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="bg-muted/50 text-[11px] font-black uppercase tracking-[0.15em] text-muted-foreground/80 border-b border-border/40">
                  <th className="px-10 py-6">Collaborator Identity</th>
                  <th className="px-10 py-6">Access Privilege</th>
                  <th className="px-10 py-6">Registration</th>
                  <th className="px-10 py-6 text-right">Console</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border/30">
                {loading ? (
                  <tr>
                    <td colSpan={4} className="px-10 py-32 text-center">
                      <div className="flex flex-col items-center gap-5">
                        <div className="h-10 w-10 border-4 border-violet-500 border-t-transparent rounded-full animate-spin" />
                        <span className="text-xs font-black uppercase tracking-[0.2em] text-muted-foreground">Synchronizing Data...</span>
                      </div>
                    </td>
                  </tr>
                ) : filteredMembers.length === 0 ? (
                  <tr>
                    <td colSpan={4} className="px-10 py-32 text-center">
                      <div className="flex flex-col items-center gap-4 text-muted-foreground">
                        <Info className="h-12 w-12 opacity-10" />
                        <span className="text-xs font-black uppercase tracking-widest">No matching collaborators found</span>
                      </div>
                    </td>
                  </tr>
                ) : (
                  filteredMembers.map((m) => (
                    <tr key={m.id} className="group hover:bg-muted/40 transition-all duration-300">
                      <td className="px-10 py-7">
                        <div className="flex items-center gap-5">
                          <div className="h-12 w-12 rounded-2xl bg-violet-500/10 border-2 border-violet-500/20 flex items-center justify-center text-violet-600 font-black text-base shadow-sm transition-transform group-hover:scale-110">
                            {m.user?.email?.[0]?.toUpperCase() || '?'}
                          </div>
                          <div className="space-y-1.5">
                            <div className="flex items-center gap-3">
                              <span className="text-[15px] font-black tracking-tight text-foreground">{m.user?.email}</span>
                              {m.status === 'pending' && (
                                <span className="text-[9px] bg-amber-500 text-white px-2.5 py-1 rounded-full font-black uppercase tracking-widest shadow-sm">Invite Sent</span>
                              )}
                            </div>
                            <span className="text-[10px] text-muted-foreground/50 font-black uppercase tracking-tighter">UUID: {m.user_id.slice(0, 16)}...</span>
                          </div>
                        </div>
                      </td>
                      <td className="px-10 py-7">
                        <div className="flex items-center gap-5">
                          <div className="flex items-center gap-2.5">
                            {m.role === 'admin' ? (
                              <ShieldAlert className="h-5 w-5 text-rose-500" />
                            ) : m.role === 'editor' ? (
                              <ShieldCheck className="h-5 w-5 text-violet-500" />
                            ) : (
                              <Shield className="h-5 w-5 text-slate-400" />
                            )}
                            <span className="text-[13px] font-black uppercase tracking-tight">{m.role}</span>
                          </div>
                          {m.pdf_id ? (
                            <div className="flex items-center gap-2 py-1.5 px-3 bg-slate-100 dark:bg-slate-800 rounded-xl text-[10px] font-black text-slate-500 uppercase tracking-widest border-2 border-slate-200 dark:border-slate-700">
                              <FileText className="h-3.5 w-3.5" /> Target Doc
                            </div>
                          ) : (
                            <div className="flex items-center gap-2 py-1.5 px-3 bg-violet-600 text-white rounded-xl text-[10px] font-black uppercase tracking-widest shadow-lg shadow-violet-600/20">
                              <Globe className="h-3.5 w-3.5" /> Global Space
                            </div>
                          )}
                        </div>
                      </td>
                      <td className="px-10 py-7">
                        <span className="text-[13px] font-black text-muted-foreground uppercase tracking-widest">
                          {new Date(m.created_at).toLocaleDateString(undefined, { month: 'short', day: 'numeric', year: 'numeric' })}
                        </span>
                      </td>
                      <td className="px-10 py-7 text-right">
                        <DropdownMenu>
                          <DropdownMenuTrigger asChild>
                            <Button variant="ghost" size="icon" className="h-10 w-10 rounded-2xl opacity-0 group-hover:opacity-100 transition-all hover:bg-background shadow-md border border-border/50">
                              <MoreHorizontal className="h-6 w-6" />
                            </Button>
                          </DropdownMenuTrigger>
                          <DropdownMenuContent align="end" className="w-56 p-2 rounded-2xl border-2 border-border shadow-2xl">
                            <DropdownMenuItem onClick={() => handleUpdateRole(m.id, 'viewer')} className="rounded-xl text-[11px] font-black uppercase tracking-widest py-3 cursor-pointer">Promote to Viewer</DropdownMenuItem>
                            <DropdownMenuItem onClick={() => handleUpdateRole(m.id, 'editor')} className="rounded-xl text-[11px] font-black uppercase tracking-widest py-3 cursor-pointer">Promote to Editor</DropdownMenuItem>
                            <DropdownMenuItem onClick={() => handleUpdateRole(m.id, 'admin')} className="rounded-xl text-[11px] font-black uppercase tracking-widest py-3 cursor-pointer">Promote to Admin</DropdownMenuItem>
                            <DropdownMenuSeparator className="my-2 bg-border/50 h-0.5" />
                            <DropdownMenuItem 
                              onClick={() => handleRemove(m.id)} 
                              className="rounded-xl text-[11px] font-black uppercase tracking-widest text-rose-600 focus:text-white focus:bg-rose-600 py-3 cursor-pointer"
                            >
                              <UserMinus className="h-4 w-4 mr-2" /> Revoke Access
                            </DropdownMenuItem>
                          </DropdownMenuContent>
                        </DropdownMenu>
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </div>
      </div>
    </div>
  );
}
