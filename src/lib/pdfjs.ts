// SSR-safe lazy loader for pdfjs-dist.
// pdfjs-dist references DOM globals (DOMMatrix, etc.) at module evaluation time,
type PdfjsModule = typeof import("pdfjs-dist");

import workerSrc from "pdfjs-dist/build/pdf.worker.min.mjs?url";

let _pdfjsPromise: Promise<PdfjsModule> | null = null;

export async function getPdfjs(): Promise<PdfjsModule> {
  if (typeof window === "undefined") {
    throw new Error("pdfjs is only available in the browser");
  }
  if (!_pdfjsPromise) {
    _pdfjsPromise = (async () => {
      const mod = await import("pdfjs-dist");
      mod.GlobalWorkerOptions.workerSrc = workerSrc;
      return mod;
    })();
  }
  return _pdfjsPromise;
}

// Backwards-compat proxy: any property access triggers the async load.
// All consumers should `await getPdfjs()` for proper typing, but legacy
// `pdfjsLib.getDocument(...)` calls still work because we return a thenable
// that resolves through the loaded module.
export const pdfjsLib: any = new Proxy(
  {},
  {
    get(_t, prop) {
      if (typeof window === "undefined") {
        // During SSR just return undefined for everything (no calls expected).
        return undefined;
      }
      // Lazy method proxy: pdfjsLib.getDocument(args) works without await.
      return (...args: any[]) => {
        const p = getPdfjs().then((m: any) => {
          const fn = m[prop as any];
          return typeof fn === "function" ? fn.apply(m, args) : fn;
        });
        // For pdfjs APIs returning { promise } we need to mimic that shape:
        if (prop === "getDocument") {
          return {
            promise: p.then((task: any) => task.promise ?? task),
          };
        }
        return p;
      };
    },
  },
);
