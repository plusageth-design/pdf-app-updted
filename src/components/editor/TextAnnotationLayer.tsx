/**
 * Rich text annotation overlay.
 *
 * Renders all text annotations for the current page as positioned, contentEditable
 * DOM nodes ON TOP of the Konva canvas. This gives us:
 *   - real text editing (cursor, selection, IME, copy/paste, native shortcuts)
 *   - crisp text at any zoom (DOM/text rendering, not bitmap)
 *   - drag, resize, rotate via custom handles
 *
 * Coordinates are stored in CSS-pixels at zoom=1. The layer multiplies them by
 * the current `zoom` to position/size on screen.
 */
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import type { TextAnno } from "@/lib/annotation-store";
import { makeId } from "@/lib/annotation-store";
import {
  ChevronDown, AlignLeft, AlignCenter, AlignRight, AlignJustify,
  Bold, Italic, Underline as UnderlineIcon, Strikethrough,
  List, ListOrdered, Trash2, Copy as CopyIcon, GripVertical,
  Paintbrush, ClipboardPaste, RotateCw, Lock, Unlock, Check,
  Pencil, Layers
} from "lucide-react";
import { FONT_FAMILIES, DEFAULT_FONT, findFontByFamily, type FontEntry } from "@/lib/text-fonts";
import { cn } from "@/lib/utils";
import { Hint } from "@/components/ui/hint";

type Props = {
  pageNumber: number;
  zoom: number;
  /** Page CSS width/height at zoom=1 — used to clamp and to position. */
  pageWidth: number;     // unused but reserved
  pageHeight: number;
  annotations: TextAnno[];
  selectedIds: string[];
  setSelectedIds: (ids: string[]) => void;
  /** Tool currently active in the editor. When "text", clicks empty space create a new box. */
  tool: "select" | "text" | string;
  defaultColor: string;
  defaultFontSize: number;
  addAnno: (a: TextAnno) => void;
  updateAnno: (id: string, patch: Partial<TextAnno>, useHistory?: boolean) => void;
  deleteAnno: (id: string) => void;
  /** Called after a drag-create — lets parent switch back to select tool. */
  onCreated?: (id: string) => void;
  onDrag?: () => void;
  onContextMenu?: (c: { x: number; y: number; annoId: string | null }) => void;
  onMoveGroup?: (id: string, dx: number, dy: number, isFinished?: boolean) => void;
  onMoveGroupStart?: (id: string) => void;
  editingId?: string | null;
  setEditingId?: (id: string | null) => void;
};

const MIN_W = 60;
const MIN_H = 24;

export function TextAnnotationLayer({
  pageNumber, zoom, pageHeight,
  annotations, selectedIds, setSelectedIds, tool,
  defaultColor, defaultFontSize,
  addAnno, updateAnno, deleteAnno, onCreated, onDrag, onContextMenu, onMoveGroup, onMoveGroupStart,
  editingId, setEditingId,
}: Props) {
  const wrapRef = useRef<HTMLDivElement>(null);
  const [hoverId, setHoverId] = useState<string | null>(null);
  const [dragCreate, setDragCreate] = useState<{ x: number; y: number; w: number; h: number } | null>(null);
  const dragCreateStart = useRef<{ x: number; y: number } | null>(null);

  // Active interaction (drag/resize/rotate)
  const op = useRef<
    | { kind: "move"; id: string; sx: number; sy: number; ox: number; oy: number; groupInit?: { id: string, x: number, y: number }[] }
    | { kind: "resize"; id: string; handle: ResizeHandle; sx: number; sy: number; box: { x: number; y: number; w: number; h: number } }
    | { kind: "rotate"; id: string; cx: number; cy: number; start: number; baseRot: number }
    | null
  >(null);

  const onlySelected = selectedIds.length === 1 ? selectedIds[0] : null;

  // ---- Pointer pipeline (capture on the wrapper) ----
  useEffect(() => {
    const w = wrapRef.current;
    if (!w) return;

    const toLocal = (e: PointerEvent) => {
      const r = w.getBoundingClientRect();
      return { x: (e.clientX - r.left) / zoom, y: (e.clientY - r.top) / zoom };
    };

    const onMove = (e: PointerEvent) => {
      if (!op.current && !dragCreateStart.current) return;
      e.preventDefault();
      const p = toLocal(e);
      if (op.current?.kind === "move") {
        const o = op.current;
        const dx = p.x - o.sx, dy = p.y - o.sy;
        
        // Direct DOM manipulation for smoothness
        const el = document.querySelector(`[data-text-id="${o.id}"]`) as HTMLElement;
        if (el) {
          el.style.left = `${(o.ox + dx) * zoom}px`;
          el.style.top = `${(o.oy + dy) * zoom}px`;
        }

        // Move other group members
        if (o.groupInit) {
          o.groupInit.forEach(init => {
            const m = annotations.find(x => x.id === init.id);
            if (!m || m.locked) return;
            if (m.type === "text") {
              const mel = document.querySelector(`[data-text-id="${m.id}"]`) as HTMLElement;
              if (mel) {
                mel.style.left = `${(init.x + dx) * zoom}px`;
                mel.style.top = `${(init.y + dy) * zoom}px`;
              }
            }
          });
        }
        
        // Notify parent to move other group members (Konva nodes, etc.)
        onMoveGroup?.(o.id, dx, dy);
        onDrag?.();
      } else if (op.current?.kind === "resize") {
        const o = op.current;
        const dx = p.x - o.sx, dy = p.y - o.sy;
        const next = applyResize(o.box, o.handle, dx, dy);
        updateAnno(o.id, next);
        onDrag?.();
      } else if (op.current?.kind === "rotate") {
        const o = op.current;
        const ang = Math.atan2(p.y - o.cy, p.x - o.cx) * (180 / Math.PI);
        let rot = o.baseRot + (ang - o.start);
        if (e.shiftKey) rot = Math.round(rot / 15) * 15;
        updateAnno(o.id, { rotation: ((rot % 360) + 360) % 360 });
        onDrag?.();
      } else if (dragCreateStart.current) {
        const s = dragCreateStart.current;
        const x = Math.min(s.x, p.x), y = Math.min(s.y, p.y);
        const wpx = Math.abs(p.x - s.x), hpx = Math.abs(p.y - s.y);
        setDragCreate({ x, y, w: wpx, h: hpx });
      }
    };

    const onUp = (e: PointerEvent) => {
      if (op.current) {
        if (op.current.kind === "move") {
          const o = op.current;
          const p = toLocal(e);
          const dx = p.x - o.sx, dy = p.y - o.sy;
          
          // Commit final positions to state
          const target = annotations.find(x => x.id === o.id);
          if (target?.groupId) {
            const members = annotations.filter(x => x.groupId === target.groupId && !x.locked);
            members.forEach(m => {
              if (m.type === "text") updateAnno(m.id, { x: m.x + dx, y: m.y + dy });
            });
            // Tell parent to finalize Konva nodes
            onMoveGroup?.(o.id, dx, dy, true);
          } else {
            updateAnno(o.id, { x: o.ox + dx, y: o.oy + dy });
          }
        }
        op.current = null;
        try { (e.target as Element).releasePointerCapture?.(e.pointerId); } catch {}
      }
      if (dragCreateStart.current) {
        const s = dragCreateStart.current;
        const p = toLocal(e);
        const x = Math.min(s.x, p.x), y = Math.min(s.y, p.y);
        const wpx = Math.max(MIN_W, Math.abs(p.x - s.x));
        const hpx = Math.max(MIN_H, Math.abs(p.y - s.y));
        const moved = Math.hypot(p.x - s.x, p.y - s.y) > 4;
        const id = makeId();
        const newAnno: TextAnno = {
          id, page: pageNumber, type: "text",
          x, y, text: "",
          width: moved ? wpx : 220,
          height: moved ? hpx : undefined,
          color: defaultColor,
          fontSize: defaultFontSize,
          fontFamily: DEFAULT_FONT.family,
          fontWeight: 400,
          align: "left",
          vAlign: "top",
          lineHeight: 1.4,
          padding: 6,
          opacity: 1,
          superscript: false,
          subscript: false,
          highlight: "transparent",
          strokeWidth: 0,
        };
        addAnno(newAnno);
        setSelectedIds([id]);
        setEditingId?.(id);
        onCreated?.(id);
        setDragCreate(null);
        dragCreateStart.current = null;
      }
    };

    window.addEventListener("pointermove", onMove);
    window.addEventListener("pointerup", onUp);
    window.addEventListener("pointercancel", onUp);
    return () => {
      window.removeEventListener("pointermove", onMove);
      window.removeEventListener("pointerup", onUp);
      window.removeEventListener("pointercancel", onUp);
    };
  }, [zoom, addAnno, updateAnno, defaultColor, defaultFontSize, pageNumber, setSelectedIds, onCreated]);

  // Esc to leave edit mode
  useEffect(() => {
    if (!editingId) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") setEditingId?.(null);
    };
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, [editingId]);

  // Click empty area in text-tool mode to start drag-create
  const onWrapPointerDown = (e: React.PointerEvent) => {
    if (tool !== "text") return;
    if (e.target !== wrapRef.current) return; // ignore clicks on a text box
    e.preventDefault();
    const r = wrapRef.current!.getBoundingClientRect();
    const p = { x: (e.clientX - r.left) / zoom, y: (e.clientY - r.top) / zoom };
    dragCreateStart.current = p;
    setDragCreate({ x: p.x, y: p.y, w: 0, h: 0 });
  };

  // -- Render --
  const layerStyle: React.CSSProperties = useMemo(() => ({
    // The layer fills the page and intercepts pointer events ONLY when text tool is
    // active or when a text annotation is the pointer target. We rely on
    // pointer-events on individual children otherwise.
    pointerEvents: tool === "text" ? "auto" : "none",
  }), [tool]);

  return (
    <div
      ref={wrapRef}
      className="absolute inset-0 z-[35]"
      style={layerStyle}
      onPointerDown={onWrapPointerDown}
    >
      {annotations.map((a) => (
        <TextBox
          key={a.id}
          anno={a}
          zoom={zoom}
          selected={selectedIds.includes(a.id)}
          editing={editingId === a.id}
          isOnlySelected={onlySelected === a.id}
          hovered={hoverId === a.id}
          onHover={setHoverId}
          onSelect={(shift) => {
            if (shift) setSelectedIds(selectedIds.includes(a.id) ? selectedIds.filter((x) => x !== a.id) : [...selectedIds, a.id]);
            else setSelectedIds([a.id]);
          }}
          onEdit={() => { setSelectedIds([a.id]); setEditingId?.(a.id); }}
          onLeaveEdit={() => setEditingId?.(null)}
          onUpdate={(patch) => updateAnno(a.id, patch)}
          onDelete={() => { deleteAnno(a.id); setEditingId?.(null); }}
          onContextMenu={(e) => {
            e.preventDefault(); e.stopPropagation();
            onContextMenu?.({ x: e.clientX, y: e.clientY, annoId: a.id });
          }}
          beginMove={(sx, sy) => { 
            onMoveGroupStart?.(a.id);
            let groupInit;
            if (a.groupId) {
              groupInit = annotations
                .filter(x => x.groupId === a.groupId && x.id !== a.id)
                .map(x => ({ id: x.id, x: x.x, y: x.y }));
            }
            op.current = { kind: "move", id: a.id, sx, sy, ox: a.x, oy: a.y, groupInit }; 
          }}
          beginResize={(handle, sx, sy) => {
            op.current = {
              kind: "resize", id: a.id, handle, sx, sy,
              box: { x: a.x, y: a.y, w: a.width || MIN_W, h: a.height || MIN_H },
            };
          }}
          beginRotate={(cx, cy, start) => { op.current = { kind: "rotate", id: a.id, cx, cy, start, baseRot: a.rotation || 0 }; }}
        />
      ))}

      {dragCreate && (
        <div
          className="pointer-events-none absolute rounded border border-dashed border-primary bg-primary/5"
          style={{
            left: dragCreate.x * zoom,
            top: dragCreate.y * zoom,
            width: dragCreate.w * zoom,
            height: dragCreate.h * zoom,
          }}
        />
      )}
    </div>
  );
}

// ----- Text box subcomponent -----

type ResizeHandle = "nw" | "n" | "ne" | "e" | "se" | "s" | "sw" | "w";

function TextBox({
  anno, zoom, selected, editing, isOnlySelected, hovered, onHover,
  onSelect, onEdit, onLeaveEdit, onUpdate, onDelete,
  beginMove, beginResize, beginRotate, onContextMenu,
}: {
  anno: TextAnno;
  zoom: number;
  selected: boolean;
  editing: boolean;
  isOnlySelected: boolean;
  hovered: boolean;
  onHover: (id: string | null) => void;
  onSelect: (shift: boolean) => void;
  onEdit: () => void;
  onLeaveEdit: () => void;
  onUpdate: (patch: Partial<TextAnno>) => void;
  onDelete: () => void;
  beginMove: (sx: number, sy: number) => void;
  beginResize: (h: ResizeHandle, sx: number, sy: number) => void;
  beginRotate: (cx: number, cy: number, start: number) => void;
  onContextMenu: (e: React.MouseEvent) => void;
}) {
  const ref = useRef<HTMLDivElement>(null);
  const editorRef = useRef<HTMLDivElement>(null);
  const wrapperRef = useRef<HTMLDivElement>(null);

  const font = findFontByFamily(anno.fontFamily);
  const padding = anno.padding ?? 6;

  // Sync HTML into the contentEditable when entering edit mode (avoid stomping while typing)
  useEffect(() => {
    if (editing && editorRef.current) {
      const html = anno.html ?? escapeHtml(anno.text || "");
      if (editorRef.current.innerHTML !== html) editorRef.current.innerHTML = html;
      // Place cursor at end
      requestAnimationFrame(() => {
        const el = editorRef.current!;
        el.focus();
        const range = document.createRange();
        range.selectNodeContents(el);
        range.collapse(false);
        const sel = window.getSelection();
        sel?.removeAllRanges();
        sel?.addRange(range);
      });
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [editing]);

  const commitEdit = useCallback(() => {
    if (!editorRef.current) return;
    const html = editorRef.current.innerHTML.trim();
    const text = editorRef.current.innerText;
    onUpdate({ html, text });
  }, [onUpdate]);

  // Auto-grow height as user types (only when no fixed height set or content exceeds)
  useEffect(() => {
    if (!editing) return;
    const el = editorRef.current; if (!el) return;
    const ro = new ResizeObserver(() => {
      // intentionally not setting height in store while typing — visual auto-grow
      // via min-height + content. Persist on blur.
    });
    ro.observe(el);
    return () => ro.disconnect();
  }, [editing]);

  const onPointerDownBox = (e: React.PointerEvent) => {
    // Don't initiate move while editing — let the cursor land in the text.
    if (editing) return;
    if ((e.target as HTMLElement).dataset.handle) return; // resize/rotate handles
    e.stopPropagation();
    onSelect(e.shiftKey);
    const r = ref.current!.parentElement!.getBoundingClientRect();
    beginMove((e.clientX - r.left) / zoom, (e.clientY - r.top) / zoom);
    try { (e.target as Element).setPointerCapture?.(e.pointerId); } catch {}
  };

  const onPointerDownHandle = (h: ResizeHandle) => (e: React.PointerEvent) => {
    e.stopPropagation();
    e.preventDefault();
    const r = ref.current!.parentElement!.getBoundingClientRect();
    beginResize(h, (e.clientX - r.left) / zoom, (e.clientY - r.top) / zoom);
  };

  const onPointerDownRotate = (e: React.PointerEvent) => {
    e.stopPropagation();
    e.preventDefault();
    const node = ref.current!;
    const rect = node.getBoundingClientRect();
    const parentRect = node.parentElement!.getBoundingClientRect();
    const cx = (rect.left + rect.width / 2 - parentRect.left) / zoom;
    const cy = (rect.top + rect.height / 2 - parentRect.top) / zoom;
    const start = Math.atan2(((e.clientY - parentRect.top) / zoom) - cy,
                              ((e.clientX - parentRect.left) / zoom) - cx) * (180 / Math.PI);
    beginRotate(cx, cy, start);
  };

  // Style mapping
  const wrapperStyle: React.CSSProperties = {
    position: "absolute",
    left: anno.x * zoom,
    top: anno.y * zoom,
    width: (anno.width || MIN_W) * zoom,
    height: anno.height ? anno.height * zoom : undefined,
    transform: anno.rotation ? `rotate(${anno.rotation}deg)` : undefined,
    transformOrigin: "center center",
    opacity: anno.opacity ?? 1,
    pointerEvents: anno.locked ? "none" : "auto",
    cursor: editing ? "text" : "move",
  };

  const boxStyle: React.CSSProperties = {
    width: "100%",
    minHeight: anno.height ? undefined : MIN_H * zoom,
    height: anno.height ? anno.height * zoom : undefined,
    background: anno.bg || "transparent",
    border: anno.borderWidth ? `${anno.borderWidth * zoom}px solid ${anno.borderColor || "transparent"}` : undefined,
    borderRadius: anno.borderRadius ? anno.borderRadius * zoom : undefined,
    boxShadow: anno.shadowBlur != null
      ? `${(anno.shadowOffsetX || 0) * zoom}px ${(anno.shadowOffsetY || 0) * zoom}px ${(anno.shadowBlur || 0) * zoom}px ${anno.shadowColor || "rgba(0,0,0,0.25)"}`
      : undefined,
    padding: padding * zoom,
    display: "flex",
    flexDirection: "column",
    justifyContent: anno.vAlign === "middle" ? "center" : anno.vAlign === "bottom" ? "flex-end" : "flex-start",
    boxSizing: "border-box",
    overflow: "hidden",
  };

  const textStyle: React.CSSProperties = {
    color: anno.color,
    fontSize: anno.fontSize * zoom,
    fontFamily: anno.fontFamily || DEFAULT_FONT.family,
    fontWeight: anno.bold ? "bold" : (anno.fontWeight || 400),
    fontStyle: anno.italic ? "italic" : "normal",
    textDecorationLine: [
      anno.underline ? "underline" : "",
      anno.strike ? "line-through" : "",
    ].filter(Boolean).join(" ") || undefined,
    textAlign: anno.align || "left",
    lineHeight: anno.lineHeight || 1.4,
    letterSpacing: anno.letterSpacing != null ? anno.letterSpacing * zoom : undefined,
    textTransform: anno.transform && anno.transform !== "none" ? anno.transform : undefined,
    width: "100%",
    outline: "none",
    whiteSpace: "pre-wrap",
    wordBreak: "break-word",
    cursor: editing ? "text" : "inherit",
    verticalAlign: anno.superscript ? "super" : anno.subscript ? "sub" : "baseline",
    backgroundColor: anno.highlight || "transparent",
    WebkitTextStroke: anno.strokeWidth ? `${anno.strokeWidth * zoom}px ${anno.strokeColor || "currentColor"}` : undefined,
    listStylePosition: "inside",
  };

  const renderListClass = anno.list === "bullet"
    ? "list-disc list-outside pl-5"
    : anno.list === "number"
      ? "list-decimal list-outside pl-5"
      : anno.list === "alpha"
        ? "list-[upper-alpha] list-outside pl-5"
        : anno.list === "roman"
          ? "list-[lower-roman] list-outside pl-5"
          : "";

  // Display content: show placeholder when empty
  const isEmpty = !(anno.text || anno.html);
  let displayHtml = anno.html || (anno.text ? escapeHtml(anno.text).replace(/\n/g, "<br/>") : "");

  const isList = ["bullet", "number", "alpha", "roman"].includes(anno.list || "");

  // If list is active, ensure lines are wrapped in divs for list-item behavior
  if (isList && !displayHtml.includes("<li") && !displayHtml.includes("<div")) {
    displayHtml = displayHtml.split("<br/>").map(line => `<div>${line || "&nbsp;"}</div>`).join("");
  }

  return (
    <div
      ref={(n) => { ref.current = n; wrapperRef.current = n; }}
      data-text-id={anno.id}
      className={cn(
        "group select-none",
        selected && "outline outline-2 outline-primary/70 outline-offset-[-1px]",
        !selected && hovered && !editing && "outline outline-1 outline-primary/40 outline-offset-[-1px]",
      )}
      style={wrapperStyle}
      onPointerDown={onPointerDownBox}
      onContextMenu={onContextMenu}
      onDoubleClick={(e) => { e.stopPropagation(); onEdit(); }}
      onPointerEnter={() => onHover(anno.id)}
      onPointerLeave={() => onHover(null)}
    >
      <div style={boxStyle}>
        {/* Force list-item behavior for children if list is active */}
        <style>{`
          .proper-list > * {
            display: ${isList ? "list-item" : "block"} !important;
            list-style: ${isList ? "inherit" : "none"} !important;
          }
          .proper-list {
            padding-left: ${isList ? "1.2em" : "0"} !important;
            list-style-position: outside !important;
          }
        `}</style>
        {editing ? (
          <div
            ref={editorRef}
            contentEditable
            suppressContentEditableWarning
            onInput={commitEdit}
            onBlur={() => { commitEdit(); onLeaveEdit(); }}
            onPointerDown={(e) => e.stopPropagation()}
            onDoubleClick={(e) => e.stopPropagation()}
            className={cn(renderListClass, "proper-list")}
            style={textStyle}
            spellCheck
          />
        ) : (
          <div
            className={cn(renderListClass, "proper-list")}
            style={{ ...textStyle, color: isEmpty ? "rgba(120,120,120,0.6)" : anno.color }}
            dangerouslySetInnerHTML={{ __html: isEmpty ? "Type something…" : displayHtml }}
          />
        )}
      </div>

      {/* Selection chrome — handles, rotate */}
      {selected && !anno.locked && (
        <>
          <div className="absolute -inset-[2px] pointer-events-none border-2 border-primary/60 rounded-[inherit] shadow-[0_0_0_1px_rgba(59,130,246,0.3)] animate-in fade-in zoom-in-95 duration-150" />
          {(["nw", "n", "ne", "e", "se", "s", "sw", "w"] as ResizeHandle[]).map((h) => (
            <span
              key={h}
              data-handle={h}
              onPointerDown={onPointerDownHandle(h)}
              className={cn(
                "absolute z-10 h-3 w-3 rounded-full border-2 border-primary bg-background shadow-md transition-transform hover:scale-125",
                handlePosClass(h),
                handleCursorClass(h),
              )}
            />
          ))}
          <span
            data-handle="rot"
            onPointerDown={onPointerDownRotate}
            title="Rotate"
            className="absolute -top-10 left-1/2 z-10 -translate-x-1/2 cursor-grab rounded-full border-2 border-primary bg-background p-1.5 shadow-lg transition-all hover:bg-primary hover:text-primary-foreground"
          >
            <RotateCw className="h-3.5 w-3.5" />
          </span>
        </>
      )}

      {/* Redundant chips removed — using global FloatingQuickToolbar */}
    </div>
  );
}

// ----- Helpers -----

function applyResize(box: { x: number; y: number; w: number; h: number }, h: ResizeHandle, dx: number, dy: number) {
  let { x, y, w, h: hh } = box;
  if (h.includes("e")) w = Math.max(MIN_W, box.w + dx);
  if (h.includes("s")) hh = Math.max(MIN_H, box.h + dy);
  if (h.includes("w")) {
    const nw = Math.max(MIN_W, box.w - dx);
    x = box.x + (box.w - nw);
    w = nw;
  }
  if (h.includes("n")) {
    const nh = Math.max(MIN_H, box.h - dy);
    y = box.y + (box.h - nh);
    hh = nh;
  }
  return { x, y, width: w, height: hh };
}

function handlePosClass(h: ResizeHandle) {
  switch (h) {
    case "nw": return "-left-1.5 -top-1.5";
    case "n":  return "left-1/2 -top-1.5 -translate-x-1/2";
    case "ne": return "-right-1.5 -top-1.5";
    case "e":  return "-right-1.5 top-1/2 -translate-y-1/2";
    case "se": return "-right-1.5 -bottom-1.5";
    case "s":  return "left-1/2 -bottom-1.5 -translate-x-1/2";
    case "sw": return "-left-1.5 -bottom-1.5";
    case "w":  return "-left-1.5 top-1/2 -translate-y-1/2";
  }
}
function handleCursorClass(h: ResizeHandle) {
  switch (h) {
    case "n": case "s": return "cursor-ns-resize";
    case "e": case "w": return "cursor-ew-resize";
    case "ne": case "sw": return "cursor-nesw-resize";
    case "nw": case "se": return "cursor-nwse-resize";
  }
}

function escapeHtml(s: string) {
  return s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
}

export { FONT_FAMILIES, type FontEntry };
