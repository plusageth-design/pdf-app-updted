import { useEffect, useState, useRef } from "react";
import { getPdfjs } from "@/lib/pdfjs";
import { getCurrent, downloadPdf, type LibraryItem } from "@/lib/pdf-store";
import { FileText, Loader2 } from "lucide-react";

const thumbnailCache = new Map<string, string>();

export function PdfThumbnail({ item }: { item: LibraryItem }) {
  const [url, setUrl] = useState<string | null>(thumbnailCache.get(item.id) || null);
  const [loading, setLoading] = useState(!url);
  const [error, setError] = useState(false);
  const canvasRef = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    if (url) return;

    let active = true;
    const generate = async () => {
      try {
        const pdfjs = await getPdfjs();
        
        let pdfUrl = item.url;
        if (!pdfUrl) {
          const source = getCurrent(item.id);
          if (source?.kind === "file") pdfUrl = source.objectUrl;
          else if (source?.kind === "url") pdfUrl = source.url;
        }

        if (!pdfUrl) throw new Error("No URL");

        const authenticatedUrl = await downloadPdf(pdfUrl);
        const loadingTask = pdfjs.getDocument(authenticatedUrl);
        const pdf = await loadingTask.promise;
        const page = await pdf.getPage(1);
        
        const viewport = page.getViewport({ scale: 0.5 });
        const canvas = document.createElement("canvas");
        const context = canvas.getContext("2d");
        
        canvas.height = viewport.height;
        canvas.width = viewport.width;

        if (!context) throw new Error("No context");

        await page.render({ canvasContext: context, viewport, canvas } as any).promise;
        
        if (active) {
          const dataUrl = canvas.toDataURL("image/webp", 0.6);
          thumbnailCache.set(item.id, dataUrl);
          setUrl(dataUrl);
        }
      } catch (err) {
        console.error("Thumbnail error:", err);
        if (active) setError(true);
      } finally {
        if (active) setLoading(false);
      }
    };

    generate();
    return () => { active = false; };
  }, [item.id, item.url, url]);

  if (error) {
    return (
      <div className="flex h-full w-full items-center justify-center bg-muted/50">
        <FileText className="h-12 w-12 text-muted-foreground/20" />
      </div>
    );
  }

  if (loading) {
    return (
      <div className="flex h-full w-full items-center justify-center bg-muted/30">
        <Loader2 className="h-6 w-6 animate-spin text-primary/40" />
      </div>
    );
  }

  return (
    <div className="h-full w-full overflow-hidden bg-white">
      {url && (
        <img 
          src={url} 
          alt={item.name} 
          className="h-full w-full object-cover object-top transition-transform duration-500 group-hover:scale-110" 
        />
      )}
    </div>
  );
}
