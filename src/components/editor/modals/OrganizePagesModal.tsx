import { useState } from "react";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { RotateCw, Trash2, SplitSquareHorizontal, Merge, GripHorizontal } from "lucide-react";
import { toast } from "sonner";
import { PDFDocument, degrees } from "pdf-lib";
import { saveDoc, markSaved } from "@/lib/annotation-store";

export function OrganizePagesModal({ 
  open, 
  onOpenChange, 
  pdfSourceUrl,
  pageCount,
  docId,
  docName
}: { 
  open: boolean; 
  onOpenChange: (open: boolean) => void;
  pdfSourceUrl: string;
  pageCount: number;
  docId: string;
  docName: string;
}) {
  const [pages, setPages] = useState<number[]>(Array.from({ length: pageCount }, (_, i) => i + 1));
  const [loading, setLoading] = useState(false);

  const handleRotate = (pageIdx: number) => {
    toast.info(`Rotating page ${pages[pageIdx]} is simulated in this preview.`);
  };

  const handleDelete = (pageIdx: number) => {
    if (pages.length <= 1) {
      toast.error("Cannot delete the last page.");
      return;
    }
    const newPages = [...pages];
    newPages.splice(pageIdx, 1);
    setPages(newPages);
  };

  const handleApplyChanges = async () => {
    setLoading(true);
    try {
      // Fetch the original PDF
      const res = await fetch(pdfSourceUrl);
      const arrayBuffer = await res.arrayBuffer();
      const originalPdf = await PDFDocument.load(arrayBuffer);

      // Create a new PDF
      const newPdf = await PDFDocument.create();
      
      // Copy pages in the new order
      const indicesToCopy = pages.map(p => p - 1);
      const copiedPages = await newPdf.copyPages(originalPdf, indicesToCopy);
      
      copiedPages.forEach((page) => {
        newPdf.addPage(page);
      });

      const pdfBytes = await newPdf.save();
      const blob = new Blob([pdfBytes as any], { type: "application/pdf" });
      const url = URL.createObjectURL(blob);
      
      // Download it (since we can't easily replace the current viewer state without a full reload in this architecture)
      const a = document.createElement("a");
      a.href = url;
      a.download = `Organized_${docName}`;
      a.click();
      URL.revokeObjectURL(url);
      
      toast.success("Changes applied! The organized PDF has been downloaded.");
      onOpenChange(false);
    } catch (e) {
      console.error(e);
      toast.error("Failed to organize pages.");
    } finally {
      setLoading(false);
    }
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-3xl max-h-[85vh] flex flex-col">
        <DialogHeader>
          <DialogTitle>Organize Pages</DialogTitle>
        </DialogHeader>

        <div className="flex items-center gap-2 mb-4">
          <Button variant="outline" size="sm" onClick={() => toast.info("Split feature coming soon.")}>
            <SplitSquareHorizontal className="w-4 h-4 mr-2" /> Split PDF
          </Button>
          <Button variant="outline" size="sm" onClick={() => toast.info("Merge feature coming soon.")}>
            <Merge className="w-4 h-4 mr-2" /> Merge Files
          </Button>
        </div>

        <div className="flex-1 overflow-y-auto min-h-[300px] border border-border rounded-lg bg-muted/20 p-4">
          <div className="grid grid-cols-3 sm:grid-cols-4 md:grid-cols-5 gap-4">
            {pages.map((p, idx) => (
              <div key={`${p}-${idx}`} className="relative group flex flex-col items-center">
                <div className="w-full aspect-[1/1.4] bg-white border border-border shadow-sm rounded-md flex items-center justify-center relative overflow-hidden transition-all hover:ring-2 ring-primary">
                  <span className="text-4xl font-bold text-muted/30 pointer-events-none">{p}</span>
                  
                  {/* Hover Tools */}
                  <div className="absolute inset-0 bg-black/40 opacity-0 group-hover:opacity-100 transition-opacity flex items-center justify-center gap-2">
                    <button onClick={() => handleRotate(idx)} className="p-1.5 bg-white rounded-full hover:bg-primary hover:text-white transition-colors" title="Rotate">
                      <RotateCw className="w-4 h-4 text-slate-800" />
                    </button>
                    <button onClick={() => handleDelete(idx)} className="p-1.5 bg-white rounded-full hover:bg-destructive hover:text-white transition-colors" title="Delete">
                      <Trash2 className="w-4 h-4 text-slate-800" />
                    </button>
                  </div>
                </div>
                <div className="mt-2 flex items-center gap-1 text-xs text-muted-foreground font-medium">
                  <GripHorizontal className="w-3 h-3 opacity-50 cursor-grab" />
                  Page {p}
                </div>
              </div>
            ))}
          </div>
        </div>

        <div className="flex justify-end gap-2 mt-4 pt-4 border-t border-border">
          <Button variant="ghost" onClick={() => onOpenChange(false)}>Cancel</Button>
          <Button onClick={handleApplyChanges} disabled={loading}>
            {loading ? "Applying..." : "Apply & Download"}
          </Button>
        </div>
      </DialogContent>
    </Dialog>
  );
}
