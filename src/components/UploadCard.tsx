import { useCallback, useEffect, useRef, useState } from "react";
import { useNavigate } from "@tanstack/react-router";
import {
  FileUp,
  Link2,
  FileText,
  X,
  Loader2,
  ArrowRight,
  Sparkles,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  formatSize,
  makeId,
  uploadDocument,
  addUrlDocument,
  type PdfSource,
} from "@/lib/pdf-store";
import { useSpaceStore } from "@/lib/spaces-store";
import { cn } from "@/lib/utils";
import { toast } from "sonner";
import { Hint } from "@/components/ui/hint";

type FileChoice = { id: string; name: string; size: number; source: PdfSource };

export function UploadCard() {
  const navigate = useNavigate();
  const { currentSpaceId } = useSpaceStore();
  const inputRef = useRef<HTMLInputElement>(null);
  const [dragOver, setDragOver] = useState(false);
  const [choice, setChoice] = useState<FileChoice | null>(null);
  const [url, setUrl] = useState("");
  const [urlStatus, setUrlStatus] = useState<
    "idle" | "checking" | "ok" | "error"
  >("idle");
  const [urlMeta, setUrlMeta] = useState<{ name: string; size: number } | null>(
    null,
  );
  const [leaving, setLeaving] = useState(false);

  useEffect(() => {
    return () => {
      if (choice?.source.kind === "file") {
        URL.revokeObjectURL(choice.source.objectUrl);
      }
    };
  }, [choice]);

  const handleFiles = useCallback((files: FileList | null) => {
    const file = files?.[0];
    if (!file) return;
    if (
      file.type !== "application/pdf" &&
      !file.name.toLowerCase().endsWith(".pdf")
    ) {
      return;
    }
    const id = makeId();
    const objectUrl = URL.createObjectURL(file);
    setChoice({
      id,
      name: file.name,
      size: file.size,
      source: { kind: "file", name: file.name, size: file.size, objectUrl },
    });
  }, []);

  // URL validation: accept obvious PDF links immediately; HEAD-check ambiguous links briefly.
  useEffect(() => {
    setUrlMeta(null);
    const rawUrl = url.trim();
    if (!rawUrl) return setUrlStatus("idle");

    let cancelled = false;
    const controller = new AbortController();

    let parsed: URL;
    try {
      parsed = new URL(rawUrl);
      if (!/^https?:$/.test(parsed.protocol)) throw new Error("bad");
    } catch {
      setUrlStatus("error");
      return;
    }

    const lastPathSegment =
      parsed.pathname.split("/").filter(Boolean).pop() || "document.pdf";
    let name = lastPathSegment;
    try {
      name = decodeURIComponent(lastPathSegment);
    } catch {
      name = lastPathSegment;
    }
    if (parsed.pathname.toLowerCase().endsWith(".pdf")) {
      setUrlMeta({ name, size: 0 });
      setUrlStatus("ok");
      return;
    }

    setUrlStatus("checking");
    const t = setTimeout(async () => {
      let abortTimer: ReturnType<typeof setTimeout> | null = null;
      try {
        abortTimer = setTimeout(() => controller.abort(), 1800);
        const res = await fetch(rawUrl, {
          method: "HEAD",
          mode: "cors",
          signal: controller.signal,
        });
        if (cancelled) return;
        const type = res.headers.get("content-type") || "";
        const len = Number(res.headers.get("content-length") || 0);
        if (res.ok && type.toLowerCase().includes("pdf")) {
          setUrlMeta({ name, size: len });
          setUrlStatus("ok");
        } else {
          setUrlStatus("error");
        }
      } catch {
        if (!cancelled) setUrlStatus("error");
      } finally {
        if (abortTimer) clearTimeout(abortTimer);
      }
    }, 300);

    return () => {
      cancelled = true;
      controller.abort();
      clearTimeout(t);
    };
  }, [url]);

  const ready = !!choice || urlStatus === "ok";

  const [loading, setLoading] = useState(false);

  const handleOpen = async () => {
    try {
      setLoading(true);
      let payloadId = "";

      if (choice && choice.source.kind === "file") {
        const file = inputRef.current?.files?.[0];
        if (file) {
          toast.loading("Opening document…", { id: "upload" });
          const res = await uploadDocument(file);
          payloadId = res.id;
          toast.success("Ready!", { id: "upload" });
        }
      } else if (urlStatus === "ok" && urlMeta) {
        toast.loading("Loading from URL…", { id: "upload" });
        const res = await addUrlDocument(
          url.trim(),
          urlMeta.name,
          urlMeta.size,
        );
        payloadId = res.id;
        toast.success("Document added", { id: "upload" });
      }

      if (!payloadId) return;

      setLeaving(true);
      setTimeout(
        () =>
          navigate({
            to: "/$spaceId/editor/$id",
            params: {
              spaceId: currentSpaceId || "default",
              id: payloadId,
            },
          }),
        480,
      );
    } catch (e: unknown) {
      const message = e instanceof Error ? e.message : "Failed to add document";
      toast.error(message, { id: "upload" });
    } finally {
      setLoading(false);
    }
  };

  return (
    <div
      className={cn(
        "relative w-full max-w-2xl glass rounded-3xl p-8 md:p-10 animate-scale-in",
        leaving && "animate-zoom-out",
      )}
      style={{ boxShadow: "var(--shadow-float)" }}
    >
      <div className="mb-6 flex items-center gap-2 text-xs font-medium text-muted-foreground">
        <Sparkles className="h-3.5 w-3.5 text-primary" />
        <span>Drop a PDF, paste a link — start annotating instantly</span>
      </div>

      {/* Drop zone */}
      <div
        onDragOver={(e) => {
          e.preventDefault();
          setDragOver(true);
        }}
        onDragLeave={() => setDragOver(false)}
        onDrop={(e) => {
          e.preventDefault();
          setDragOver(false);
          handleFiles(e.dataTransfer.files);
        }}
        onClick={() => inputRef.current?.click()}
        className={cn(
          "group relative cursor-pointer rounded-2xl border-2 border-dashed p-8 text-center transition-all",
          "border-border hover:border-primary/50 hover:bg-primary/5",
          dragOver && "border-primary bg-primary/10 scale-[1.01]",
        )}
      >
        <input
          ref={inputRef}
          type="file"
          accept="application/pdf,.pdf"
          className="hidden"
          onChange={(e) => handleFiles(e.target.files)}
        />
        {choice ? (
          <div className="flex items-center justify-between gap-3 text-left animate-fade-in">
            <div className="flex min-w-0 items-center gap-3">
              <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-xl bg-gradient-to-br from-primary to-primary-glow text-primary-foreground shadow-lg">
                <FileText className="h-5 w-5" />
              </div>
              <div className="min-w-0">
                <p className="truncate font-medium">{choice.name}</p>
                <p className="text-xs text-muted-foreground">
                  {formatSize(choice.size)} · ready
                </p>
              </div>
            </div>
            <Hint label="Remove file" side="top">
              <button
                onClick={(e) => {
                  e.stopPropagation();
                  setChoice(null);
                }}
                className="rounded-full p-2 text-muted-foreground hover:bg-muted hover:text-foreground transition"
                aria-label="Remove file"
              >
                <X className="h-4 w-4" />
              </button>
            </Hint>
          </div>
        ) : (
          <div className="flex flex-col items-center gap-3">
            <div className="flex h-14 w-14 items-center justify-center rounded-2xl bg-primary/10 text-primary transition-transform group-hover:scale-110">
              <FileUp className="h-6 w-6" />
            </div>
            <div>
              <p className="font-semibold">Drag & drop your PDF</p>
              <p className="text-sm text-muted-foreground">
                or click to browse — PDF files only
              </p>
            </div>
          </div>
        )}
      </div>

      {/* Divider */}
      <div className="my-6 flex items-center gap-3 text-xs uppercase tracking-wider text-muted-foreground">
        <div className="h-px flex-1 bg-border" />
        <span>or</span>
        <div className="h-px flex-1 bg-border" />
      </div>

      {/* URL input */}
      <div className="space-y-2">
        <div className="relative">
          <Link2 className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
          <Input
            value={url}
            onChange={(e) => setUrl(e.target.value)}
            placeholder="Paste PDF URL"
            className="h-12 pl-10 pr-10 rounded-xl bg-background/60"
          />
          {urlStatus === "checking" && (
            <Loader2 className="absolute right-3 top-1/2 h-4 w-4 -translate-y-1/2 animate-spin text-muted-foreground" />
          )}
          {urlStatus === "ok" && (
            <span className="absolute right-3 top-1/2 -translate-y-1/2 text-xs font-medium text-primary">
              ✓ ready
            </span>
          )}
          {urlStatus === "error" && (
            <span className="absolute right-3 top-1/2 -translate-y-1/2 text-xs font-medium text-destructive">
              invalid
            </span>
          )}
        </div>
        {urlMeta && urlStatus === "ok" && (
          <p className="px-1 text-xs text-muted-foreground animate-fade-in">
            {urlMeta.name}
            {urlMeta.size > 0 ? ` · ${formatSize(urlMeta.size)}` : ""}
          </p>
        )}
      </div>

      {/* CTA */}
      <Button
        onClick={handleOpen}
        disabled={!ready || loading}
        className="mt-7 h-12 w-full rounded-xl text-base font-semibold transition-all disabled:opacity-40"
        style={
          ready
            ? {
                background: "var(--gradient-primary)",
                boxShadow: "var(--shadow-glass)",
              }
            : undefined
        }
      >
        {loading ? (
          <Loader2 className="mr-2 h-4 w-4 animate-spin" />
        ) : (
          "Open in Editor"
        )}
        {!loading && (
          <ArrowRight className="ml-1 h-4 w-4 transition-transform group-hover:translate-x-1" />
        )}
      </Button>
    </div>
  );
}
