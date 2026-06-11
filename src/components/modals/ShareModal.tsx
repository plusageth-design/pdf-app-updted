import { useState, useEffect } from "react";
import { 
  UserPlus, FileText, Link, Copy, Check, ChevronDown, Loader2,
  ArrowLeft, ExternalLink, Globe2, MoreVertical, Shield
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { toast } from "sonner";
import { cn } from "@/lib/utils";
import { 
  Popover, 
  PopoverContent, 
  PopoverTrigger,
} from "@/components/ui/popover";
import { useSpaceStore } from "@/lib/spaces-store";
import { fetchLibrary, LibraryItem } from "@/lib/pdf-store";
import { supabase } from "@/integrations/client";

interface SharePopoverProps {
  children: React.ReactNode;
  spaceId: string;
  pdfId?: string;
  align?: "start" | "center" | "end";
  side?: "top" | "bottom" | "left" | "right";
  onDownload?: () => void;
  onExportImage?: () => void;
}

export function SharePopover({ 
  children, 
  spaceId, 
  pdfId, 
  align = "end", 
  side = "bottom",
  onDownload,
  onExportImage
}: SharePopoverProps) {
  const { spaces, inviteMember, createInviteLink, fetchMembers } = useSpaceStore();
  const space = spaces.find(s => s.id === spaceId);
  
  const [open, setOpen] = useState(false);
  const [view, setView] = useState<'main' | 'invite'>('main');
  const [inviteEmail, setInviteEmail] = useState("");
  const [inviteRole, setInviteRole] = useState<'admin' | 'editor' | 'viewer'>('viewer');
  const [inviteScope, setInviteScope] = useState<'workspace' | 'document'>(pdfId ? 'document' : 'workspace');
  const [selectedPdfId, setSelectedPdfId] = useState<string>(pdfId || "");
  const [members, setMembers] = useState<any[]>([]);
  const [isInviting, setIsInviting] = useState(false);
  const [generatedLink, setGeneratedLink] = useState("");
  const [copied, setCopied] = useState(false);
  const [loadingMembers, setLoadingMembers] = useState(false);
  const [currentUser, setCurrentUser] = useState<any>(null);

  useEffect(() => {
    const getSession = async () => {
      const { data: { session } } = await supabase.auth.getSession();
      setCurrentUser(session?.user);
    };
    getSession();
  }, []);

  useEffect(() => {
    if (open) {
      setView('main');
      setInviteScope(pdfId ? 'document' : 'workspace');
      setSelectedPdfId(pdfId || "");
      setGeneratedLink("");
      
      const loadData = async () => {
        setLoadingMembers(true);
        try {
          const membersData = await fetchMembers(spaceId);
          setMembers(membersData || []);
        } catch (err) {
          console.error("Failed to load members", err);
        } finally {
          setLoadingMembers(false);
        }
      };
      loadData();
    }
  }, [open, pdfId, spaceId]);

  const handleEmailInvite = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!inviteEmail.trim()) return;
    
    setIsInviting(true);
    try {
      await inviteMember(
        spaceId, 
        inviteEmail.trim(), 
        inviteRole, 
        inviteScope === 'document' ? selectedPdfId : undefined
      );
      toast.success("Invitation sent successfully");
      setInviteEmail("");
      setOpen(false);
    } catch (err: any) {
      toast.error(err.message || "Failed to send invitation");
    } finally {
      setIsInviting(false);
    }
  };

  const handleCreateLink = async () => {
    setIsInviting(true);
    try {
      const link = await createInviteLink(
        spaceId, 
        inviteRole, 
        inviteScope === 'document' ? selectedPdfId : undefined
      );
      setGeneratedLink(link);
      toast.success("Invitation link generated and copied");
      navigator.clipboard.writeText(link);
    } catch (err: any) {
      toast.error(err.message || "Failed to generate link");
    } finally {
      setIsInviting(false);
    }
  };

  if (!space) return <>{children}</>;

  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger asChild>
        {children}
      </PopoverTrigger>
      <PopoverContent 
        align={align} 
        side={side}
        sideOffset={8}
        className="w-[360px] p-0 border border-border/60 bg-card shadow-xl rounded-xl overflow-hidden flex flex-col outline-none animate-in fade-in zoom-in-95 duration-150"
      >
        <div className="flex flex-col h-full max-h-[85vh]">
          {/* Header */}
          <div className="px-5 py-4 flex items-center gap-3">
            {view === 'invite' && (
              <button onClick={() => setView('main')} className="p-1 hover:bg-muted rounded-md transition-colors">
                <ArrowLeft className="h-4 w-4" />
              </button>
            )}
            <h2 className="text-base font-semibold tracking-tight">Share project</h2>
          </div>

          <div className="px-5 pb-5 space-y-5 overflow-y-auto min-h-0 custom-scrollbar">
            {view === 'main' ? (
              <>
                {/* Add people trigger */}
                <div 
                  className="w-full flex items-center px-3 py-2 bg-muted/30 rounded-lg border border-border/50 hover:border-border transition-all cursor-text"
                  onClick={() => setView('invite')}
                >
                  <span className="text-sm text-muted-foreground">Add people</span>
                </div>

                {/* Project Access Section */}
                <div className="space-y-3">
                  <h3 className="text-[10px] font-bold uppercase tracking-wider text-muted-foreground/60 px-1">Project access</h3>
                  
                  <div className="space-y-0.5">
                    {/* People you invited row */}
                    <button onClick={() => setView('invite')} className="w-full flex items-center justify-between p-2 rounded-lg hover:bg-muted/50 transition-colors group">
                      <div className="flex items-center gap-3">
                        <div className="h-8 w-8 rounded-full bg-muted flex items-center justify-center text-muted-foreground">
                          <Globe2 className="h-4 w-4" />
                        </div>
                        <span className="text-sm font-medium">People you invited</span>
                      </div>
                      <ChevronDown className="h-3.5 w-3.5 -rotate-90 text-muted-foreground group-hover:text-foreground transition-colors" />
                    </button>

                    {/* Members List */}
                    {loadingMembers ? (
                      <div className="flex justify-center py-4">
                        <Loader2 className="h-4 w-4 animate-spin text-muted-foreground" />
                      </div>
                    ) : (
                      members.slice(0, 3).map((member) => (
                        <div key={member.id} className="flex items-center justify-between p-2 rounded-lg hover:bg-muted/30 transition-colors">
                          <div className="flex items-center gap-3">
                            <div className="h-8 w-8 rounded-full bg-violet-500/10 flex items-center justify-center text-violet-600 font-bold text-xs overflow-hidden">
                              {member.user?.avatar_url ? (
                                <img src={member.user.avatar_url} alt="" className="h-full w-full object-cover" />
                              ) : (
                                <span>{member.user?.email?.[0].toUpperCase()}</span>
                              )}
                            </div>
                            <div className="flex flex-col text-left overflow-hidden">
                              <span className="text-sm font-medium truncate max-w-[140px]">
                                {member.user?.email === currentUser?.email ? "RN Bargaje (you)" : (member.user?.name || member.user?.email)}
                              </span>
                              {member.user?.email && (
                                <span className="text-[10px] text-muted-foreground truncate max-w-[140px]">{member.user.email}</span>
                              )}
                            </div>
                          </div>
                          <div className="flex items-center gap-1 text-[11px] font-medium text-muted-foreground">
                            <span>{member.role === 'admin' ? "Owner" : (member.role === 'editor' ? 'Can edit' : 'Can view')}</span>
                            {member.role !== 'admin' && <ChevronDown className="h-3 w-3" />}
                          </div>
                        </div>
                      ))
                    )}

                    {/* Invite Link Row */}
                    <div className="flex items-center justify-between p-2 rounded-lg group cursor-pointer hover:bg-muted/30 transition-colors">
                      <div className="flex items-center gap-3">
                        <div className="h-8 w-8 rounded-full bg-muted flex items-center justify-center text-muted-foreground">
                          <UserPlus className="h-4 w-4" />
                        </div>
                        <span className="text-sm font-medium">Invite link</span>
                      </div>
                      <div className="flex items-center gap-1 text-[11px] font-medium text-muted-foreground group-hover:text-foreground">
                        <span>Edit access</span>
                        <ChevronDown className="h-3 w-3" />
                      </div>
                    </div>
                  </div>
                </div>

                {/* Primary Action */}
                <Button 
                  onClick={handleCreateLink} 
                  disabled={isInviting}
                  className="w-full h-10 rounded-lg bg-black hover:bg-zinc-800 text-white font-semibold text-sm transition-all active:scale-[0.98]"
                >
                  {isInviting ? "Copying..." : "Copy invite link"}
                </Button>

                {/* Secondary Actions */}
                <div className="grid grid-cols-1 gap-2 pt-1 border-t border-border/50 mt-2">
                  {pdfId ? (
                    <>
                      <Button onClick={onDownload} variant="ghost" className="h-9 justify-start rounded-lg gap-3 font-medium text-[11px] hover:bg-muted/50 transition-colors">
                        <FileText className="h-3.5 w-3.5" /> Download PDF
                      </Button>
                      <Button onClick={onExportImage} variant="ghost" className="h-9 justify-start rounded-lg gap-3 font-medium text-[11px] hover:bg-muted/50 transition-colors">
                        <ExternalLink className="h-3.5 w-3.5" /> Export as Image
                      </Button>
                    </>
                  ) : (
                    <>
                      <Button variant="ghost" className="h-9 justify-start rounded-lg gap-3 font-medium text-[11px] hover:bg-muted/50 transition-colors">
                        <ExternalLink className="h-3.5 w-3.5" /> Publish project
                      </Button>
                      <Button variant="ghost" className="h-9 justify-start rounded-lg gap-3 font-medium text-[11px] hover:bg-muted/50 transition-colors">
                        <Link className="h-3.5 w-3.5" /> Share preview
                      </Button>
                    </>
                  )}
                </div>
              </>
            ) : (
              /* Invite View */
              <div className="space-y-5 animate-in slide-in-from-right-2 duration-200">
                <div className="space-y-3">
                  <Input 
                    autoFocus
                    placeholder="Invite by email"
                    value={inviteEmail}
                    onChange={(e) => setInviteEmail(e.target.value)}
                    className="h-10 bg-muted/20 border-border rounded-lg text-sm focus-visible:ring-primary/10"
                  />
                </div>

                <div className="space-y-3">
                  <h3 className="text-[10px] font-bold uppercase tracking-wider text-muted-foreground/60 px-1">Who has access</h3>
                  <div className="space-y-1">
                    {/* Owner row */}
                    {members.filter(m => m.role === 'admin').map(m => (
                      <div key={m.id} className="flex items-center justify-between p-2 rounded-lg hover:bg-muted/20">
                        <div className="flex items-center gap-3">
                          <div className="h-8 w-8 rounded-full bg-violet-500/10 flex items-center justify-center text-violet-600 font-bold text-xs">
                            {m.user?.email?.[0].toUpperCase()}
                          </div>
                          <div className="flex flex-col overflow-hidden">
                            <span className="text-sm font-medium truncate max-w-[160px]">{m.user?.email === currentUser?.email ? "RN Bargaje (you)" : (m.user?.name || m.user?.email)}</span>
                            <span className="text-[10px] text-muted-foreground truncate max-w-[160px]">{m.user?.email}</span>
                          </div>
                        </div>
                        <span className="text-[11px] font-medium text-muted-foreground/50">Owner</span>
                      </div>
                    ))}
                  </div>
                </div>

                <div className="space-y-3">
                  <h3 className="text-[10px] font-bold uppercase tracking-wider text-muted-foreground/60 px-1">General access</h3>
                  <div className="space-y-1">
                    <div className="flex items-center justify-between p-2 rounded-lg group cursor-pointer hover:bg-muted/30 transition-colors">
                      <div className="flex items-center gap-3">
                        <div className="h-8 w-8 rounded-full bg-orange-600 flex items-center justify-center text-white font-bold text-xs">R</div>
                        <span className="text-sm font-medium">RN's Lovable</span>
                      </div>
                      <div className="flex items-center gap-1 text-[11px] font-medium text-muted-foreground group-hover:text-foreground">
                        <span>Can edit</span>
                        <ChevronDown className="h-3 w-3" />
                      </div>
                    </div>

                    <div className="flex items-center justify-between p-2 rounded-lg group cursor-pointer hover:bg-muted/30 transition-colors">
                      <div className="flex items-center gap-3">
                        <div className="h-8 w-8 rounded-full bg-muted flex items-center justify-center text-muted-foreground">
                          <UserPlus className="h-4 w-4" />
                        </div>
                        <span className="text-sm font-medium">Invite link</span>
                      </div>
                      <div className="flex items-center gap-1 text-[11px] font-medium text-muted-foreground group-hover:text-foreground">
                        <span>Edit access</span>
                        <ChevronDown className="h-3 w-3" />
                      </div>
                    </div>
                  </div>
                </div>

                <Button 
                  onClick={handleEmailInvite} 
                  disabled={isInviting || !inviteEmail.trim()}
                  className="w-full h-10 rounded-lg bg-black hover:bg-zinc-800 text-white font-semibold text-sm shadow-sm transition-all active:scale-[0.98]"
                >
                  {isInviting ? "Sending..." : "Send Invitation"}
                </Button>
              </div>
            )}
          </div>
        </div>
      </PopoverContent>
    </Popover>
  );
}
