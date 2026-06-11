import { useState } from "react";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Lock, FileKey } from "lucide-react";
import { toast } from "sonner";
import { PDFDocument } from "pdf-lib";

export function SecurityModal({ 
  open, 
  onOpenChange, 
  pdfSourceUrl,
  docName
}: { 
  open: boolean; 
  onOpenChange: (open: boolean) => void;
  pdfSourceUrl: string;
  docName: string;
}) {
  const [password, setPassword] = useState("");
  const [loading, setLoading] = useState(false);

  const handleProtect = async () => {
    if (!password) {
      toast.error("Please enter a password.");
      return;
    }
    setLoading(true);
    try {
      const res = await fetch(pdfSourceUrl);
      const arrayBuffer = await res.arrayBuffer();
      const pdfDoc = await PDFDocument.load(arrayBuffer);

      // Encrypt the document
      (pdfDoc as any).encrypt({
        userPassword: password,
        ownerPassword: password,
        permissions: {
          printing: 'highResolution',
          modifying: false,
          copying: false,
        },
      });

      const pdfBytes = await pdfDoc.save();
      const blob = new Blob([pdfBytes as any], { type: "application/pdf" });
      const url = URL.createObjectURL(blob);
      
      const a = document.createElement("a");
      a.href = url;
      a.download = `Protected_${docName}`;
      a.click();
      URL.revokeObjectURL(url);
      
      toast.success("PDF protected successfully and downloaded!");
      onOpenChange(false);
    } catch (e) {
      console.error(e);
      toast.error("Failed to protect PDF.");
    } finally {
      setLoading(false);
      setPassword("");
    }
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-md">
        <DialogHeader>
          <div className="flex items-center gap-2 mb-2 text-primary">
            <Lock className="w-5 h-5" />
            <DialogTitle>Password Protect PDF</DialogTitle>
          </div>
          <DialogDescription>
            Encrypt your PDF to prevent unauthorized access. The document will be downloaded after protection.
          </DialogDescription>
        </DialogHeader>

        <div className="space-y-4 py-4">
          <div className="space-y-2">
            <Label>Document Password</Label>
            <Input 
              type="password" 
              placeholder="Enter secure password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
            />
          </div>
          
          <div className="bg-muted/50 rounded-lg p-3 text-xs text-muted-foreground flex gap-3">
            <FileKey className="w-8 h-8 shrink-0 text-amber-500" />
            <p>
              Once encrypted, this PDF cannot be opened or modified without the password. Please keep your password safe.
            </p>
          </div>
        </div>

        <div className="flex justify-end gap-2 border-t border-border pt-4">
          <Button variant="ghost" onClick={() => onOpenChange(false)}>Cancel</Button>
          <Button onClick={handleProtect} disabled={loading}>
            {loading ? "Encrypting..." : "Protect & Download"}
          </Button>
        </div>
      </DialogContent>
    </Dialog>
  );
}
