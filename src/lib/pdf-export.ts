import { PDFDocument, rgb, StandardFonts } from "pdf-lib";
import type { Anno } from "./annotation-store";
import { pdfjsLib } from "./pdfjs";

function hexToRgb(hex: string) {
  const h = hex.replace("#", "");
  const v = h.length === 3 ? h.split("").map((c) => c + c).join("") : h;
  const n = parseInt(v, 16);
  return rgb(((n >> 16) & 255) / 255, ((n >> 8) & 255) / 255, (n & 255) / 255);
}

/**
 * Export annotated PDF.
 * For source PDFs we can fetch as bytes (file objectURL or same-origin URL),
 * we use pdf-lib to draw vector annotations directly. Otherwise we fall back
 * to rasterising each page via pdf.js + canvas overlay.
 */
export async function exportAnnotatedPdf(opts: {
  sourceUrl: string;
  annotations: Anno[];
  fileName: string;
}) {
  const { sourceUrl, annotations, fileName } = opts;

  // Try vector path first
  try {
    const bytes = await fetch(sourceUrl).then((r) => r.arrayBuffer());
    const pdfDoc = await PDFDocument.load(bytes, { ignoreEncryption: true });
    const font = await pdfDoc.embedFont(StandardFonts.Helvetica);
    const pages = pdfDoc.getPages();

    for (const a of annotations) {
      if (a.hidden) continue;
      const page = pages[a.page - 1];
      if (!page) continue;
      const { width: pw, height: ph } = page.getSize();
      // Source canvas was rendered at scale 1.5 * zoom (CSS pixels at zoom=1 → scale 1.5)
      // Our annotation coords are in CSS pixels at the rendered viewport size = pw*1.5 / pw etc.
      // Easier: we know the canvas CSS dims when the user drew, but we stored at zoom=1 baseScale=1.5.
      // We'll convert assuming baseScale 1.5 mapping CSS px to PDF user units.
      const SCALE = 1.5;
      const toPdfX = (x: number) => x / SCALE;
      const toPdfY = (y: number) => ph - y / SCALE;

      const opacity = a.opacity ?? 1;
      if (a.type === "pen" || a.type === "highlighter") {
        const pts = a.points;
        for (let i = 0; i < pts.length - 2; i += 2) {
          page.drawLine({
            start: { x: toPdfX(pts[i]), y: toPdfY(pts[i + 1]) },
            end: { x: toPdfX(pts[i + 2]), y: toPdfY(pts[i + 3]) },
            thickness: a.size / SCALE,
            color: hexToRgb(a.color),
            opacity,
          });
        }
      } else if (a.type === "rect") {
        const x = Math.min(a.x, a.x + a.w);
        const y = Math.min(a.y, a.y + a.h);
        const w = Math.abs(a.w), h = Math.abs(a.h);
        page.drawRectangle({
          x: toPdfX(x), y: toPdfY(y + h),
          width: w / SCALE, height: h / SCALE,
          borderColor: hexToRgb(a.color), borderWidth: a.size / SCALE, opacity,
        });
      } else if (a.type === "circle") {
        const cx = a.x + a.w / 2, cy = a.y + a.h / 2;
        page.drawEllipse({
          x: toPdfX(cx), y: toPdfY(cy),
          xScale: Math.abs(a.w) / 2 / SCALE, yScale: Math.abs(a.h) / 2 / SCALE,
          borderColor: hexToRgb(a.color), borderWidth: a.size / SCALE, opacity,
        });
      } else if (a.type === "line" || a.type === "arrow") {
        page.drawLine({
          start: { x: toPdfX(a.x1), y: toPdfY(a.y1) },
          end: { x: toPdfX(a.x2), y: toPdfY(a.y2) },
          thickness: a.size / SCALE,
          color: hexToRgb(a.color), opacity,
        });
        // Arrow head
        if (a.type === "arrow") {
          const angle = Math.atan2(a.y2 - a.y1, a.x2 - a.x1);
          const len = Math.max(8, a.size * 2);
          for (const off of [Math.PI - 0.4, Math.PI + 0.4]) {
            const ax = a.x2 + Math.cos(angle + off) * len;
            const ay = a.y2 + Math.sin(angle + off) * len;
            page.drawLine({
              start: { x: toPdfX(a.x2), y: toPdfY(a.y2) },
              end: { x: toPdfX(ax), y: toPdfY(ay) },
              thickness: a.size / SCALE, color: hexToRgb(a.color), opacity,
            });
          }
        }
      } else if (a.type === "text") {
        page.drawText(a.text || "", {
          x: toPdfX(a.x),
          y: toPdfY(a.y) - a.fontSize / SCALE,
          size: a.fontSize / SCALE,
          font,
          color: hexToRgb(a.color), opacity,
        });
      } else if (a.type === "note") {
        page.drawRectangle({
          x: toPdfX(a.x), y: toPdfY(a.y + 28),
          width: 28 / SCALE, height: 28 / SCALE,
          color: hexToRgb(a.color), opacity: 0.9,
        });
      }
    }

    const out = await pdfDoc.save();
    download(new Blob([new Uint8Array(out)], { type: "application/pdf" }), fileName);
    return;
  } catch (e) {
    console.warn("Vector export failed, falling back to raster", e);
  }

  // Raster fallback: render each page + draw annotations to canvas
  const pdf = await pdfjsLib.getDocument(sourceUrl).promise;
  const pdfDoc = await PDFDocument.create();
  for (let p = 1; p <= pdf.numPages; p++) {
    const page = await pdf.getPage(p);
    const viewport = page.getViewport({ scale: 2 });
    const canvas = document.createElement("canvas");
    canvas.width = viewport.width; canvas.height = viewport.height;
    const ctx = canvas.getContext("2d")!;
    await page.render({ canvasContext: ctx, viewport, canvas }).promise;

    // Draw annotations (CSS px coord * scale ratio)
    const ratio = viewport.width / (viewport.width / 2 / 1.5 * 1.5); // identity; user coords assume CSS-px viewport at scale 1.5
    const k = viewport.width / (viewport.width / 2); // = 2 / 1 multiplier from CSS px to canvas px when our base was 1.5
    for (const a of annotations.filter((x) => x.page === p && !x.hidden)) {
      ctx.globalAlpha = a.opacity ?? 1;
      ctx.strokeStyle = (a as any).color || "#000";
      ctx.fillStyle = (a as any).color || "#000";
      ctx.lineWidth = ((a as any).size || 2) * k;
      ctx.lineCap = "round"; ctx.lineJoin = "round";
      if (a.type === "pen" || a.type === "highlighter") {
        ctx.beginPath();
        for (let i = 0; i < a.points.length; i += 2) {
          const x = a.points[i] * k, y = a.points[i + 1] * k;
          if (i === 0) ctx.moveTo(x, y); else ctx.lineTo(x, y);
        }
        ctx.stroke();
      } else if (a.type === "rect") {
        ctx.strokeRect(a.x * k, a.y * k, a.w * k, a.h * k);
      } else if (a.type === "circle") {
        ctx.beginPath();
        ctx.ellipse((a.x + a.w / 2) * k, (a.y + a.h / 2) * k, Math.abs(a.w / 2) * k, Math.abs(a.h / 2) * k, 0, 0, Math.PI * 2);
        ctx.stroke();
      } else if (a.type === "line" || a.type === "arrow") {
        ctx.beginPath(); ctx.moveTo(a.x1 * k, a.y1 * k); ctx.lineTo(a.x2 * k, a.y2 * k); ctx.stroke();
      } else if (a.type === "text") {
        ctx.font = `${a.fontSize * k}px Inter, sans-serif`;
        ctx.textBaseline = "top";
        ctx.fillText(a.text || "", a.x * k, a.y * k);
      }
      ctx.globalAlpha = 1;
    }
    const pngBytes = await new Promise<ArrayBuffer>((res) =>
      canvas.toBlob((b) => b!.arrayBuffer().then(res), "image/png")!,
    );
    const img = await pdfDoc.embedPng(pngBytes);
    const newPage = pdfDoc.addPage([viewport.width, viewport.height]);
    newPage.drawImage(img, { x: 0, y: 0, width: viewport.width, height: viewport.height });
  }
  const out = await pdfDoc.save();
  download(new Blob([new Uint8Array(out)], { type: "application/pdf" }), fileName);
}

function download(blob: Blob, name: string) {
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url; a.download = name; a.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}
