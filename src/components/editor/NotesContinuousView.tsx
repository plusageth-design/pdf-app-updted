import { lazy, Suspense, useEffect, useMemo, useRef } from "react";
import type { PDFDocumentProxy } from "pdfjs-dist";
import type { Anno, Tool } from "@/lib/annotation-store";
import { PageSkeleton } from "@/components/loading";

const PdfPage = lazy(() =>
  import("./PdfPage").then((m) => ({ default: m.PdfPage })),
);

type Props = {
  pdf: PDFDocumentProxy;
  pageCount: number;
  zoom: number;
  tool: Tool;
  color: string;
  size: number;
  opacity: number;
  snap: boolean;
  annotations: Anno[];
  selectedIds: string[];
  setSelectedIds: (ids: string[]) => void;
  addAnno: (a: Anno) => void;
  updateAnno: (id: string, patch: Partial<Anno>) => void;
  deleteAnnosAt: (x: number, y: number) => void;
  page: number;
  setPage: (n: number) => void;
  openNote?: (id: string) => void;
};

/** Samsung-Notes-style infinite vertical scroll. Minimal UI, pen-first. */
export function NotesContinuousView(props: Props) {
  const {
    pdf,
    pageCount,
    zoom,
    tool,
    color,
    size,
    opacity,
    snap,
    annotations,
    selectedIds,
    setSelectedIds,
    addAnno,
    updateAnno,
    deleteAnnosAt,
    page,
    setPage,
    openNote,
  } = props;

  const scrollRef = useRef<HTMLDivElement>(null);
  const pageRefs = useRef<Map<number, HTMLDivElement>>(new Map());

  // Scroll to active page when changed externally
  useEffect(() => {
    const el = pageRefs.current.get(page);
    if (el && scrollRef.current) {
      const top = el.offsetTop - 24;
      scrollRef.current.scrollTo({ top, behavior: "smooth" });
    }
  }, [page]);

  // Track which page is most visible to update `page`
  useEffect(() => {
    const root = scrollRef.current;
    if (!root || typeof IntersectionObserver === "undefined") return;
    const io = new IntersectionObserver(
      (entries) => {
        let bestRatio = 0;
        let bestPage = page;
        entries.forEach((e) => {
          if (e.intersectionRatio > bestRatio) {
            bestRatio = e.intersectionRatio;
            const n = Number((e.target as HTMLElement).dataset.page);
            if (n) bestPage = n;
          }
        });
        if (bestRatio > 0.5 && bestPage !== page) setPage(bestPage);
      },
      { root, threshold: [0.25, 0.5, 0.75] },
    );
    pageRefs.current.forEach((el) => io.observe(el));
    return () => io.disconnect();
    // re-bind when pageCount changes (refs may differ)
  }, [pageCount, setPage]); // eslint-disable-line react-hooks/exhaustive-deps

  const annotationsByPage = useMemo(() => {
    const map = new Map<number, Anno[]>();
    annotations.forEach((a) => {
      const list = map.get(a.page) || [];
      list.push(a);
      map.set(a.page, list);
    });
    return map;
  }, [annotations]);

  return (
    <div
      ref={scrollRef}
      className="relative flex-1 overflow-y-auto bg-background [scrollbar-gutter:stable]"
      style={{ scrollBehavior: "smooth" }}
    >
      {/* Subtle paper texture / lined background suggesting a notebook */}
      <div
        className="pointer-events-none absolute inset-0 opacity-[0.035]"
        style={{
          backgroundImage:
            "repeating-linear-gradient(to bottom, transparent 0, transparent 31px, currentColor 31px, currentColor 32px)",
        }}
      />

      <div className="mx-auto flex max-w-[920px] flex-col items-center gap-6 px-4 py-8">
        {Array.from({ length: pageCount }, (_, i) => i + 1).map((n) => {
          const pageAnnos = annotationsByPage.get(n) || [];
          return (
            <div
              key={n}
              data-page={n}
              ref={(el) => {
                if (el) pageRefs.current.set(n, el);
                else pageRefs.current.delete(n);
              }}
              className="relative w-full"
            >
              <div className="mb-1 flex items-center justify-between px-1 text-[10px] font-medium tracking-wider text-muted-foreground/70">
                <span>PAGE {n}</span>
                <span className="h-px flex-1 ml-3 bg-border/60" />
              </div>
              <div className="flex w-full justify-center">
                <Suspense fallback={<PageSkeleton />}>
                  <PdfPage
                    pdf={pdf}
                    pageNumber={n}
                    zoom={zoom}
                    tool={tool}
                    color={color}
                    size={size}
                    opacity={opacity}
                    snap={snap}
                    annotations={pageAnnos}
                    selectedIds={selectedIds}
                    setSelectedIds={setSelectedIds}
                    addAnno={addAnno}
                    updateAnno={updateAnno}
                    deleteAnnosAt={deleteAnnosAt}
                    openNote={openNote}
                  />
                </Suspense>
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}
