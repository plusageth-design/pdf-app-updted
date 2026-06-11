import { useSyncExternalStore } from "react";
import { supabase } from "@/integrations/client";

export type Profile = {
  name: string;
  email?: string;
  avatarDataUrl?: string;
  bio?: string;
  profession?: string;
  location?: string;
  createdAt: number;
};

const DEFAULTS: Profile = { name: "Guest", createdAt: Date.now() };

let state: Profile = DEFAULTS;
let initialized = false;

const listeners = new Set<() => void>();

function notify() { listeners.forEach((l) => l()); }

export function getProfile() { return state; }

let knownColumns: string[] = ["id", "name", "email", "avatar_url"];

export async function initProfile() {
  if (initialized || typeof window === "undefined") return;
  
  const { data: { session } } = await supabase.auth.getSession();
  if (session?.user) {
    const { data, error } = await (supabase as any)
      .from('users_profile')
      .select('*')
      .eq('id', session.user.id)
      .single();
      
    if (error) {
      console.error("Error loading profile from Supabase:", error);
    }
      
    if (data) {
      // Dynamically discover columns present in the table
      knownColumns = Object.keys(data);
      console.log("Loaded profile. Supabase users_profile table columns:", knownColumns);
      
      state = {
        name: data.name || "Guest",
        email: session.user.email || data.email, // Use session email as source of truth
        avatarDataUrl: data.avatar_url || data.avatar || undefined, // Support avatar_url and avatar columns
        bio: data.bio || "",
        profession: data.profession || "",
        location: data.location || "",
        createdAt: data.created_at ? new Date(data.created_at).getTime() : Date.now()
      };
      initialized = true;
      notify();
    } else {
      // If the user profile row doesn't exist, create it with initial metadata
      const initialPayload: any = {
        id: session.user.id,
        name: session.user.user_metadata?.full_name || session.user.email?.split('@')[0] || "Guest",
        email: session.user.email,
      };
      
      console.log("No profile found. Creating initial profile row:", initialPayload);
      const { error: insertError } = await (supabase as any)
        .from('users_profile')
        .insert(initialPayload);
        
      if (insertError) {
        console.error("Error inserting initial profile:", insertError);
      } else {
        // Retrieve again to discover columns
        const { data: newData } = await (supabase as any)
          .from('users_profile')
          .select('*')
          .eq('id', session.user.id)
          .single();
        if (newData) {
          knownColumns = Object.keys(newData);
          state = {
            name: newData.name || "Guest",
            email: session.user.email || newData.email,
            avatarDataUrl: newData.avatar_url || newData.avatar || undefined,
            bio: newData.bio || "",
            profession: newData.profession || "",
            location: newData.location || "",
            createdAt: newData.created_at ? new Date(newData.created_at).getTime() : Date.now()
          };
          initialized = true;
          notify();
        }
      }
    }
  }
}

export async function setProfile(patch: Partial<Profile>) {
  state = { ...state, ...patch };
  notify();
  
  if (typeof window !== "undefined") {
    const { data: { session } } = await supabase.auth.getSession();
    if (session?.user) {
      // Dynamically filter payload keys based on knownColumns to avoid DB errors on non-existent fields
      const payload: any = { id: session.user.id };
      const possibleFields: Record<string, any> = {
        name: state.name,
        email: session.user.email,
        avatar_url: state.avatarDataUrl,
        avatar: state.avatarDataUrl,
        bio: state.bio,
        profession: state.profession,
        location: state.location,
        updated_at: new Date().toISOString(),
      };
      
      let hasKeys = false;
      for (const key of Object.keys(possibleFields)) {
        if (knownColumns.includes(key)) {
          payload[key] = possibleFields[key];
          hasKeys = true;
        }
      }
      
      if (!hasKeys) {
        // Fallback default keys if knownColumns is empty
        payload.name = state.name;
        payload.email = session.user.email;
        payload.avatar_url = state.avatarDataUrl;
      }
      
      console.log("Upserting profile to Supabase with payload:", payload);
      const { error } = await (supabase as any)
        .from('users_profile')
        .upsert(payload);
        
      if (error) {
        console.error("Error upserting profile:", error);
        
        // Fallback: try upserting with only basic details (excluding bio, profession, location, updated_at)
        const fallbackPayload: any = {
          id: session.user.id,
          name: state.name,
          email: session.user.email,
        };
        
        if (state.avatarDataUrl) {
          if (knownColumns.includes('avatar')) {
            fallbackPayload.avatar = state.avatarDataUrl;
          } else {
            fallbackPayload.avatar_url = state.avatarDataUrl;
          }
        }
        
        console.log("Attempting fallback profile upsert:", fallbackPayload);
        const { error: fallbackError } = await (supabase as any)
          .from('users_profile')
          .upsert(fallbackPayload);
          
        if (fallbackError) {
          console.error("Fallback profile upsert failed:", fallbackError);
        } else {
          console.log("Fallback profile upsert succeeded!");
        }
      } else {
        console.log("Profile upsert succeeded!");
      }
    }
  }
}

export function useProfile() {
  return useSyncExternalStore(
    (cb) => {
      listeners.add(cb);
      if (!initialized) initProfile();
      return () => listeners.delete(cb);
    },
    () => state,
    () => DEFAULTS,
  );
}

// Global listener for auth changes to re-init profile
if (typeof window !== "undefined") {
  supabase.auth.onAuthStateChange((event) => {
    if (event === "SIGNED_IN" || event === "SIGNED_OUT") {
      initialized = false;
      if (event === "SIGNED_OUT") {
        state = DEFAULTS;
        notify();
      } else {
        initProfile();
      }
    }
  });
}
