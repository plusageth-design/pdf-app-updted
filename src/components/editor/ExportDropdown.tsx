import { useState } from "react";
import { Download, FileText, Image as ImageIcon, Link2, Share, Check, Users } from "lucide-react";
import { cn } from "@/lib/utils";
import { toast } from "sonner";
import { supabase } from "@/integrations/client";
import { openNudge } from "@/lib/nudge-store";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { SharePopover } from "../modals/ShareModal";

export function ExportDropdown({
  defaultName,
  estimatedBytes,
  onExportPdf,
  onPreview,
  shareUrl,
  spaceId,
  pdfId,
}: {
  defaultName: string;
  estimatedBytes?: number;
  onExportPdf: (fileName: string) => Promise<void> | void;
  onPreview?: () => void;
  shareUrl?: string;
  spaceId?: string;
  pdfId?: string;
}) {
  const [open, setOpen] = useState(false);
  const [busy, setBusy] = useState(false);
  const [shareOpen, setShareOpen] = useState(false);

  const handleDownload = async () => {
    const { data: { session } } = await supabase.auth.getSession();
    if (!session) {
      openNudge("Sign in to export files");
      setOpen(false);
      return;
    }

    setBusy(true);
    try {
      await onExportPdf(`${defaultName.replace(/\.pdf$/i, "") || "document"}.pdf`);
      setOpen(false);
    } finally { setBusy(false); }
  };

  const handleCopyLink = async () => {
    if (!shareUrl) return toast.error("No shareable link available");
    try {
      await navigator.clipboard.writeText(shareUrl);
      toast.success("Link copied to clipboard");
    } catch { toast.error("Couldn't copy link"); }
  };

  return (
    <SharePopover 
      spaceId={spaceId || ""} 
      pdfId={pdfId}
      onDownload={handleDownload}
      onExportImage={() => toast.info("Image export coming soon")}
    >
      <button
        title="Share & Export"
        className={cn(
          "flex h-9 items-center gap-1.5 rounded-lg px-3 text-xs font-medium transition active:scale-[0.97]",
          "bg-zinc-900 text-white hover:bg-black shadow-sm",
          busy && "opacity-80 cursor-wait"
        )}
        disabled={busy}
      >
        {busy ? <Check className="h-4 w-4 animate-pulse" /> : <Share className="h-4 w-4" />}
        <span className="hidden sm:inline">Share</span>
      </button>
    </SharePopover>
  );
}

function FormatBtn({ active, icon: Icon, label, onClick }: { active: boolean; icon: React.ElementType; label: string; onClick: () => void }) {
  return (
    <button
      onClick={onClick}
      className={cn(
        "flex h-9 items-center justify-center gap-1.5 rounded-md border text-xs font-medium transition active:scale-[0.97]",
        active ? "border-primary bg-primary/10 text-primary" : "border-border bg-background text-muted-foreground hover:bg-muted hover:text-foreground",
      )}
    >
      <Icon className="h-3.5 w-3.5" />
      {label}
    </button>
  );
}

function formatBytes(bytes?: number) {
  if (!bytes || !Number.isFinite(bytes)) return "—";
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / 1024 / 1024).toFixed(2)} MB`;
}
