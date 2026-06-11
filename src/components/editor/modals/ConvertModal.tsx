import { useState } from "react";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { FileText, FileImage, AlertTriangle, Download } from "lucide-react";
import { toast } from "sonner";
import { exportAnnotatedPdf } from "@/lib/pdf-export";
import { Anno } from "@/lib/annotation-store";

export function ConvertModal({ 
  open, 
  onOpenChange, 
  mode,
  pdf,
  docName,
  annotations
}: { 
  open: boolean; 
  onOpenChange: (open: boolean) => void;
  mode: "word" | "image";
  pdf: any;
  docName: string;
  annotations: Anno[];
}) {
  const [loading, setLoading] = useState(false);

  const handleExport = async () => {
    if (mode === "word") {
      toast.info("PDF to Word conversion requires a backend service. This feature will be available in a future update.");
      onOpenChange(false);
      return;
    }

    if (mode === "image") {
      setLoading(true);
      try {
        toast.info("Generating high-resolution image...");
        // Use the existing export pipeline, but we'd need a specific image exporter.
        // For now, we use our exportAnnotatedPdf and inform the user it's a flattened PDF,
        // or we can implement real canvas-to-PNG here for the first page.
        const page = await pdf.getPage(1);
        const viewport = page.getViewport({ scale: 2 });
        const canvas = document.createElement("canvas");
        const ctx = canvas.getContext("2d");
        canvas.width = viewport.width;
        canvas.height = viewport.height;
        await page.render({ canvasContext: ctx!, viewport }).promise;
        
        const dataUrl = canvas.toDataURL("image/png");
        const a = document.createElement("a");
        a.href = dataUrl;
        a.download = `${docName}_Page1.png`;
        a.click();
        
        toast.success("First page exported as Image successfully!");
        onOpenChange(false);
      } catch (e) {
        console.error(e);
        toast.error("Failed to export image.");
      } finally {
        setLoading(false);
      }
    }
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-md">
        <DialogHeader>
          <div className="flex items-center gap-2 mb-2 text-primary">
            {mode === "word" ? <FileText className="w-5 h-5 text-blue-500" /> : <FileImage className="w-5 h-5 text-green-500" />}
            <DialogTitle>Convert to {mode === "word" ? "Word Document" : "Image"}</DialogTitle>
          </div>
          <DialogDescription>
            {mode === "word" 
              ? "Convert your PDF into an editable Microsoft Word document (.docx)."
              : "Export the pages of this PDF as high-quality PNG images."}
          </DialogDescription>
        </DialogHeader>

        <div className="space-y-4 py-4">
          {mode === "word" && (
            <div className="bg-amber-500/10 border border-amber-500/20 rounded-lg p-3 text-xs text-amber-600 flex gap-3">
              <AlertTriangle className="w-8 h-8 shrink-0" />
              <p>
                <strong>Client-Side Limitation:</strong> Converting PDF to an editable Word document requires advanced server-side processing or WASM modules which are currently not integrated. This action will be a stub.
              </p>
            </div>
          )}
          
          {mode === "image" && (
            <div className="bg-muted/50 rounded-lg p-3 text-xs text-muted-foreground flex gap-3">
              <Download className="w-6 h-6 shrink-0 text-green-500" />
              <p>
                This will export the first page of your PDF as a high-resolution PNG image.
              </p>
            </div>
          )}
        </div>

        <div className="flex justify-end gap-2 border-t border-border pt-4">
          <Button variant="ghost" onClick={() => onOpenChange(false)}>Cancel</Button>
          <Button onClick={handleExport} disabled={loading}>
            {loading ? "Exporting..." : `Export to ${mode === "word" ? "Word" : "Image"}`}
          </Button>
        </div>
      </DialogContent>
    </Dialog>
  );
}
