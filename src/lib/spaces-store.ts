import { supabase } from "@/integrations/client";
import { create } from "zustand";
import { toast } from "sonner";

export type Space = {
  id: string;
  name: string;
  icon: string | null;
  owner_id: string;
  visibility: 'private' | 'public' | 'shareable';
  password?: string | null;
  created_at: string;
};

export type SpaceMember = {
  id: string;
  space_id: string;
  user_id: string;
  role: 'admin' | 'editor' | 'viewer';
  status: 'pending' | 'accepted';
};

export type SpaceStore = {
  spaces: Space[];
  currentSpaceId: string | null;
  loading: boolean;
  initialized: boolean;
  setCurrentSpaceId: (id: string | null) => void;
  fetchSpaces: () => Promise<void>;
  createSpace: (name: string, icon: string | null, visibility: 'private' | 'public' | 'shareable', password?: string) => Promise<Space>;
  updateSpace: (id: string, patch: Partial<Pick<Space, 'name' | 'icon' | 'visibility' | 'password'>>) => Promise<void>;
  deleteSpace: (id: string) => Promise<void>;
  fetchMembers: (spaceId: string) => Promise<any[]>;
  inviteMember: (spaceId: string, email: string, role: 'admin' | 'editor' | 'viewer', pdfId?: string) => Promise<void>;
  updateMemberRole: (memberId: string, role: 'admin' | 'editor' | 'viewer') => Promise<void>;
  removeMember: (memberId: string) => Promise<void>;
  createInviteLink: (spaceId: string, role: 'admin' | 'editor' | 'viewer', pdfId?: string) => Promise<string>;
  joinSpaceByInvite: (inviteId: string) => Promise<void>;
};

// We use Zustand for the global store as it's easier to access outside React
export const useSpaceStore = create<SpaceStore>((set, get) => ({
  spaces: [],
  currentSpaceId: null,
  loading: true,
  initialized: false,

  setCurrentSpaceId: (id) => {
    if (typeof window !== "undefined") {
      if (id) localStorage.setItem("inkwell_current_space", id);
      else localStorage.removeItem("inkwell_current_space");
    }
    set({ currentSpaceId: id });
  },

  fetchSpaces: async () => {
    set({ loading: true });
    try {
      const { data: { session } } = await supabase.auth.getSession();
      if (!session) {
        set({ spaces: [], loading: false, initialized: true });
        return;
      }

      // Fetch spaces where user is owner OR accepted member
      // Note: RLS handles the filtering automatically!
      const { data, error } = await (supabase as any).from("spaces").select("*").order("created_at", { ascending: false });
      
      if (error) throw error;
      
      const spaces = data as Space[];
      
      // Handle current space logic
      let currentId = get().currentSpaceId;
      if (!currentId && typeof window !== "undefined") {
        currentId = localStorage.getItem("inkwell_current_space");
      }

      // Ensure currentId is valid
      if (currentId && !spaces.find(s => s.id === currentId)) {
        currentId = null;
      }

      // Auto-select first space if none selected
      if (!currentId && spaces.length > 0) {
        currentId = spaces[0].id;
        if (typeof window !== "undefined") localStorage.setItem("inkwell_current_space", currentId);
      }

      set({ spaces, currentSpaceId: currentId, loading: false, initialized: true });
    } catch (e) {
      console.error("Failed to fetch spaces", e);
      set({ loading: false, initialized: true });
    }
  },

  createSpace: async (name, icon, visibility, password) => {
    const { data: { user } } = await supabase.auth.getUser();
    if (!user) throw new Error("Must be logged in");
 
    const { data: newSpace, error } = await (supabase as any)
      .from("spaces")
      .insert({ name, icon, owner_id: user.id, visibility, password })
      .select()
      .single();

    if (error) throw error;

    // Immediately add owner as admin member
    await (supabase as any).from("space_members").insert({
      space_id: newSpace.id,
      user_id: user.id,
      role: 'admin',
      status: 'accepted'
    });

    const currentSpaces = get().spaces;
    set({ spaces: [newSpace, ...currentSpaces] });
    get().setCurrentSpaceId(newSpace.id);

    return newSpace as Space;
  },
  
  deleteSpace: async (id: string) => {
    const { error } = await (supabase as any).from("spaces").delete().eq("id", id);
    if (error) throw error;
    
    const spaces = get().spaces.filter(s => s.id !== id);
    let nextId = get().currentSpaceId;
    if (nextId === id) {
      nextId = spaces.length > 0 ? spaces[0].id : null;
      get().setCurrentSpaceId(nextId);
    }
    set({ spaces });
  },

  updateSpace: async (id, patch) => {
    const { error } = await (supabase as any)
      .from("spaces")
      .update(patch)
      .eq("id", id);
      
    if (error) throw error;
    
    const spaces = get().spaces.map(s => s.id === id ? { ...s, ...patch } : s);
    set({ spaces });
  },

  fetchMembers: async (spaceId) => {
    const { data, error } = await (supabase as any)
      .from("space_members")
      .select(`
        *,
        user:user_id (
          id,
          email,
          user_metadata
        )
      `)
      .eq("space_id", spaceId);
    
    if (error) throw error;
    return data;
  },

  inviteMember: async (spaceId, email, role, pdfId) => {
    // 1. Try to find existing user in users_profile
    const { data: userData } = await (supabase as any)
      .from("users_profile")
      .select("id")
      .eq("email", email)
      .maybeSingle();

    const { data: { session } } = await supabase.auth.getSession();
    if (!session?.user) throw new Error("Not authenticated");

    if (userData) {
      // Check if already a member
      // Check if already a member for THIS scope (global or specific PDF)
      const { data: existingMember } = await (supabase as any)
        .from("space_members")
        .select("id, role, pdf_id")
        .eq("space_id", spaceId)
        .eq("user_id", userData.id)
        .filter('pdf_id', pdfId ? 'eq' : 'is', pdfId || null)
        .maybeSingle();

      if (existingMember) {
        // Update existing member role if it changed
        if (existingMember.role !== role) {
          const { error } = await (supabase as any)
            .from("space_members")
            .update({
              role,
              status: 'pending',
              invited_by: session.user.id
            })
            .eq("id", existingMember.id);
          if (error) throw error;
        } else {
          toast.info(`${email} is already a ${role}`);
        }
      } else {
        // Insert new member for this scope
        const { error } = await (supabase as any)
          .from("space_members")
          .insert({
            space_id: spaceId,
            user_id: userData.id,
            role,
            pdf_id: pdfId,
            status: 'pending',
            invited_by: session.user.id
          });
        if (error) throw error;
      }
    } else {
      // User doesn't exist or haven't synced profile, create invitation record
      const { error } = await (supabase as any)
        .from("invitations")
        .insert({
          email,
          space_id: spaceId,
          pdf_id: pdfId,
          role,
          invited_by: session.user.id,
          status: 'pending'
        });
      
      if (error) throw error;
    }
  },

  createInviteLink: async (spaceId, role, pdfId) => {
    const { data: { session } } = await supabase.auth.getSession();
    if (!session?.user) throw new Error("Not authenticated");

    // We use a dummy email for link-based invites or just a record in invitations
    const { data, error } = await (supabase as any)
      .from("invitations")
      .insert({
        email: `link-${Math.random().toString(36).slice(2)}@invite.link`,
        space_id: spaceId,
        pdf_id: pdfId,
        role,
        invited_by: session.user.id,
        status: 'pending'
      })
      .select('id')
      .single();

    if (error) throw error;
    
    const baseUrl = typeof window !== 'undefined' ? window.location.origin : '';
    return `${baseUrl}/join?inviteId=${data.id}`;
  },

  joinSpaceByInvite: async (inviteId) => {
    const { data: { session } } = await supabase.auth.getSession();
    if (!session?.user) throw new Error("Please log in to join this space");

    // 1. Fetch invitation details
    const { data: invite, error: fetchError } = await (supabase as any)
      .from("invitations")
      .select("*")
      .eq("id", inviteId)
      .single();

    if (fetchError || !invite) throw new Error("Invalid or expired invitation link");

    // 2. Create space membership
    // Check if already a member for this scope
    const { data: existingMember } = await (supabase as any)
      .from("space_members")
      .select("id")
      .eq("space_id", invite.space_id)
      .eq("user_id", session.user.id)
      .filter('pdf_id', invite.pdf_id ? 'eq' : 'is', invite.pdf_id || null)
      .maybeSingle();

    if (existingMember) {
      await (supabase as any)
        .from("space_members")
        .update({
          role: invite.role,
          status: 'accepted',
          invited_by: invite.invited_by
        })
        .eq("id", existingMember.id);
    } else {
      const { error: memberError } = await (supabase as any)
        .from("space_members")
        .insert({
          space_id: invite.space_id,
          user_id: session.user.id,
          role: invite.role,
          pdf_id: invite.pdf_id,
          status: 'accepted',
          invited_by: invite.invited_by
        });
      if (memberError) throw memberError;
    }

    // 3. Mark invitation as accepted
    await (supabase as any)
      .from("invitations")
      .update({ status: 'accepted' })
      .eq("id", inviteId);
  },

  updateMemberRole: async (memberId, role) => {
    const { error } = await (supabase as any)
      .from("space_members")
      .update({ role })
      .eq("id", memberId);
    
    if (error) throw error;
  },

  removeMember: async (memberId) => {
    const { error } = await (supabase as any)
      .from("space_members")
      .delete()
      .eq("id", memberId);
    
    if (error) throw error;
  }
}));
