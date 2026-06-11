import { supabase } from "@/integrations/client";
import { useSpaceStore } from "@/lib/spaces-store";

export type PdfSource =
  | { kind: "file"; name: string; size: number; objectUrl: string }
  | { kind: "url"; name: string; size: number; url: string };

export type RecentPdf = {
  id: string;
  name: string;
  size: number;
  source: "file" | "url";
  url?: string;
  openedAt: number;
};

export type LibraryItem = RecentPdf & { addedAt: number; isBookmarked?: boolean };

// Volatile in-memory store for File objects/URLs
const memory = new Map<string, PdfSource>();

const libListeners = new Set<() => void>();
export function notifyLibrary() { libListeners.forEach((l) => l()); }
export function subscribeLibrary(cb: () => void) { libListeners.add(cb); return () => libListeners.delete(cb); }

// --- IndexedDB for Guest Files ---
export function initDB(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const request = indexedDB.open("inkwell_guest_files", 1);
    request.onupgradeneeded = () => {
      request.result.createObjectStore("files");
    };
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error);
  });
}

export async function storeGuestFile(id: string, file: File | Blob) {
  try {
    const db = await initDB();
    const tx = db.transaction("files", "readwrite");
    tx.objectStore("files").put(file, id);
    return new Promise((res, rej) => { tx.oncomplete = res; tx.onerror = rej; });
  } catch (e) {
    console.warn("Failed to store guest file in IndexedDB", e);
  }
}

export async function getGuestFile(id: string): Promise<File | Blob | null> {
  if (typeof window === "undefined") return null;
  try {
    const db = await initDB();
    const tx = db.transaction("files", "readonly");
    const req = tx.objectStore("files").get(id);
    return new Promise((res, rej) => {
      req.onsuccess = () => res(req.result || null);
      req.onerror = () => rej(req.error);
    });
  } catch (e) {
    console.warn("Failed to read guest file from IndexedDB", e);
    return null;
  }
}
// ---------------------------------

const LOCAL_LIB_KEY = "inkwell_library_v1";

function readLocalLibrary(): LibraryItem[] {
  if (typeof window === "undefined") return [];
  try { return JSON.parse(localStorage.getItem(LOCAL_LIB_KEY) || "[]"); } catch { return []; }
}

function saveLocalLibrary(items: LibraryItem[]) {
  if (typeof window === "undefined") return;
  try { localStorage.setItem(LOCAL_LIB_KEY, JSON.stringify(items)); } catch {}
}

/** Sync locally stored library items to Supabase after login */
export async function syncLocalToSupabase() {
  const { data: { session } } = await supabase.auth.getSession();
  if (!session?.user) return;

  const local = readLocalLibrary();
  if (!local.length) return;

  for (const item of local) {
    if (!item.url) continue;
    // Check if already exists in Supabase
    const { data: existing } = await (supabase as any)
      .from('documents')
      .select('id')
      .eq('id', item.id)
      .maybeSingle();
    if (!existing) {
      await (supabase as any).from('documents').insert({
        id: item.id,
        user_id: session.user.id,
        space_id: useSpaceStore.getState().currentSpaceId,
        title: item.name,
        file_url: item.url,
      });
    }
  }
  notifyLibrary();
}

export function setCurrent(id: string, source: PdfSource) {
  memory.set(id, source);
}
export function getCurrent(id: string): PdfSource | undefined { return memory.get(id); }

export async function loadSource(id: string): Promise<PdfSource | undefined> {
  const mem = memory.get(id);
  if (mem) return mem;

  // Try guest IndexedDB fallback if not in volatile memory
  const blob = await getGuestFile(id);
  if (blob) {
    const objectUrl = URL.createObjectURL(blob);
    const src: PdfSource = { kind: "file", name: "Recovered File.pdf", size: blob.size, objectUrl };
    setCurrent(id, src);
    return src;
  }
  return undefined;
}

export async function fetchLibrary(): Promise<LibraryItem[]> {
  if (typeof window === "undefined") return [];
  const { data: { session } } = await supabase.auth.getSession();

  // Guest mode — use localStorage
  if (!session?.user) return readLocalLibrary();

  // Logged in — fetch from Supabase
  const currentSpaceId = useSpaceStore.getState().currentSpaceId;
  
  let query = (supabase as any)
    .from('documents')
    .select('*')
    .order('updated_at', { ascending: false });

  if (currentSpaceId) {
    query = query.eq('space_id', currentSpaceId);
  } else {
    // If no space is selected, maybe return empty or all?
    // According to new rules, everything belongs to a space.
    // If they have no space, they shouldn't see anything.
    return [];
  }

  const { data, error } = await query;

  if (error || !data) return readLocalLibrary();

  const items: LibraryItem[] = data.map((doc: any) => ({
    id: doc.id,
    name: doc.title,
    size: 0,
    source: "url" as const,
    url: doc.file_url,
    isBookmarked: doc.is_bookmarked || false,
    openedAt: new Date(doc.updated_at).getTime(),
    addedAt: new Date(doc.created_at).getTime(),
  }));

  // Keep local copy in sync
  saveLocalLibrary(items);
  return items;
}

export async function uploadDocument(file: File): Promise<{ id: string, source: PdfSource }> {
  const { data: { session } } = await supabase.auth.getSession();

  // Guest mode — store file locally using an object URL
  if (!session?.user) {
    const objectUrl = URL.createObjectURL(file);
    const id = makeId();
    const source: PdfSource = { kind: "file", name: file.name, size: file.size, objectUrl };
    setCurrent(id, source);
    storeGuestFile(id, file); // Save to IndexedDB so it survives page refreshes!
    // Save metadata to local library
    const existing = readLocalLibrary();
    const newItem: LibraryItem = { id, name: file.name, size: file.size, source: "file", openedAt: Date.now(), addedAt: Date.now() };
    saveLocalLibrary([newItem, ...existing.filter(i => i.id !== id)]);
    notifyLibrary();
    return { id, source };
  }

  const fileExt = file.name.split('.').pop();
  const filePath = `${session.user.id}/${Math.random().toString(36).substring(2)}.${fileExt}`;

  const { error: uploadError } = await supabase.storage.from('pdfs').upload(filePath, file);
  if (uploadError) throw uploadError;

  const { data: { publicUrl } } = supabase.storage.from('pdfs').getPublicUrl(filePath);

  const currentSpaceId = useSpaceStore.getState().currentSpaceId;
  if (!currentSpaceId) throw new Error("Must select a workspace to upload");

  const { data: doc, error: dbError } = await (supabase as any)
    .from('documents')
    .insert({ user_id: session.user.id, space_id: currentSpaceId, title: file.name, file_url: publicUrl })
    .select('id')
    .single();

  if (dbError || !doc) throw dbError;

  const source: PdfSource = { kind: "url", name: file.name, size: file.size, url: publicUrl };
  setCurrent(doc.id, source);
  notifyLibrary();
  return { id: doc.id, source };
}

function isExternalUrl(url: string): boolean {
  if (!url) return false;
  if (url.startsWith('data:') || url.startsWith('blob:') || url.startsWith('/')) return false;
  
  try {
    const parsed = new URL(url);
    const supabaseUrl = import.meta.env.VITE_SUPABASE_URL || '';
    
    if (supabaseUrl) {
      const parsedSupabase = new URL(supabaseUrl);
      if (parsed.hostname === parsedSupabase.hostname) {
        return false;
      }
    }
    
    if (typeof window !== 'undefined') {
      if (parsed.hostname === window.location.hostname || 
          ['localhost', '127.0.0.1', '::1', '0.0.0.0'].includes(parsed.hostname)) {
        return false;
      }
    }
    
    return true;
  } catch {
    return false;
  }
}

export async function addUrlDocument(url: string, name: string, size: number): Promise<{ id: string, source: PdfSource }> {
  const { data: { session } } = await supabase.auth.getSession();
  
  let finalUrl = url;
  let finalSize = size;
  const userId = session?.user?.id || 'guest';

  // If this is an external URL, try to download and host it via Supabase Edge Function to avoid CORS and load faster
  if (isExternalUrl(url)) {
    let blob: Blob | null = null;
    
    // 1. In local dev mode, try to download via Vite dev server proxy first
    if (import.meta.env.DEV) {
      try {
        const response = await fetch(`/api/proxy-pdf?url=${encodeURIComponent(url)}`);
        if (response.ok) {
          blob = await response.blob();
          console.log("Successfully fetched external PDF via local dev proxy for upload");
        }
      } catch (err) {
        console.warn("Failed to fetch external PDF via local dev proxy:", err);
      }
    }

    // 2. If no blob, try the Edge Function
    if (!blob) {
      try {
        const { data: funcData, error: funcError } = await supabase.functions.invoke('fetch-pdf', {
          body: { url, name, userId }
        });
        
        if (funcError) {
          console.error("fetch-pdf edge function returned error:", funcError);
        } else if (funcData?.success && funcData?.fileUrl) {
          finalUrl = funcData.fileUrl;
          if (funcData.size) {
            finalSize = funcData.size;
          }
        }
      } catch (err) {
        console.error("Failed to invoke fetch-pdf edge function:", err);
      }
    }

    // 3. If we succeeded in getting a blob locally, and we have a session, upload it directly from the client!
    if (blob && session?.user) {
      try {
        const fileExt = name.split('.').pop() || 'pdf';
        const filePath = `${session.user.id}/${Math.random().toString(36).substring(2)}.${fileExt}`;
        const { error: uploadError } = await supabase.storage.from('pdfs').upload(filePath, blob, {
          contentType: 'application/pdf'
        });
        if (!uploadError) {
          const { data: { publicUrl } } = supabase.storage.from('pdfs').getPublicUrl(filePath);
          finalUrl = publicUrl;
          finalSize = blob.size;
          console.log("Successfully uploaded local dev proxy downloaded PDF directly to Supabase storage:", publicUrl);
        } else {
          console.error("Failed to upload downloaded PDF blob to Supabase storage:", uploadError);
        }
      } catch (uploadErr) {
        console.error("Failed uploading PDF blob:", uploadErr);
      }
    }
  }

  if (!session) {
    const id = makeId();
    const existing = readLocalLibrary();
    const source: PdfSource = { kind: "url", name, size: finalSize, url: finalUrl };
    const newItem: LibraryItem = { id, name, size: finalSize, source: "url", url: finalUrl, openedAt: Date.now(), addedAt: Date.now() };
    saveLocalLibrary([newItem, ...existing.filter(i => i.id !== id)]);
    setCurrent(id, source);
    notifyLibrary();
    return { id, source };
  }

  const currentSpaceId = useSpaceStore.getState().currentSpaceId;
  const { data: doc, error: dbError } = await (supabase as any)
    .from('documents')
    .insert({ user_id: session.user.id, space_id: currentSpaceId, title: name, file_url: finalUrl })
    .select('*')
    .single();

  if (dbError) throw dbError;

  const source: PdfSource = { kind: "url", name, size: finalSize, url: finalUrl };
  setCurrent(doc.id, source);
  notifyLibrary();
  return {
    id: doc.id,
    source
  };
}

export async function removeLibraryItem(id: string) {
  const { data: { session } } = await supabase.auth.getSession();
  if (!session?.user) return;

  await supabase.from('documents').delete().eq('id', id);
  notifyLibrary();
}

export async function renameLibraryItem(id: string, newName: string) {
  const { data: { session } } = await supabase.auth.getSession();
  
  if (!session?.user) {
    const existing = readLocalLibrary();
    const items = existing.map(i => i.id === id ? { ...i, name: newName } : i);
    saveLocalLibrary(items);
  } else {
    await (supabase as any).from('documents').update({ title: newName }).eq('id', id);
  }
  
  // Update memory cache too
  const mem = memory.get(id);
  if (mem) memory.set(id, { ...mem, name: newName });
  
  notifyLibrary();
}

export async function toggleBookmark(id: string): Promise<boolean> {
  const { data: { session } } = await supabase.auth.getSession();
  let newState = false;

  if (!session?.user) {
    const existing = readLocalLibrary();
    const items = existing.map(i => {
      if (i.id === id) {
        newState = !i.isBookmarked;
        return { ...i, isBookmarked: newState };
      }
      return i;
    });
    saveLocalLibrary(items);
  } else {
    try {
      const { data: doc, error: fetchError } = await (supabase as any).from('documents').select('is_bookmarked').eq('id', id).maybeSingle();
      if (fetchError) throw fetchError;
      if (doc) {
        newState = !doc.is_bookmarked;
        const { error: updateError } = await (supabase as any).from('documents').update({ is_bookmarked: newState }).eq('id', id);
        if (updateError) throw updateError;
      }
    } catch (e) {
      console.error("Failed to toggle bookmark in Supabase:", e);
      throw e;
    }
  }
  notifyLibrary();
  return newState;
}

export function formatSize(bytes: number) {
  if (!bytes) return "—";
  const units = ["B", "KB", "MB", "GB"];
  let i = 0;
  let n = bytes;
  while (n >= 1024 && i < units.length - 1) { n /= 1024; i++; }
  return `${n.toFixed(n < 10 && i > 0 ? 1 : 0)} ${units[i]}`;
}

export function makeId() { return Math.random().toString(36).slice(2, 10); }

export async function downloadPdf(url: string): Promise<string> {
  if (typeof window === "undefined") return url;
  
  // If this is a Supabase public URL, we don't need to download it into a Blob.
  // Returning the URL directly allows pdf.js to use HTTP range requests to stream the PDF!
  if (url.includes('/storage/v1/object/public/pdfs/')) {
    return url;
  }

  if (isExternalUrl(url)) {
    console.log("Downloading external PDF via proxy chain:", url);
    
    // 1. In local dev mode, try the Vite dev server proxy first
    if (import.meta.env.DEV) {
      try {
        const proxyUrl = `/api/proxy-pdf?url=${encodeURIComponent(url)}`;
        console.log("Trying local dev server proxy:", proxyUrl);
        const response = await fetch(proxyUrl);
        if (response.ok) {
          const blob = await response.blob();
          if (blob.type.includes('pdf') || (blob.size > 2000 && !blob.type.includes('html') && !blob.type.includes('text'))) {
            console.log("Successfully fetched PDF using local dev server proxy");
            return URL.createObjectURL(blob);
          }
        }
      } catch (err) {
        console.warn("Failed to fetch via local dev server proxy:", err);
      }
    }

    // 2. Try our own Edge Function! It's much faster and avoids CORS natively.
    try {
      const { data: { session } } = await supabase.auth.getSession();
      const userId = session?.user?.id || 'guest';
      const { data: funcData, error: funcError } = await supabase.functions.invoke('fetch-pdf', {
        body: { url, name: 'Proxy Download', userId }
      });
      
      if (!funcError && funcData?.success && funcData?.fileUrl) {
        console.log("Successfully fetched PDF via Supabase Edge Function");
        return funcData.fileUrl; // This returns the public Supabase bucket URL, which streams fast!
      }
    } catch (err) {
      console.warn("Failed to proxy via Edge Function in downloadPdf:", err);
    }

    // Fallback proxy list if edge function fails
    const proxyUrls = [
      `https://corsproxy.io/?${encodeURIComponent(url)}`,
      `https://api.allorigins.win/raw?url=${encodeURIComponent(url)}`,
      `https://api.codetabs.com/v1/proxy?quest=${encodeURIComponent(url)}`,
      url // Direct fallback
    ];

    for (const proxyUrl of proxyUrls) {
      try {
        console.log(`Trying proxy: ${proxyUrl}`);
        const response = await fetch(proxyUrl);
        if (response.ok) {
          const blob = await response.blob();
          // Verify that we actually got a PDF or a decent file size (not an error HTML page)
          if (blob.type.includes('pdf') || (blob.size > 2000 && !blob.type.includes('html') && !blob.type.includes('text'))) {
            console.log(`Successfully fetched PDF using proxy: ${proxyUrl}`);
            return URL.createObjectURL(blob);
          }
        }
        console.warn(`Proxy returned status ${response.status}: ${proxyUrl}`);
      } catch (err) {
        console.warn(`Proxy request failed: ${proxyUrl}`, err);
      }
    }
    
    // If all proxies fail, return original URL as a final fallback
    console.error("All PDF proxy routes failed. Falling back to original URL.");
    return url;
  }
  
  return url;
}
