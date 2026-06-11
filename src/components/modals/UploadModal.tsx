import { useState, useRef, useCallback, useEffect } from "react";
import { 
  FileUp, Link2, FileText, X, Loader2, ArrowRight, 
  Sparkles, Globe, Upload, Link as LinkIcon
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { 
  Dialog, 
  DialogContent, 
  DialogHeader, 
  DialogTitle, 
  DialogDescription,
  DialogTrigger 
} from "@/components/ui/dialog";
import { formatSize, makeId, uploadDocument, addUrlDocument, type PdfSource } from "@/lib/pdf-store";
import { useSpaceStore } from "@/lib/spaces-store";
import { cn } from "@/lib/utils";
import { toast } from "sonner";
import { useNavigate } from "@tanstack/react-router";

interface UploadModalProps {
  children: React.ReactNode;
  spaceId?: string;
}

export function UploadModal({ children, spaceId }: UploadModalProps) {
  const [open, setOpen] = useState(false);
  const navigate = useNavigate();
  const { currentSpaceId } = useSpaceStore();
  
  const inputRef = useRef<HTMLInputElement>(null);
  const [dragOver, setDragOver] = useState(false);
  const [file, setFile] = useState<File | null>(null);
  const [url, setUrl] = useState("");
  const [urlStatus, setUrlStatus] = useState<"idle" | "checking" | "ok" | "error">("idle");
  const [urlMeta, setUrlMeta] = useState<{ name: string; size: number } | null>(null);
  const [loading, setLoading] = useState(false);

  const handleFiles = useCallback((files: FileList | null) => {
    const f = files?.[0];
    if (!f) return;
    if (f.type !== "application/pdf" && !f.name.toLowerCase().endsWith(".pdf")) {
      toast.error("Please select a PDF file");
      return;
    }
    setFile(f);
  }, []);

  useEffect(() => {
    setUrlMeta(null);
    if (!url) return setUrlStatus("idle");
    let cancelled = false;
    setUrlStatus("checking");
    const t = setTimeout(async () => {
      try {
        const u = new URL(url);
        if (!/^https?:$/.test(u.protocol)) throw new Error("bad");
        try {
          const res = await fetch(url, { method: "HEAD", mode: "cors" });
          if (cancelled) return;
          const type = res.headers.get("content-type") || "";
          const len = Number(res.headers.get("content-length") || 0);
          if (res.ok && (type.includes("pdf") || u.pathname.toLowerCase().endsWith(".pdf"))) {
            setUrlMeta({ name: u.pathname.split("/").pop() || "document.pdf", size: len });
            setUrlStatus("ok");
          } else throw new Error("type");
        } catch {
          if (cancelled) return;
          if (u.pathname.toLowerCase().endsWith(".pdf")) {
            setUrlMeta({ name: u.pathname.split("/").pop() || "document.pdf", size: 0 });
            setUrlStatus("ok");
          } else setUrlStatus("error");
        }
      } catch {
        if (!cancelled) setUrlStatus("error");
      }
    }, 450);
    return () => { cancelled = true; clearTimeout(t); };
  }, [url]);

  const handleUpload = async () => {
    setLoading(true);
    try {
      let payloadId = "";
      if (file) {
        toast.loading("Uploading document...", { id: "upload" });
        const res = await uploadDocument(file);
        payloadId = res.id;
      } else if (urlStatus === "ok" && urlMeta) {
        toast.loading("Adding from URL...", { id: "upload" });
        const res = await addUrlDocument(url, urlMeta.name, urlMeta.size);
        payloadId = res.id;
      }

      if (payloadId) {
        toast.success("Document added!", { id: "upload" });
        setOpen(false);
        navigate({ 
          to: "/$spaceId/editor/$id", 
          params: { spaceId: spaceId || currentSpaceId || "default", id: payloadId } as any 
        });
      }
    } catch (err: any) {
      toast.error(err.message || "Failed to add document", { id: "upload" });
    } finally {
      setLoading(false);
    }
  };

  const reset = () => {
    setFile(null);
    setUrl("");
    setUrlStatus("idle");
    setUrlMeta(null);
  };

  return (
    <Dialog open={open} onOpenChange={(v) => { setOpen(v); if (!v) reset(); }}>
      <DialogTrigger asChild>
        {children}
      </DialogTrigger>
      <DialogContent className="max-w-[440px] p-0 overflow-hidden border-none bg-background shadow-[0_32px_64px_-12px_rgba(0,0,0,0.14)] rounded-[32px]">
        <div className="p-8 space-y-8">
          <DialogHeader className="space-y-2">
            <DialogTitle className="text-2xl font-bold tracking-tight">Add Document</DialogTitle>
            <DialogDescription className="text-sm text-muted-foreground font-medium">
              Upload a PDF file or import from a web URL to your workspace.
            </DialogDescription>
          </DialogHeader>

          <div className="space-y-6">
            {/* File Dropzone */}
            <div
              onDragOver={(e) => { e.preventDefault(); setDragOver(true); }}
              onDragLeave={() => setDragOver(false)}
              onDrop={(e) => {
                e.preventDefault();
                setDragOver(false);
                handleFiles(e.dataTransfer.files);
              }}
              onClick={() => inputRef.current?.click()}
              className={cn(
                "group relative cursor-pointer rounded-[24px] border-2 border-dashed p-8 text-center transition-all duration-200",
                "border-border hover:border-primary/40 hover:bg-muted/30",
                dragOver && "border-primary bg-primary/5 scale-[1.01]",
                file && "border-primary/30 bg-primary/5"
              )}
            >
              <input
                ref={inputRef}
                type="file"
                accept=".pdf"
                className="hidden"
                onChange={(e) => handleFiles(e.target.files)}
              />
              {file ? (
                <div className="flex items-center justify-between gap-4 text-left animate-in fade-in zoom-in-95">
                  <div className="flex items-center gap-4 min-w-0">
                    <div className="h-12 w-12 shrink-0 rounded-2xl bg-primary/10 text-primary flex items-center justify-center shadow-inner">
                      <FileText className="h-6 w-6" />
                    </div>
                    <div className="min-w-0">
                      <p className="text-sm font-bold truncate">{file.name}</p>
                      <p className="text-[11px] font-medium text-muted-foreground">{formatSize(file.size)} · ready</p>
                    </div>
                  </div>
                  <button 
                    onClick={(e) => { e.stopPropagation(); setFile(null); }}
                    className="p-2 hover:bg-muted rounded-full text-muted-foreground transition-all hover:text-foreground active:scale-90"
                  >
                    <X className="h-4 w-4" />
                  </button>
                </div>
              ) : (
                <div className="space-y-3">
                  <div className="h-14 w-14 mx-auto rounded-2xl bg-muted/50 flex items-center justify-center text-muted-foreground group-hover:scale-110 group-hover:text-primary transition-all duration-300">
                    <Upload className="h-7 w-7" />
                  </div>
                  <div>
                    <p className="text-sm font-bold">Click or drag PDF</p>
                    <p className="text-[11px] font-medium text-muted-foreground">PDF files up to 50MB</p>
                  </div>
                </div>
              )}
            </div>

            <div className="relative flex items-center justify-center py-1">
              <div className="absolute inset-0 flex items-center"><div className="w-full border-t border-border/50"></div></div>
              <span className="relative bg-background px-4 text-[10px] font-bold uppercase tracking-[0.2em] text-muted-foreground/40">or</span>
            </div>

            {/* URL Input */}
            <div className="space-y-3">
              <div className="relative group">
                <Globe className="absolute left-4 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground group-focus-within:text-primary transition-colors" />
                <Input 
                  placeholder="Paste PDF link here"
                  className="pl-11 h-12 rounded-2xl bg-muted/30 border-transparent focus-visible:ring-primary/20 focus-visible:bg-muted/50 transition-all font-medium text-sm"
                  value={url}
                  onChange={(e) => { setUrl(e.target.value); setFile(null); }}
                />
                {urlStatus === "checking" && <Loader2 className="absolute right-4 top-1/2 -translate-y-1/2 h-4 w-4 animate-spin text-muted-foreground" />}
                {urlStatus === "ok" && <span className="absolute right-4 top-1/2 -translate-y-1/2 text-[10px] font-bold text-primary tracking-tighter">READY</span>}
              </div>
              {urlMeta && urlStatus === "ok" && (
                <p className="text-[10px] px-2 font-medium text-muted-foreground truncate animate-in slide-in-from-top-1">{urlMeta.name}</p>
              )}
            </div>
          </div>

          <Button 
            onClick={handleUpload}
            disabled={(!file && urlStatus !== "ok") || loading}
            className="w-full h-12 rounded-[18px] font-bold text-sm bg-zinc-900 hover:bg-black text-white shadow-xl shadow-black/5 transition-all active:scale-[0.98] disabled:opacity-50"
          >
            {loading ? <Loader2 className="h-4 w-4 animate-spin mr-2" /> : <PlusCircle className="h-4 w-4 mr-2" />}
            {loading ? "Processing..." : "Add to Space"}
          </Button>
        </div>
      </DialogContent>
    </Dialog>
  );
}

function PlusCircle(props: any) {
  return (
    <svg
      {...props}
      xmlns="http://www.w3.org/2000/svg"
      width="24"
      height="24"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      <circle cx="12" cy="12" r="10" />
      <path d="M12 8v8" />
      <path d="M8 12h8" />
    </svg>
  );
}
