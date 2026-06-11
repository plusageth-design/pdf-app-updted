import { useEffect, useMemo, useRef, useState } from "react";
import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import {
  Sparkles, Send, Plus, Trash2, MessageSquare, FileText, Loader2, Settings as SettingsIcon, PanelLeft, ChevronDown, Bot, User as UserIcon, Share2, MoreVertical, Search as SearchIcon, ArrowLeft, LayoutDashboard, ChevronRight, History, Copy, Check, ChevronLeft, Moon, Sun, Monitor, Palette, X, Command, Mic, Paperclip as AttachmentIcon, Globe, Square, LogOut, Library, ThumbsUp, ThumbsDown, RotateCcw, Key, Eye, Mail, Download
} from "lucide-react";
import { Sheet, SheetContent, SheetHeader, SheetTitle } from "@/components/ui/sheet";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { useSpaceStore } from "@/lib/spaces-store";
import {
  useConversations, createConversation, getConversation, appendMessage,
  patchLastAssistant, deleteConversation, renameConversation, makeId, extractPdfText,
  updateConversation, updateMessageFeedback,
} from "@/lib/ai-chat-store";
import { useProfile } from "@/lib/profile-store";
import { supabase } from "@/integrations/client";
import { useAiKeys, showSelector, resolveProvider, setAiKeys, providerLabel } from "@/lib/ai-keys-store";
import { streamChat } from "@/lib/ai-service";
import { fetchLibrary, getCurrent } from "@/lib/pdf-store";
import { useSettings, setSettings, ThemeMode, ThemePreset } from "@/lib/settings-store";
import { cn } from "@/lib/utils";
import { toast } from "sonner";
import {
  DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger, DropdownMenuLabel, DropdownMenuSeparator,
  DropdownMenuSub, DropdownMenuSubTrigger, DropdownMenuSubContent, DropdownMenuPortal,
} from "@/components/ui/dropdown-menu";
import { Hint } from "@/components/ui/hint";
import { PdfChatSidebar } from "@/components/PdfChatSidebar";

type SearchParams = { id?: string; pdfId?: string };

export const Route = createFileRoute("/$spaceId/ai-chat")({
  validateSearch: (raw: Record<string, unknown>): SearchParams => ({
    id: typeof raw.id === "string" ? raw.id : undefined,
    pdfId: typeof raw.pdfId === "string" ? raw.pdfId : undefined,
  }),
  head: () => ({
    meta: [
      { title: "AI Chat — Inkwell" },
      { name: "description", content: "Chat with AI about your PDFs — summarize, explain, and explore." },
    ],
  }),
  component: AiChatPage,
});

function AiChatPage() {
  const { spaceId } = Route.useParams();
  const { currentSpaceId } = useSpaceStore();
  const { id: activeId, pdfId } = Route.useSearch();
  const navigate = useNavigate({ from: Route.fullPath });
  const profile = useProfile();
  const keys = useAiKeys();
  const provider = resolveProvider(keys);
  const showPicker = showSelector(keys);
  const conversations = useConversations();
  const settings = useSettings();

  const [input, setInput] = useState("");
  const [attachedImage, setAttachedImage] = useState<string | null>(null);
  const [streaming, setStreaming] = useState(false);
  const [pdfText, setPdfText] = useState<string>("");
  const [extracting, setExtracting] = useState(false);
  const scrollRef = useRef<HTMLDivElement>(null);
  const abortRef = useRef<AbortController | null>(null);
  const searchInputRef = useRef<HTMLInputElement>(null);
  const textareaRef = useRef<HTMLTextAreaElement>(null);
  const [chatListOpen, setChatListOpen] = useState(false);
  const [collapsed, setCollapsed] = useState(false);
  const [searchQuery, setSearchQuery] = useState("");
  const [isSearching, setIsSearching] = useState(false);
  const [highlightMsgId, setHighlightMsgId] = useState<string | null>(null);
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [recents, setRecents] = useState<{ id: string; name: string; url?: string }[]>([]);
  const [activePdfId, setActivePdfId] = useState<string | null>(pdfId || null);
  const [shareModal, setShareModal] = useState<{ content: string; title: string; pdfBlob?: Blob; pdfFilename?: string; pdfDownloaded?: boolean } | null>(null);

  useEffect(() => {
    fetchLibrary().then(setRecents);
  }, []);

  // Handle pdfId from URL (Instant jump to PDF-specific chat)
  useEffect(() => {
    if (pdfId && recents.length > 0) {
      setActivePdfId(pdfId);
      const existing = conversations.find(c => c.pdfId === pdfId);
      if (existing) {
        if (activeId !== existing.id) {
          navigate({ search: { id: existing.id } as any });
        }
      } else {
        const r = recents.find((x) => x.id === pdfId);
        const c = createConversation({ 
          title: r ? `Chat · ${r.name}` : "New PDF Chat", 
          pdfId: pdfId, 
          pdfName: r?.name 
        });
        navigate({ search: { id: c.id } as any });
      }
    }
  }, [pdfId, recents, conversations, activeId, navigate, createConversation]);

  // Sync URL ID with local state if needed (though store handles most)
  useEffect(() => {
    if (activeId && !conversations.find(c => c.id === activeId)) {
      // If ID in URL is invalid, clear it
      navigate({ search: { id: undefined } as any });
    }
  }, [activeId, conversations, navigate]);

  // Ctrl+K Shortcut
  useEffect(() => {
    const handleDown = (e: KeyboardEvent) => {
      if (e.key === "k" && (e.metaKey || e.ctrlKey)) {
        e.preventDefault();
        searchInputRef.current?.focus();
      }
    };
    window.addEventListener("keydown", handleDown);
    return () => window.removeEventListener("keydown", handleDown);
  }, []);

  // Auto-resize textarea when input changes (typing, pasting, PDF selections)
  useEffect(() => {
    const el = textareaRef.current;
    if (el) {
      el.style.height = "auto";
      el.style.height = `${Math.min(el.scrollHeight, 200)}px`;
    }
  }, [input]);

  const active = useMemo(() => (activeId ? conversations.find((c) => c.id === activeId) : undefined), [conversations, activeId]);
  
  const searchResults = useMemo(() => {
    if (!searchQuery.trim()) return [];
    const q = searchQuery.toLowerCase();
    const results: { convId: string; title: string; messageId: string; content: string; role: string }[] = [];
    
    conversations.forEach(c => {
      c.messages.forEach(m => {
        if (m.content.toLowerCase().includes(q)) {
          results.push({ convId: c.id, title: c.title, messageId: m.id, content: m.content, role: m.role });
        }
      });
    });
    return results.slice(0, 8);
  }, [conversations, searchQuery]);

  // Extract PDF text when context changes
  useEffect(() => {
    let cancelled = false;
    setPdfText("");
    if (!active?.pdfId) return;
    
    const src = getCurrent(active.pdfId);
    const url = src?.kind === "file" ? src.objectUrl : src?.kind === "url" ? src.url : recents.find((r) => r.id === active.pdfId)?.url;
    
    if (!url) return;
    setExtracting(true);
    extractPdfText(url, 30).then((t) => {
      if (!cancelled) setPdfText(t);
    }).catch((e) => {
      if (!cancelled) toast.error("Couldn't read PDF text: " + (e?.message || "unknown"));
    }).finally(() => { if (!cancelled) setExtracting(false); });
    
    return () => { cancelled = true; };
  }, [active?.pdfId, recents]);

  useEffect(() => {
    if (scrollRef.current && !highlightMsgId) {
      scrollRef.current.scrollTop = scrollRef.current.scrollHeight;
    }
  }, [active?.messages.length, streaming, highlightMsgId]);

  const newChat = (pdfId?: string) => {
    const r = pdfId ? recents.find((x) => x.id === pdfId) : undefined;
    const c = createConversation({ title: r ? `Chat · ${r.name}` : "New chat", pdfId, pdfName: r?.name });
    navigate({ search: (prev: any) => ({ ...prev, id: c.id }) });
    setSearchQuery("");
    setIsSearching(false);
  };

  const jumpToMessage = (convId: string, msgId: string) => {
    navigate({ search: (prev: any) => ({ ...prev, id: convId }), replace: true });
    setSearchQuery("");
    setIsSearching(false);
    setHighlightMsgId(msgId);
    
    // Use a slightly longer delay and repeat check to ensure DOM is ready
    let attempts = 0;
    const scrollInterval = setInterval(() => {
      const el = document.getElementById(`msg-${msgId}`);
      if (el) {
        el.scrollIntoView({ behavior: "smooth", block: "center" });
        clearInterval(scrollInterval);
        setTimeout(() => setHighlightMsgId(null), 3000);
      }
      if (++attempts > 5) clearInterval(scrollInterval);
    }, 100);
  };

  const send = async () => {
    if ((!input.trim() && !attachedImage) || streaming) return;
    let convId = activeId;
    if (!convId) {
      const c = createConversation({ title: input.trim().slice(0, 60) || "Image Message" });
      convId = c.id;
      navigate({ search: (prev: any) => ({ ...prev, id: convId }) });
    }
    const userMsg = { 
      id: makeId(), 
      role: "user" as const, 
      content: input.trim(), 
      createdAt: Date.now(),
      image: attachedImage || undefined
    };
    appendMessage(convId, userMsg);
    if (!getConversation(convId)?.title || getConversation(convId)?.title === "New chat") {
      renameConversation(convId, input.trim().slice(0, 60) || "Image Message");
    }
    setInput("");
    setAttachedImage(null);
    appendMessage(convId, { id: makeId(), role: "assistant", content: "", createdAt: Date.now() });
    setStreaming(true);
    abortRef.current?.abort();
    const ctrl = new AbortController();
    abortRef.current = ctrl;

    try {
      const conv = getConversation(convId)!;
      let acc = "";
      await streamChat({
        messages: conv.messages
          .filter((m) => !(m.role === "assistant" && m.content === ""))
          .map((m) => ({ role: m.role, content: m.content, image: m.image })),
        pdfContext: pdfText || undefined,
        signal: ctrl.signal,
        onDelta: (chunk) => { acc += chunk; patchLastAssistant(convId!, acc); },
      });
    } catch (e: any) {
      patchLastAssistant(convId!, `_${e?.message || "Something went wrong."}_`);
    } finally {
      setStreaming(false);
    }
  };

  const handleLike = (msgId: string) => {
    if (!activeId) return;
    const conv = getConversation(activeId);
    const msg = conv?.messages.find((m) => m.id === msgId);
    const newFeedback = msg?.feedback === "like" ? undefined : "like";
    updateMessageFeedback(activeId, msgId, newFeedback as any);
  };

  const handleDislike = (msgId: string) => {
    if (!activeId) return;
    const conv = getConversation(activeId);
    const msg = conv?.messages.find((m) => m.id === msgId);
    const newFeedback = msg?.feedback === "dislike" ? undefined : "dislike";
    updateMessageFeedback(activeId, msgId, newFeedback as any);
  };

  const fallbackCopyText = (text: string): boolean => {
    try {
      const ta = document.createElement("textarea");
      ta.value = text;
      ta.style.position = "fixed";
      ta.style.top = "0";
      ta.style.left = "0";
      ta.style.opacity = "0";
      document.body.appendChild(ta);
      ta.focus();
      ta.select();
      const ok = document.execCommand("copy");
      document.body.removeChild(ta);
      return ok;
    } catch {
      return false;
    }
  };

  const handleShare = (content: string) => {
    setShareModal({ content, title: "AI Response" });
  };

  const regenerate = async (msgId: string) => {
    if (streaming) return;
    const convId = activeId;
    if (!convId) return;

    const conv = getConversation(convId);
    if (!conv) return;

    const idx = conv.messages.findIndex((m) => m.id === msgId);
    if (idx === -1) return;

    // We take all messages up to the index of this assistant message
    const historyMessages = conv.messages.slice(0, idx);

    // Keep history and replace the target message with a blank one
    const newAssistantMsgId = makeId();
    updateConversation(convId, {
      messages: [
        ...historyMessages,
        { id: newAssistantMsgId, role: "assistant", content: "", createdAt: Date.now() }
      ]
    });

    setStreaming(true);
    abortRef.current?.abort();
    const ctrl = new AbortController();
    abortRef.current = ctrl;

    try {
      let acc = "";
      await streamChat({
        messages: historyMessages.map((m) => ({ role: m.role, content: m.content, image: m.image })),
        pdfContext: pdfText || undefined,
        signal: ctrl.signal,
        onDelta: (chunk) => { acc += chunk; patchLastAssistant(convId, acc); },
      });
    } catch (e: any) {
      patchLastAssistant(convId, `_${e?.message || "Something went wrong."}_`);
    } finally {
      setStreaming(false);
    }
  };

  const downloadFile = (content: string, filename: string, mimeType: string) => {
    const blob = new Blob([content], { type: mimeType });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = filename;
    a.click();
    URL.revokeObjectURL(url);
  };

  const exportAsText = () => {
    if (!active) return;
    const text = active.messages
      .map((m) => `${m.role === "user" ? "User" : "AI"}: ${m.content}\n[${new Date(m.createdAt).toLocaleString()}]\n`)
      .join("\n---\n\n");
    downloadFile(text, `${active.title || "chat"}.txt`, "text/plain");
    toast.success("Downloaded as TXT");
  };

  const exportAsJSON = () => {
    if (!active) return;
    const jsonStr = JSON.stringify(active.messages, null, 2);
    downloadFile(jsonStr, `${active.title || "chat"}.json`, "application/json");
    toast.success("Downloaded as JSON (Webpage data)");
  };

  const exportAsCSV = () => {
    if (!active) return;
    const headers = "Role,Content,Timestamp\n";
    const rows = active.messages
      .map((m) => {
        const escapedContent = `"${m.content.replace(/"/g, '""')}"`;
        const role = m.role === "user" ? "User" : "AI";
        const time = `"${new Date(m.createdAt).toLocaleString()}"`;
        return `${role},${escapedContent},${time}`;
      })
      .join("\n");
    downloadFile(headers + rows, `${active.title || "chat"}.csv`, "text/csv");
    toast.success("Downloaded as CSV");
  };

  const exportAsHTML = () => {
    if (!active) return;
    const htmlContent = `
<!DOCTYPE html>
<html>
<head>
  <meta charset="utf-8">
  <title>${active.title || "Chat History"}</title>
  <style>
    body { font-family: system-ui, -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif; max-width: 800px; margin: 40px auto; padding: 0 20px; line-height: 1.6; color: #1f2937; }
    h1 { border-bottom: 2px solid #e5e7eb; padding-bottom: 12px; }
    .msg { margin-bottom: 24px; padding: 16px; border-radius: 12px; }
    .user { background-color: #f3f4f6; }
    .ai { background-color: #eff6ff; }
    .role { font-weight: bold; margin-bottom: 6px; font-size: 14px; }
    .user .role { color: #2563eb; }
    .ai .role { color: #059669; }
    .meta { font-size: 11px; color: #6b7280; margin-top: 8px; text-align: right; }
    .content { white-space: pre-wrap; font-size: 15px; }
  </style>
</head>
<body>
  <h1>${active.title || "Chat History"}</h1>
  <div>
    ${active.messages
      .map(
        (m) => `
      <div class="msg ${m.role === "user" ? "user" : "ai"}">
        <div class="role">${m.role === "user" ? "User" : "AI Assistant"}</div>
        <div class="content">${m.content}</div>
        <div class="meta">${new Date(m.createdAt).toLocaleString()}</div>
      </div>
    `
      )
      .join("")}
  </div>
</body>
</html>
    `;
    downloadFile(htmlContent, `${active.title || "chat"}.html`, "text/html");
    toast.success("Downloaded as HTML");
  };

  const shareChatAsText = () => {
    if (!active || active.messages.length === 0) {
      toast.error("No messages to share");
      return;
    }
    const text = active.messages
      .map((m) => `${m.role === "user" ? "User" : "AI Assistant"}: ${m.content}`)
      .join("\n\n");

    setShareModal({
      content: text,
      title: active.title || "Chat History",
      pdfDownloaded: false,
    });
  };

  const exportAsPDF = async () => {
    if (!active || active.messages.length === 0) {
      toast.error("No messages to export");
      return;
    }

    toast.loading("Generating PDF...", { id: "export-pdf" });
    try {
      const { PDFDocument, rgb, StandardFonts } = await import("pdf-lib");
      const pdfDoc = await PDFDocument.create();
      const font = await pdfDoc.embedFont(StandardFonts.Helvetica);
      const boldFont = await pdfDoc.embedFont(StandardFonts.HelveticaBold);
      
      let page = pdfDoc.addPage([600, 800]);
      let { width, height } = page.getSize();
      
      let y = height - 50;
      
      // Title
      page.drawText(active.title || "AI Chat History", { x: 50, y, size: 16, font: boldFont, color: rgb(0.12, 0.12, 0.12) });
      y -= 30;
      
      // Divider line
      page.drawLine({
        start: { x: 50, y },
        end: { x: 550, y },
        thickness: 1,
        color: rgb(0.85, 0.85, 0.85),
      });
      y -= 25;

      const wrapText = (text: string, maxWidth: number, fontSize: number, activeFont: any) => {
        const paragraphs = text.split("\n");
        const lines: string[] = [];

        for (const paragraph of paragraphs) {
          if (paragraph.trim() === "") {
            lines.push(""); // empty line for paragraph spacing
            continue;
          }
          
          const words = paragraph.split(/\s+/);
          let currentLine = "";

          for (const word of words) {
            if (!word) continue;
            const testLine = currentLine ? `${currentLine} ${word}` : word;
            const w = activeFont.widthOfTextAtSize(testLine, fontSize);
            if (w > maxWidth) {
              lines.push(currentLine);
              currentLine = word;
            } else {
              currentLine = testLine;
            }
          }
          if (currentLine) lines.push(currentLine);
        }
        return lines;
      };

      for (const msg of active.messages) {
        const roleText = msg.role === "user" ? "User:" : "AI Assistant:";
        const roleColor = msg.role === "user" ? rgb(0.09, 0.38, 0.78) : rgb(0.06, 0.54, 0.28);
        
        if (y < 60) {
          page = pdfDoc.addPage([600, 800]);
          y = height - 50;
        }
        
        page.drawText(roleText, { x: 50, y, size: 11, font: boldFont, color: roleColor });
        y -= 15;

        // Strip simple markdown for pdf readability
        const cleanContent = msg.content
          .replace(/\*\*/g, "")
          .replace(/`/g, "")
          .replace(/_([^_]+)_/g, "$1");

        const contentLines = wrapText(cleanContent, 500, 10, font);
        for (const line of contentLines) {
          if (y < 40) {
            page = pdfDoc.addPage([600, 800]);
            y = height - 50;
          }
          if (line.trim() !== "") {
            page.drawText(line, { x: 50, y, size: 10, font, color: rgb(0.18, 0.18, 0.18) });
          }
          y -= 14;
        }
        y -= 15; // gap between messages
      }

      const pdfBytes = await pdfDoc.save();
      const pdfBlob = new Blob([pdfBytes.buffer as ArrayBuffer], { type: "application/pdf" });
      const pdfFilename = `${active.title || "chat"}.pdf`;

      // Download the PDF
      const pdfUrl = URL.createObjectURL(pdfBlob);
      const dlLink = document.createElement("a");
      dlLink.href = pdfUrl;
      dlLink.download = pdfFilename;
      dlLink.click();
      URL.revokeObjectURL(pdfUrl);

      toast.success("PDF downloaded!", { id: "export-pdf" });
    } catch (err: any) {
      console.error(err);
      toast.error("Failed to generate PDF: " + err.message, { id: "export-pdf" });
    }
  };

  const [listening, setListening] = useState(false);
  const [interimText, setInterimText] = useState("");
  const recognitionRef = useRef<any>(null);

  const stopGeneration = () => {
    abortRef.current?.abort();
    setStreaming(false);
  };

  const startSpeech = () => {
    if (listening && recognitionRef.current) {
      recognitionRef.current.stop();
      return;
    }

    const Recognition = (window as any).SpeechRecognition || (window as any).webkitSpeechRecognition;
    if (!Recognition) return toast.error("Speech recognition not supported in this browser.");
    
    const rec = new Recognition();
    recognitionRef.current = rec;
    rec.lang = "en-US";
    rec.continuous = true;
    rec.interimResults = true;

    rec.onstart = () => {
      setListening(true);
      setInterimText("");
    };
    
    rec.onresult = (e: any) => {
      let finalStr = "";
      let interimStr = "";
      for (let i = e.resultIndex; i < e.results.length; i++) {
        const transcript = e.results[i][0].transcript;
        if (e.results[i].isFinal) {
          finalStr += transcript;
        } else {
          interimStr += transcript;
        }
      }
      if (finalStr) {
        setInput(prev => prev + (prev ? " " : "") + finalStr);
        setInterimText("");
      } else {
        setInterimText(interimStr);
      }
    };
    
    rec.onerror = () => {
      setListening(false);
      setInterimText("");
    };
    
    rec.onend = () => {
      setListening(false);
      setInterimText("");
      recognitionRef.current = null;
    };
    
    rec.start();
  };

  const renderChatList = (isMobile?: boolean) => {
    const isCollapsed = collapsed && !isMobile;
    return (
      <div className="flex h-full w-full min-w-0 flex-col bg-[#F9F9F9] dark:bg-[#171717] border-r border-border/40 overflow-hidden">
        <div className={cn("flex h-14 shrink-0 items-center px-3 overflow-hidden", isCollapsed ? "justify-center" : "justify-between")}>
          {!isCollapsed && (
            <div className="flex items-center gap-2 px-1">
              <div className="h-6 w-6 rounded-md bg-primary flex items-center justify-center text-primary-foreground">
                <Sparkles className="h-3.5 w-3.5" />
              </div>
              <span className="text-sm font-semibold text-foreground truncate">
                Inkwell AI
              </span>
            </div>
          )}
          {!isMobile && (
            <Hint label={collapsed ? "Expand sidebar" : "Close sidebar"} side="right">
              <button 
                onClick={() => setCollapsed(!collapsed)}
                className="flex h-8 w-8 shrink-0 items-center justify-center rounded-md text-muted-foreground hover:bg-muted hover:text-foreground transition-all"
              >
                <PanelLeft className="h-4.5 w-4.5" />
              </button>
            </Hint>
          )}
        </div>

        <div className="px-3 pb-4 shrink-0 overflow-hidden">
          <Hint label="New Conversation" side="right" disabled={!isCollapsed}>
            <button
              onClick={() => { newChat(); if (isMobile) setChatListOpen(false); }}
              className={cn(
                "group flex items-center gap-2.5 rounded-lg bg-background border border-border/50 shadow-sm transition-all hover:bg-muted active:scale-95 text-foreground",
                isCollapsed ? "h-10 w-10 justify-center p-0 mx-auto" : "w-full px-3 py-2 text-[13px] font-medium"
              )}
            >
              <div className="flex items-center justify-center h-5 w-5 rounded bg-primary/10 text-primary">
                <Plus className="h-3.5 w-3.5" />
              </div>
              {!isCollapsed && <span className="truncate">New chat</span>}
            </button>
          </Hint>
        </div>

        <div className="flex-1 overflow-y-auto px-3 custom-scrollbar min-h-0">
          <div className="space-y-6">
            <div className="min-w-0">
              {!isCollapsed && conversations.length > 0 && (
                <p className="px-2 pb-2 text-xs font-semibold text-muted-foreground truncate">
                   Recent chats
                </p>
              )}
              <div className="space-y-0.5">
                {conversations.map((c) => (
                  <div key={c.id} className="group relative px-0.5 min-w-0">
                    <Hint label={c.title} side="right" disabled={!isCollapsed}>
                      <button
                        onClick={() => { navigate({ search: (prev: any) => ({ ...prev, id: c.id }) }); if (isMobile) setChatListOpen(false); }}
                        className={cn(
                          "flex w-full min-w-0 items-center gap-2.5 rounded-lg transition-all overflow-hidden pr-8",
                          isCollapsed ? "h-10 w-10 justify-center px-0 pr-0" : "px-2.5 py-2 text-left text-[13px] font-medium",
                          activeId === c.id 
                            ? "bg-muted/80 text-foreground" 
                            : "text-muted-foreground hover:bg-muted/50 hover:text-foreground",
                        )}
                      >
                        <MessageSquare className={cn("shrink-0 h-4 w-4", !isCollapsed && "text-muted-foreground/70", isCollapsed && "text-muted-foreground/70")} />
                        {!isCollapsed && <span className="truncate flex-1">{c.title}</span>}
                      </button>
                    </Hint>
                    {!isCollapsed && (
                      <Hint label="Delete chat" side="right">
                        <button
                          onClick={(e) => { e.stopPropagation(); deleteConversation(c.id); if (activeId === c.id) navigate({ search: (prev: any) => ({ ...prev, id: undefined }) }); }}
                          className="absolute right-1 top-1/2 flex h-7 w-7 -translate-y-1/2 items-center justify-center rounded-md text-muted-foreground opacity-0 transition-all hover:text-destructive group-hover:opacity-100"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      </Hint>
                    )}
                  </div>
                ))}
              </div>
            </div>

            {recents.length > 0 && (
              <div className="min-w-0 pb-4">
                {!isCollapsed && (
                  <p className="px-2 pb-2 text-xs font-semibold text-muted-foreground truncate">
                    Library context
                  </p>
                )}
                <div className="space-y-0.5">
                  {recents.slice(0, 6).map((r) => (
                    <div key={r.id} className="group relative px-0.5 min-w-0">
                      <Hint label={r.name} side="right" disabled={!isCollapsed}>
                        <button
                          onClick={() => { setActivePdfId(r.id); }}
                          className={cn(
                            "flex w-full min-w-0 items-center gap-2.5 rounded-lg transition-all overflow-hidden pr-14",
                            isCollapsed ? "h-10 w-10 justify-center px-0 pr-0" : "px-2.5 py-2 text-left text-[13px] font-medium text-muted-foreground hover:bg-muted/50 hover:text-foreground",
                          )}
                        >
                          <FileText className={cn("shrink-0 h-4 w-4", !isCollapsed && "text-muted-foreground/70", isCollapsed && "text-muted-foreground/70")} />
                          {!isCollapsed && <span className="truncate flex-1">{r.name}</span>}
                        </button>
                      </Hint>
                      {!isCollapsed && (
                        <div className="absolute right-1 top-1/2 -translate-y-1/2 flex items-center gap-0.5 opacity-0 group-hover:opacity-100 transition-opacity">
                          <Hint label="Open Viewer" side="top">
                            <button
                              onClick={() => { setActivePdfId(r.id); }}
                              className="flex h-6 w-6 items-center justify-center rounded-md text-muted-foreground hover:bg-muted hover:text-foreground transition-all"
                            >
                              <Eye className="h-3.5 w-3.5" />
                            </button>
                          </Hint>
                          <Hint label="Add in Chat" side="top">
                            <button
                              onClick={() => { newChat(r.id); if (isMobile) setChatListOpen(false); }}
                              className="flex h-6 w-6 items-center justify-center rounded-md text-muted-foreground hover:bg-muted hover:text-foreground transition-all"
                            >
                              <MessageSquare className="h-3.5 w-3.5" />
                            </button>
                          </Hint>
                        </div>
                      )}
                    </div>
                  ))}
                </div>
              </div>
            )}
          </div>
        </div>

        <div className={cn("mt-auto p-3 shrink-0 flex border-t border-border/50 bg-muted/5", isCollapsed ? "flex-col items-center gap-2" : "items-center justify-center gap-5")}>
          <Hint label="Workspace Dashboard" side={isCollapsed ? "right" : "top"}>
            <Link to="/$spaceId/dashboard" params={{ spaceId: spaceId || currentSpaceId || "default" } as any} className="flex h-9 w-9 items-center justify-center rounded-lg text-muted-foreground transition-colors hover:bg-muted hover:text-foreground">
              <ArrowLeft className="h-4 w-4" />
            </Link>
          </Hint>
          
          <Hint label="Profile" side={isCollapsed ? "right" : "top"}>
            <Link to="/profile" className="flex h-9 w-9 items-center justify-center rounded-lg text-muted-foreground transition-colors hover:bg-muted hover:text-foreground">
              <UserIcon className="h-4 w-4" />
            </Link>
          </Hint>
          
          <Dialog>
            <DialogTrigger asChild>
              <div>
                <Hint label="API Keys" side={isCollapsed ? "right" : "top"}>
                  <button className="flex h-9 w-9 items-center justify-center rounded-lg text-muted-foreground transition-colors hover:bg-muted hover:text-foreground">
                    <Key className="h-4 w-4" />
                  </button>
                </Hint>
              </div>
            </DialogTrigger>
            <DialogContent className="sm:max-w-[425px]">
              <DialogHeader>
                <DialogTitle>API Keys Settings</DialogTitle>
              </DialogHeader>
              <div className="grid gap-4 py-4">
                <div className="grid gap-2">
                  <Label htmlFor="openai">OpenAI API Key</Label>
                  <Input
                    id="openai"
                    type="password"
                    value={keys.openaiKey}
                    onChange={(e) => setAiKeys({ openaiKey: e.target.value })}
                    placeholder="sk-..."
                  />
                </div>
                <div className="grid gap-2">
                  <Label htmlFor="gemini">Gemini API Key</Label>
                  <Input
                    id="gemini"
                    type="password"
                    value={keys.geminiKey}
                    onChange={(e) => setAiKeys({ geminiKey: e.target.value })}
                    placeholder="AIza..."
                  />
                </div>
              </div>
            </DialogContent>
          </Dialog>

          <Hint label="Main Dashboard" side={isCollapsed ? "right" : "top"}>
            <Link to="/dashboard" className="flex h-9 w-9 items-center justify-center rounded-lg text-muted-foreground transition-colors hover:bg-muted hover:text-foreground">
              <LayoutDashboard className="h-4 w-4" />
            </Link>
          </Hint>
        </div>
      </div>
    );
  };

  return (
    <div className="flex h-screen w-full overflow-hidden bg-background">
      <aside className={cn("hidden shrink-0 md:flex transition-all duration-300 ease-in-out overflow-hidden min-w-0 border-r border-border/50", collapsed ? "w-16" : "w-56")}>
        {renderChatList(false)}
      </aside>

      <Sheet open={chatListOpen} onOpenChange={setChatListOpen}>
        <SheetContent side="left" className="w-64 border-none p-0 overflow-hidden">
          {renderChatList(true)}
        </SheetContent>
      </Sheet>

      <main className="relative flex min-w-0 flex-1 flex-col bg-background">
        <header className="flex h-14 shrink-0 items-center gap-2 px-3 border-b border-border/40 bg-background/90 backdrop-blur-xl z-50 min-w-0">
          {/* ── Left: mobile toggle + model selector (shrink-0) ── */}
          <div className="flex shrink-0 items-center gap-1.5">
            <button
              onClick={() => setChatListOpen(true)}
              className="flex h-8 w-8 items-center justify-center rounded-lg text-muted-foreground transition hover:bg-muted md:hidden"
            >
              <PanelLeft className="h-4.5 w-4.5" />
            </button>
            <DropdownMenu>
              <DropdownMenuTrigger asChild>
                <button className="flex items-center gap-1.5 rounded-lg px-2 py-1 text-sm font-semibold hover:bg-muted text-foreground transition-colors whitespace-nowrap">
                  <span>{providerLabel(provider)}</span>
                  <ChevronDown className="h-3.5 w-3.5 text-muted-foreground shrink-0" />
                </button>
              </DropdownMenuTrigger>
              <DropdownMenuContent align="start" className="w-56 rounded-xl p-1 shadow-md border border-border bg-background">
                <DropdownMenuLabel className="px-3 pb-2 pt-1 text-[10px] font-bold uppercase tracking-widest text-muted-foreground/45">Choose AI Model</DropdownMenuLabel>
                <DropdownMenuItem onClick={() => setAiKeys({ preferred: "openai" })} className={cn("flex items-center justify-between rounded-lg p-2 transition-colors cursor-pointer text-xs font-semibold", keys.preferred === "openai" ? "bg-muted text-foreground" : "hover:bg-muted")}>
                  <div className="flex items-center gap-2">
                    <div className="h-2 w-2 rounded-full bg-emerald-500 shadow-[0_0_8px_rgba(16,185,129,0.4)]" />
                    <span>GPT (OpenAI)</span>
                  </div>
                  {keys.preferred === "openai" && <Check className="h-3.5 w-3.5" />}
                </DropdownMenuItem>
                <DropdownMenuItem onClick={() => setAiKeys({ preferred: "gemini" })} className={cn("flex items-center justify-between rounded-lg p-2 transition-colors cursor-pointer text-xs font-semibold", keys.preferred === "gemini" ? "bg-muted text-foreground" : "hover:bg-muted")}>
                  <div className="flex items-center gap-2">
                    <div className="h-2 w-2 rounded-full bg-indigo-500 shadow-[0_0_8px_rgba(99,102,241,0.4)]" />
                    <span>Gemini (Google)</span>
                  </div>
                  {keys.preferred === "gemini" && <Check className="h-3.5 w-3.5" />}
                </DropdownMenuItem>
                <DropdownMenuItem onClick={() => setAiKeys({ preferred: "auto" })} className={cn("flex items-center justify-between rounded-lg p-2 transition-colors cursor-pointer text-xs font-semibold", keys.preferred === "auto" ? "bg-muted text-foreground" : "hover:bg-muted")}>
                  <div className="flex items-center gap-2">
                    <div className="h-2 w-2 rounded-full bg-primary/20" />
                    <span>Auto-Select</span>
                  </div>
                  {keys.preferred === "auto" && <Check className="h-3.5 w-3.5" />}
                </DropdownMenuItem>
              </DropdownMenuContent>
            </DropdownMenu>
          </div>

          {/* ── Center: search bar — flex-1 min-w-0 so it yields space ── */}
          <div className="hidden md:flex flex-1 min-w-0 items-center justify-center">
            <div className="relative group w-full max-w-[260px]">
              <div className={cn(
                "flex h-8 items-center gap-2 rounded-lg border border-border/60 bg-muted/20 px-2.5 transition-all duration-300",
                isSearching ? "border-primary/40 bg-background ring-2 ring-primary/5 shadow-sm" : "hover:border-primary/20 hover:bg-muted/40"
              )}>
                <SearchIcon className={cn("h-3.5 w-3.5 shrink-0 transition-colors", isSearching ? "text-primary" : "text-muted-foreground/60")} />
                <input
                  ref={searchInputRef}
                  onFocus={() => setIsSearching(true)}
                  onBlur={() => setTimeout(() => setIsSearching(false), 200)}
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder="Search Chat..."
                  className="flex-1 min-w-0 bg-transparent text-[11px] font-medium outline-none placeholder:text-muted-foreground/40"
                />
                <kbd className="hidden rounded-md border border-border/50 bg-muted/30 px-1 py-0.5 text-[8px] font-bold text-muted-foreground/60 xl:inline-block shrink-0">
                  ⌘K
                </kbd>
              </div>

              {isSearching && searchQuery.trim() && (
                <div className="absolute top-full left-0 right-0 mt-2 rounded-xl border border-border bg-card p-1 shadow-lg animate-in fade-in slide-in-from-top-1 overflow-hidden z-50">
                  <div className="max-h-[260px] overflow-y-auto custom-scrollbar">
                    {searchResults.length === 0 ? (
                      <div className="py-5 text-center">
                        <p className="text-[10px] font-semibold text-muted-foreground/30">No matches</p>
                      </div>
                    ) : (
                      searchResults.map((res, i) => (
                        <button
                          key={`${res.convId}-${i}`}
                          onMouseDown={(e) => { e.preventDefault(); jumpToMessage(res.convId, res.messageId); }}
                          className="flex w-full items-start gap-2 rounded-lg p-2 text-left transition hover:bg-muted"
                        >
                          <div className={cn(
                            "mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center rounded border",
                            res.role === "user" ? "bg-muted text-muted-foreground/60" : "bg-primary/5 text-primary border-primary/10"
                          )}>
                            {res.role === "user" ? <UserIcon className="h-2.5 w-2.5" /> : <Bot className="h-2.5 w-2.5" />}
                          </div>
                          <div className="min-w-0 flex-1">
                            <p className="text-[10px] font-bold text-primary truncate mb-0.5">{res.title}</p>
                            <p className="text-[11px] font-medium text-foreground line-clamp-2 leading-tight opacity-75">
                              {res.content.split(new RegExp(`(${searchQuery})`, "gi")).map((part, j) => 
                                part.toLowerCase() === searchQuery.toLowerCase() 
                                  ? <mark key={j} className="bg-primary/20 text-primary rounded-sm px-0.5">{part}</mark>
                                  : part
                              )}
                            </p>
                          </div>
                        </button>
                      ))
                    )}
                  </div>
                </div>
              )}
            </div>
          </div>

          {/* ── Right: actions — shrink-0, compact gap ── */}
          <div className="flex shrink-0 items-center gap-0.5 ml-auto">
            {active?.pdfName && (
              <Hint label="View PDF in Sidebar">
                <button
                  onClick={() => active.pdfId && setActivePdfId(active.pdfId)}
                  className="hidden xl:flex items-center gap-1.5 rounded-md border border-border bg-muted/40 hover:bg-muted/75 px-2 py-1 text-[10px] font-semibold text-muted-foreground transition-all duration-200 max-w-[100px] mr-1"
                >
                  <AttachmentIcon className="h-2.5 w-2.5 text-primary animate-pulse shrink-0" />
                  <span className="truncate">{active.pdfName}</span>
                </button>
              </Hint>
            )}

            <DropdownMenu>
              <Hint label="Theme" side="bottom">
                <DropdownMenuTrigger asChild>
                  <button className="flex h-8 w-8 items-center justify-center rounded-lg text-muted-foreground hover:bg-muted hover:text-foreground">
                    <Palette className="h-4 w-4" />
                  </button>
                </DropdownMenuTrigger>
              </Hint>
              <DropdownMenuContent align="end" className="w-44 rounded-xl p-1 shadow-md border border-border bg-background">
                <DropdownMenuLabel className="px-2 pb-1.5 pt-1 text-[9px] font-bold uppercase tracking-widest text-muted-foreground/60">Appearance</DropdownMenuLabel>
                <DropdownMenuItem onClick={() => setSettings({ theme: "light" })} className={cn("flex items-center gap-2 rounded-lg p-1.5 cursor-pointer text-xs font-medium", settings.theme === "light" && "bg-muted")}>
                  <Sun className="h-3.5 w-3.5" /> <span>Light</span>
                </DropdownMenuItem>
                <DropdownMenuItem onClick={() => setSettings({ theme: "dark" })} className={cn("flex items-center gap-2 rounded-lg p-1.5 cursor-pointer text-xs font-medium", settings.theme === "dark" && "bg-muted")}>
                  <Moon className="h-3.5 w-3.5" /> <span>Dark</span>
                </DropdownMenuItem>
                <DropdownMenuItem onClick={() => setSettings({ theme: "system" })} className={cn("flex items-center gap-2 rounded-lg p-1.5 cursor-pointer text-xs font-medium", settings.theme === "system" && "bg-muted")}>
                  <Monitor className="h-3.5 w-3.5" /> <span>System</span>
                </DropdownMenuItem>
                <DropdownMenuSeparator className="my-1 opacity-50" />
                <DropdownMenuLabel className="px-2 pb-1.5 pt-1 text-[9px] font-bold uppercase tracking-widest text-muted-foreground/60">Theme Presets</DropdownMenuLabel>
                <ThemePresetItem active={settings.themePreset === "default"} onClick={() => setSettings({ themePreset: "default" })} label="Default" color="bg-primary" />
                <ThemePresetItem active={settings.themePreset === "slate"} onClick={() => setSettings({ themePreset: "slate" })} label="Slate" color="bg-[#334155]" />
                <ThemePresetItem active={settings.themePreset === "indigo"} onClick={() => setSettings({ themePreset: "indigo" })} label="Indigo" color="bg-indigo-500" />
                <ThemePresetItem active={settings.themePreset === "emerald"} onClick={() => setSettings({ themePreset: "emerald" })} label="Emerald" color="bg-emerald-500" />
              </DropdownMenuContent>
            </DropdownMenu>

            <DropdownMenu>
              <DropdownMenuTrigger asChild>
                <button className="flex h-8 w-8 items-center justify-center rounded-lg text-muted-foreground hover:bg-muted hover:text-foreground">
                  <MoreVertical className="h-4 w-4" />
                </button>
              </DropdownMenuTrigger>
              <DropdownMenuContent align="end" className="w-48 rounded-xl p-1 shadow-md border border-border bg-background z-[100]">
                <DropdownMenuLabel className="px-2 pb-1.5 pt-1 text-[9px] font-bold uppercase tracking-widest text-muted-foreground/40">Chat Actions</DropdownMenuLabel>
                
                <DropdownMenuSub>
                  <DropdownMenuSubTrigger className="flex items-center gap-2 rounded-lg p-2 cursor-pointer text-xs font-semibold">
                    <FileText className="h-3.5 w-3.5 text-muted-foreground" />
                    <span>Download Chat</span>
                  </DropdownMenuSubTrigger>
                  <DropdownMenuPortal>
                    <DropdownMenuSubContent className="w-40 rounded-xl p-1 shadow-md border border-border bg-background z-[100]">
                      <DropdownMenuItem onClick={exportAsPDF} className="flex items-center gap-2 rounded-lg p-2 cursor-pointer text-xs font-medium">
                        <span>PDF format</span>
                      </DropdownMenuItem>
                      <DropdownMenuItem onClick={exportAsCSV} className="flex items-center gap-2 rounded-lg p-2 cursor-pointer text-xs font-medium">
                        <span>CSV format</span>
                      </DropdownMenuItem>
                      <DropdownMenuItem onClick={exportAsHTML} className="flex items-center gap-2 rounded-lg p-2 cursor-pointer text-xs font-medium">
                        <span>HTML format</span>
                      </DropdownMenuItem>
                      <DropdownMenuItem onClick={exportAsJSON} className="flex items-center gap-2 rounded-lg p-2 cursor-pointer text-xs font-medium">
                        <span>JSON format</span>
                      </DropdownMenuItem>
                      <DropdownMenuItem onClick={exportAsText} className="flex items-center gap-2 rounded-lg p-2 cursor-pointer text-xs font-medium">
                        <span>Text format</span>
                      </DropdownMenuItem>
                    </DropdownMenuSubContent>
                  </DropdownMenuPortal>
                </DropdownMenuSub>

                <DropdownMenuItem onClick={shareChatAsText} className="flex items-center gap-2 rounded-lg p-2 cursor-pointer text-xs font-semibold">
                  <Share2 className="h-3.5 w-3.5 text-muted-foreground" />
                  <span>Share Chat as Text</span>
                </DropdownMenuItem>
              </DropdownMenuContent>
            </DropdownMenu>

            <DropdownMenu>
              <DropdownMenuTrigger asChild>
                <button className="relative flex h-8 w-8 items-center justify-center rounded-full border border-border/50 bg-muted/30 transition-all hover:border-primary/20 hover:ring-2 hover:ring-primary/5 active:scale-95 shadow-sm">
                  {profile.avatarDataUrl ? (
                    <img src={profile.avatarDataUrl} className="h-full w-full rounded-full object-cover" alt="User" />
                  ) : (
                    <div className="flex h-full w-full items-center justify-center rounded-full bg-gradient-to-br from-primary/10 to-primary/30 text-[10px] font-semibold text-primary">
                      {profile.name.charAt(0).toUpperCase()}
                    </div>
                  )}
                </button>
              </DropdownMenuTrigger>
              <DropdownMenuContent align="end" className="w-56 rounded-xl p-1 shadow-md border border-border bg-background">
                <div className="flex flex-col min-w-0 px-2.5 py-2 border-b border-border/40">
                  <span className="text-sm font-semibold truncate text-foreground">{profile.name}</span>
                  <span className="text-xs text-muted-foreground truncate">{profile.email}</span>
                </div>
                <div className="p-1 space-y-0.5">
                  <Link to="/profile">
                    <DropdownMenuItem className="flex items-center gap-2.5 rounded-lg px-2.5 py-1.5 text-sm hover:bg-muted text-foreground transition-colors cursor-pointer">
                      <UserIcon className="h-4 w-4 text-muted-foreground" />
                      <span>Profile</span>
                    </DropdownMenuItem>
                  </Link>
                  <Link to="/$spaceId/dashboard" params={{ spaceId: spaceId || currentSpaceId || "default" } as any}>
                    <DropdownMenuItem className="flex items-center gap-2.5 rounded-lg px-2.5 py-1.5 text-sm hover:bg-muted text-foreground transition-colors cursor-pointer">
                      <Library className="h-4 w-4 text-muted-foreground" />
                      <span>My Library</span>
                    </DropdownMenuItem>
                  </Link>
                  <DropdownMenuItem onClick={() => setSettingsOpen(true)} className="flex items-center gap-2.5 rounded-lg px-2.5 py-1.5 text-sm hover:bg-muted text-foreground transition-colors cursor-pointer">
                    <SettingsIcon className="h-4 w-4 text-muted-foreground" />
                    <span>Settings</span>
                  </DropdownMenuItem>
                  <DropdownMenuSeparator className="my-1 opacity-50" />
                  <DropdownMenuItem 
                    onClick={() => supabase.auth.signOut()}
                    className="flex items-center gap-2.5 rounded-lg px-2.5 py-1.5 text-sm hover:bg-red-500/10 text-red-600 transition-colors cursor-pointer font-semibold"
                  >
                    <LogOut className="h-4 w-4" />
                    <span>Sign Out</span>
                  </DropdownMenuItem>
                </div>
              </DropdownMenuContent>
            </DropdownMenu>
          </div>
        </header>

        <div ref={scrollRef} className="flex-1 overflow-y-auto px-5 custom-scrollbar bg-background">
          <div className="mx-auto max-w-2xl py-8">
            {!active || active.messages.length === 0 ? (
              <div className="flex flex-col items-center justify-center space-y-10 text-center animate-fade-in mt-16 md:mt-24">
                <div className="space-y-2">
                  <h1 className="text-3xl font-semibold text-foreground tracking-tight">How can I help you today?</h1>
                </div>
                <div className="grid w-full max-w-xl grid-cols-1 gap-3 sm:grid-cols-2">
                  <SmallSuggestion label="Summarize" desc="Key takeaways" icon={FileText} onClick={() => setInput("Summarize this document for me.")} />
                  <SmallSuggestion label="Methodology" desc="Understand approach" icon={SearchIcon} onClick={() => setInput("Analyze the methodology used.")} />
                  <SmallSuggestion label="Study Notes" desc="Structured material" icon={Plus} onClick={() => setInput("Generate study notes.")} />
                  <SmallSuggestion label="Explain" desc="Clarify concepts" icon={Sparkles} onClick={() => setInput("Explain core concepts.")} />
                </div>
              </div>
            ) : (
              <div className="space-y-6 pb-40">
                {active.messages.map((m, i) => (
                  <CompactBubble 
                    key={m.id} 
                    id={`msg-${m.id}`}
                    messageId={m.id}
                    role={m.role} 
                    content={m.content} 
                    image={m.image}
                    feedback={m.feedback}
                    isHighlighted={highlightMsgId === m.id}
                    streaming={streaming && i === active.messages.length - 1 && m.role === "assistant"} 
                    onLike={handleLike}
                    onDislike={handleDislike}
                    onShare={handleShare}
                    onRetry={regenerate}
                  />
                ))}
              </div>
            )}
          </div>
        </div>

        {/* ChatGPT Style Slim Input Area */}
        <div className="absolute bottom-0 left-0 right-0 bg-gradient-to-t from-background via-background/95 to-transparent pb-6 pt-10 px-5 pointer-events-none">
          <div className="mx-auto max-w-3xl pointer-events-auto">
            <div className="group relative flex flex-col rounded-2xl border border-border/80 bg-background shadow-sm focus-within:ring-4 focus-within:ring-primary/5 focus-within:border-primary/40 transition-all duration-200 p-1.5">
              {attachedImage && (
                <div className="px-3 pt-2 pb-1.5 flex">
                  <div className="relative group/thumb border border-border/85 rounded-xl overflow-hidden bg-muted/40 h-20 w-20 flex items-center justify-center shadow-sm animate-in zoom-in-95 duration-150">
                    <img src={attachedImage} alt="Attached crop" className="max-h-full max-w-full object-contain" />
                    <button
                      onClick={() => setAttachedImage(null)}
                      className="absolute top-1 right-1 h-5 w-5 rounded-full bg-black/60 text-white flex items-center justify-center hover:bg-black/85 transition-colors shadow-md"
                    >
                      <X className="h-3 w-3" />
                    </button>
                  </div>
                </div>
              )}
              {active?.pdfName && (
                <div className="px-3 pt-1.5 flex pb-1">
                  <Hint label="View PDF in Sidebar">
                    <button 
                      onClick={() => active.pdfId && setActivePdfId(active.pdfId)}
                      className="flex items-center gap-1.5 rounded-lg border border-border/80 bg-muted/60 hover:bg-muted/80 px-2 py-0.5 text-xs font-semibold text-foreground transition-all duration-200"
                    >
                      <FileText className="h-3.5 w-3.5 text-primary shrink-0 animate-pulse" />
                      <span className="max-w-[150px] truncate">{active.pdfName}</span>
                    </button>
                  </Hint>
                </div>
              )}
              <div className="flex items-end gap-1 w-full">
                {/* Paperclip context selection on left */}
                <div className="flex items-end pb-1 pl-1">
                  <DropdownMenu>
                    <Hint label="Attach Context" side="top">
                      <DropdownMenuTrigger asChild>
                        <button className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg text-muted-foreground hover:bg-muted hover:text-foreground transition-colors">
                          <AttachmentIcon className="h-4.5 w-4.5" />
                        </button>
                      </DropdownMenuTrigger>
                    </Hint>
                  <DropdownMenuContent align="start" className="w-64 rounded-xl p-1 shadow-md border border-border bg-background z-50">
                    <DropdownMenuLabel className="px-2.5 pb-1.5 pt-1 text-[10px] font-bold uppercase tracking-wider text-muted-foreground/60">Attach PDF Context</DropdownMenuLabel>
                    {recents.length === 0 ? (
                      <div className="py-4 text-center">
                        <p className="text-xs text-muted-foreground/40 font-medium">No PDFs in library</p>
                      </div>
                    ) : (
                      <div className="max-h-[220px] overflow-y-auto custom-scrollbar">
                        {recents.map((r) => (
                          <DropdownMenuItem 
                            key={r.id} 
                            onClick={() => { newChat(r.id); setActivePdfId(r.id); }} 
                            className={cn(
                              "flex items-center gap-2 rounded-lg p-2 transition-colors cursor-pointer text-xs font-medium", 
                              active?.pdfId === r.id ? "bg-muted text-foreground" : "hover:bg-muted/65"
                            )}
                          >
                            <FileText className="h-4 w-4 shrink-0 text-muted-foreground" />
                            <span className="truncate flex-1">{r.name}</span>
                            {active?.pdfId === r.id && <Check className="h-3.5 w-3.5 text-primary shrink-0" />}
                          </DropdownMenuItem>
                        ))}
                      </div>
                    )}
                    <DropdownMenuSeparator className="my-1 opacity-50" />
                    <DropdownMenuItem onClick={() => newChat()} className="flex items-center gap-2 rounded-lg p-2 transition-colors cursor-pointer hover:bg-muted text-xs font-bold">
                      <Plus className="h-4 w-4 text-primary mr-1" />
                      <span>New Blank Chat</span>
                    </DropdownMenuItem>
                  </DropdownMenuContent>
                </DropdownMenu>
                </div>

                <div className="relative flex-1">
                  <textarea
                    ref={textareaRef}
                    value={input}
                    onChange={(e) => setInput(e.target.value)}
                    onKeyDown={(e) => {
                      if (e.key === "Enter" && !e.shiftKey) {
                        e.preventDefault();
                        if (!streaming && input.trim()) send();
                      }
                    }}
                    placeholder="Ask anything..."
                    rows={1}
                    className="min-h-[40px] max-h-[200px] w-full resize-none bg-transparent px-2 py-2.5 text-[14px] leading-relaxed outline-none placeholder:text-muted-foreground/40 font-normal"
                  />
                  {listening && interimText && (
                    <div className="absolute inset-0 pointer-events-none px-2 py-2.5 text-[14px] text-primary/40 leading-relaxed overflow-hidden font-normal">
                      <span className="invisible">{input}</span>
                      {input ? " " : ""}{interimText}
                    </div>
                  )}
                </div>

                <div className="flex items-end pb-1 pr-1 gap-1 shrink-0">
                  {listening && (
                    <div className="flex items-center gap-1 px-2 pb-2 animate-pulse">
                      <div className="h-1.5 w-1.5 rounded-full bg-red-500" />
                      <span className="text-[9px] font-bold text-red-500 uppercase tracking-wider">Rec</span>
                    </div>
                  )}
                  
                  <Hint label={listening ? "Stop listening" : "Voice message"} side="top">
                    <button 
                      onClick={startSpeech}
                      className={cn(
                        "relative flex h-8 w-8 items-center justify-center rounded-lg transition-all duration-300",
                        listening ? "bg-red-500 text-white" : "text-muted-foreground hover:bg-muted hover:text-foreground"
                      )}
                    >
                      {listening && (
                        <span className="absolute inset-0 rounded-lg bg-red-500 animate-ping opacity-25" />
                      )}
                      <Mic className="relative h-4 w-4 z-10" />
                    </button>
                  </Hint>

                  <Hint label={streaming ? "Stop generating" : "Send message"} side="top">
                    <button
                      onClick={streaming ? stopGeneration : send}
                      disabled={!streaming && !input.trim()}
                      className={cn(
                        "flex h-8 w-8 shrink-0 items-center justify-center rounded-lg transition-all duration-200",
                        streaming 
                          ? "bg-foreground text-background hover:scale-105" 
                          : (input.trim() ? "bg-primary text-primary-foreground hover:bg-primary/90 shadow-sm" : "bg-muted text-muted-foreground/40 cursor-not-allowed")
                      )}
                    >
                      {streaming ? <Square className="h-3 w-3 fill-current" /> : <Send className="h-4 w-4" />}
                    </button>
                  </Hint>
                </div>
              </div>
            </div>
          </div>
        </div>
      </main>
      
      {activePdfId && (
        <PdfChatSidebar 
          pdfId={activePdfId} 
          onClose={() => setActivePdfId(null)} 
          setInput={setInput}
          setAttachedImage={setAttachedImage}
          sendChat={send}
        />
      )}

      {shareModal && (
        <ShareModal
          content={shareModal.content}
          title={shareModal.title}
          pdfBlob={shareModal.pdfBlob}
          pdfFilename={shareModal.pdfFilename}
          pdfDownloaded={shareModal.pdfDownloaded}
          onClose={() => setShareModal(null)}
        />
      )}
    </div>
  );
}

function NavItem({ to, icon: Icon, label, collapsed, params }: { to: string; icon: any; label: string; collapsed?: boolean; params?: any }) {
  return (
    <Hint label={label} side="right" disabled={!collapsed}>
      <Link
        to={to as any}
        params={params}
        className={cn(
          "flex h-8 items-center rounded-lg transition-all hover:bg-muted hover:text-foreground min-w-0 overflow-hidden",
          collapsed ? "justify-center p-0" : "gap-2.5 px-3 text-[12px] font-bold text-muted-foreground"
        )}
      >
        <Icon className={cn("shrink-0", collapsed ? "h-4 w-4" : "h-3.5 w-3.5")} />
        {!collapsed && <span className="truncate">{label}</span>}
      </Link>
    </Hint>
  );
}

function SmallSuggestion({ label, desc, icon: Icon, onClick }: { label: string; desc: string; icon: any; onClick: () => void }) {
  return (
    <button 
      onClick={onClick}
      className="group flex flex-col items-start rounded-xl border border-border/50 bg-transparent p-3.5 text-left transition-all hover:bg-muted/40 active:scale-[0.99]"
    >
      <div className="min-w-0 overflow-hidden flex flex-col gap-0.5">
        <h3 className="text-[13px] font-medium text-foreground/90 truncate flex items-center gap-2">
          <Icon className="h-3.5 w-3.5 text-muted-foreground" />
          {label}
        </h3>
        <p className="text-[12px] text-muted-foreground/60 truncate">{desc}</p>
      </div>
    </button>
  );
}

function CompactBubble({ 
  id, 
  messageId,
  role, 
  content, 
  image, 
  feedback,
  isHighlighted, 
  streaming,
  onLike,
  onDislike,
  onShare,
  onRetry
}: { 
  id: string; 
  messageId: string;
  role: "user" | "assistant"; 
  content: string; 
  image?: string; 
  feedback?: "like" | "dislike";
  isHighlighted?: boolean; 
  streaming?: boolean;
  onLike?: (msgId: string) => void;
  onDislike?: (msgId: string) => void;
  onShare?: (content: string) => void;
  onRetry?: (msgId: string) => void;
}) {
  const isUser = role === "user";
  const [copied, setCopied] = useState(false);

  const copy = async () => {
    let ok = false;
    try {
      await navigator.clipboard.writeText(content);
      ok = true;
    } catch {
      // Fallback for HTTP / insecure contexts
      try {
        const ta = document.createElement("textarea");
        ta.value = content;
        ta.style.position = "fixed";
        ta.style.top = "0";
        ta.style.left = "0";
        ta.style.opacity = "0";
        document.body.appendChild(ta);
        ta.focus();
        ta.select();
        ok = document.execCommand("copy");
        document.body.removeChild(ta);
      } catch {
        ok = false;
      }
    }
    if (ok) {
      setCopied(true);
      toast.success("Copied!");
      setTimeout(() => setCopied(false), 2000);
    } else {
      toast.error("Copy failed — try selecting text manually.");
    }
  };

  return (
    <div id={id} className={cn(
      "flex w-full animate-in fade-in slide-in-from-bottom-3 duration-500 ease-out group/bubble transition-all",
      isUser ? "justify-end" : "justify-start"
    )}>
      <div className={cn(
        "flex max-w-[85%] gap-4",
        isUser ? "flex-row-reverse" : "flex-row"
      )}>
        <div className={cn("min-w-0 flex-1 space-y-1.5", isUser && "pt-0.5")}>
          <div className={cn(
            "inline-block rounded-2xl text-[14px] leading-[1.6] font-medium whitespace-pre-wrap transition-all duration-500 tracking-tight",
            isUser 
              ? "bg-muted/50 px-4 py-2.5 text-foreground" 
              : "text-foreground py-1",
            isHighlighted && "ring-2 ring-primary/30 bg-primary/5 px-3 rounded-xl"
          )}>
            {image && (
              <div className="mb-2 max-w-[240px] rounded-lg overflow-hidden border border-border/80 shadow-sm">
                <img src={image} alt="Attached crop" className="w-full h-auto object-contain" />
              </div>
            )}
            {content || (streaming ? <div className="flex gap-1.5 items-center py-2"><div className="h-1.5 w-1.5 rounded-full bg-primary/40 animate-bounce" /><div className="h-1.5 w-1.5 rounded-full bg-primary/40 animate-bounce [animation-delay:0.2s]" /><div className="h-1.5 w-1.5 rounded-full bg-primary/40 animate-bounce [animation-delay:0.4s]" /></div> : "")}
            {streaming && content && <span className="ml-1 inline-block h-3.5 w-1.5 animate-pulse rounded-sm bg-primary/40 align-middle" />}
          </div>
          
          {content && !streaming && (
            <div className={cn(
              "flex items-center gap-1 pt-1 opacity-0 transition-all duration-300 group-hover/bubble:opacity-100",
              isUser && "justify-end"
            )}>
              {!isUser && (
                <>
                  <button 
                    onClick={() => onLike?.(messageId)}
                    title="Good response" 
                    className={cn(
                      "flex h-7 w-7 items-center justify-center rounded-md transition-colors hover:bg-muted active:scale-95",
                      feedback === "like" ? "text-primary bg-primary/10" : "text-muted-foreground/40 hover:text-foreground"
                    )}
                  >
                    <ThumbsUp className="h-3.5 w-3.5" />
                  </button>
                  <button 
                    onClick={() => onDislike?.(messageId)}
                    title="Bad response" 
                    className={cn(
                      "flex h-7 w-7 items-center justify-center rounded-md transition-colors hover:bg-muted active:scale-95",
                      feedback === "dislike" ? "text-destructive bg-destructive/10" : "text-muted-foreground/40 hover:text-foreground"
                    )}
                  >
                    <ThumbsDown className="h-3.5 w-3.5" />
                  </button>
                </>
              )}
              <button 
                onClick={copy}
                title="Copy"
                className="flex h-7 w-7 items-center justify-center rounded-md text-muted-foreground/40 transition-colors hover:bg-muted hover:text-foreground active:scale-95"
              >
                {copied ? <Check className="h-3.5 w-3.5" /> : <Copy className="h-3.5 w-3.5" />}
              </button>
              {!isUser && (
                <>
                  <button 
                    onClick={() => onShare?.(content)}
                    title="Share" 
                    className="flex h-7 w-7 items-center justify-center rounded-md text-muted-foreground/40 transition-colors hover:bg-muted hover:text-foreground active:scale-95"
                  >
                    <Share2 className="h-3.5 w-3.5" />
                  </button>
                  <button 
                    onClick={() => onRetry?.(messageId)}
                    title="Regenerate" 
                    className="flex h-7 w-7 items-center justify-center rounded-md text-muted-foreground/40 transition-colors hover:bg-muted hover:text-foreground active:scale-95"
                  >
                    <RotateCcw className="h-3.5 w-3.5" />
                  </button>
                </>
              )}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

function ThemePresetItem({ active, onClick, label, color }: { active: boolean; onClick: () => void; label: string; color: string }) {
  return (
    <DropdownMenuItem onClick={onClick} className={cn("flex items-center gap-2 rounded-lg p-2", active && "bg-muted")}>
      <div className={cn("h-3 w-3 rounded-full border border-white/10 shadow-sm", color)} />
      <span className="text-xs font-semibold">{label}</span>
    </DropdownMenuItem>
  );
}

function ShareModal({
  content,
  title,
  pdfBlob,
  pdfFilename,
  pdfDownloaded,
  onClose,
}: {
  content: string;
  title: string;
  pdfBlob?: Blob;
  pdfFilename?: string;
  pdfDownloaded?: boolean;
  onClose: () => void;
}) {
  const [copied, setCopied] = useState(false);
  const [sharing, setSharing] = useState(false);



  // Define helper variables for sharing
const shortText = content.length > 600 ? content.slice(0, 597) + "…" : content;
const enc = encodeURIComponent(shortText);
const encTitle = encodeURIComponent(title);
const pageUrl = encodeURIComponent(typeof window !== "undefined" ? window.location.href : "");

// Try to share the actual PDF file via Web Share API (requires HTTPS)
  const sharePdfFile = async () => {
    if (!pdfBlob || !pdfFilename) return false;
    const pdfFile = new File([pdfBlob], pdfFilename, { type: "application/pdf" });
    if (navigator.share && navigator.canShare && navigator.canShare({ files: [pdfFile] })) {
      try {
        setSharing(true);
        await navigator.share({ files: [pdfFile], title, text: shortText });
        toast.success("PDF shared!");
        onClose();
        return true;
      } catch (e: any) {
        if (e.name === "AbortError") { onClose(); return true; }
      } finally {
        setSharing(false);
      }
    }
    return false;
  };

  const downloadPdfAgain = () => {
    if (!pdfBlob || !pdfFilename) return;
    const url = URL.createObjectURL(pdfBlob);
    const a = document.createElement("a");
    a.href = url;
    a.download = pdfFilename;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
  };

  const shareText = async () => {
    if (navigator.share) {
      try {
        await navigator.share({
          title,
          text: content,
        });
        toast.success("Text shared!");
        onClose();
      } catch (e: any) {
        if (e.name !== "AbortError") {
          toast.error("Sharing failed.");
        }
      }
    }
  };

  const platforms = [
    {
      name: "WhatsApp",
      bg: "#25D366",
      url: `https://wa.me/?text=${enc}`,
      icon: (
        <svg viewBox="0 0 24 24" fill="white" className="h-5 w-5">
          <path d="M17.472 14.382c-.297-.149-1.758-.867-2.03-.967-.273-.099-.471-.148-.67.15-.197.297-.767.966-.94 1.164-.173.199-.347.223-.644.075-.297-.15-1.255-.463-2.39-1.475-.883-.788-1.48-1.761-1.653-2.059-.173-.297-.018-.458.13-.606.134-.133.298-.347.446-.52.149-.174.198-.298.298-.497.099-.198.05-.371-.025-.52-.075-.149-.669-1.612-.916-2.207-.242-.579-.487-.5-.669-.51-.173-.008-.371-.01-.57-.01-.198 0-.52.074-.792.372-.272.297-1.04 1.016-1.04 2.479 0 1.462 1.065 2.875 1.213 3.074.149.198 2.096 3.2 5.077 4.487.709.306 1.262.489 1.694.625.712.227 1.36.195 1.871.118.571-.085 1.758-.719 2.006-1.413.248-.694.248-1.289.173-1.413-.074-.124-.272-.198-.57-.347m-5.421 7.403h-.004a9.87 9.87 0 01-5.031-1.378l-.361-.214-3.741.982.998-3.648-.235-.374a9.86 9.86 0 01-1.51-5.26c.001-5.45 4.436-9.884 9.888-9.884 2.64 0 5.122 1.03 6.988 2.898a9.825 9.825 0 012.893 6.994c-.003 5.45-4.437 9.884-9.885 9.884m8.413-18.297A11.815 11.815 0 0012.05 0C5.495 0 .16 5.335.157 11.892c0 2.096.547 4.142 1.588 5.945L.057 24l6.305-1.654a11.882 11.882 0 005.683 1.448h.005c6.554 0 11.89-5.335 11.893-11.893a11.821 11.821 0 00-3.48-8.413Z" />
        </svg>
      ),
    },
    {
      name: "Telegram",
      bg: "#229ED9",
      url: `https://t.me/share/url?url=${pageUrl}&text=${enc}`,
      icon: (
        <svg viewBox="0 0 24 24" fill="white" className="h-5 w-5">
          <path d="M11.944 0A12 12 0 0 0 0 12a12 12 0 0 0 12 12 12 12 0 0 0 12-12A12 12 0 0 0 12 0a12 12 0 0 0-.056 0zm4.962 7.224c.1-.002.321.023.465.14a.506.506 0 0 1 .171.325c.016.093.036.306.02.472-.18 1.898-.962 6.502-1.36 8.627-.168.9-.499 1.201-.82 1.23-.696.065-1.225-.46-1.9-.902-1.056-.693-1.653-1.124-2.678-1.8-1.185-.78-.417-1.21.258-1.91.177-.184 3.247-2.977 3.307-3.23.007-.032.014-.15-.056-.212s-.174-.041-.249-.024c-.106.024-1.793 1.14-5.061 3.345-.48.33-.913.49-1.302.48-.428-.008-1.252-.241-1.865-.44-.752-.245-1.349-.374-1.297-.789.027-.216.325-.437.893-.663 3.498-1.524 5.83-2.529 6.998-3.014 3.332-1.386 4.025-1.627 4.476-1.635z" />
        </svg>
      ),
    },
    {
      name: "X / Twitter",
      bg: "#000000",
      url: `https://twitter.com/intent/tweet?text=${enc}`,
      icon: (
        <svg viewBox="0 0 24 24" fill="white" className="h-5 w-5">
          <path d="M18.244 2.25h3.308l-7.227 8.26 8.502 11.24H16.17l-4.714-6.231-5.401 6.231H2.744l7.73-8.835L1.254 2.25H8.08l4.713 6.231zm-1.161 17.52h1.833L7.084 4.126H5.117z" />
        </svg>
      ),
    },
    {
      name: "LinkedIn",
      bg: "#0A66C2",
      url: `https://www.linkedin.com/shareArticle?mini=true&title=${encTitle}&summary=${enc}`,
      icon: (
        <svg viewBox="0 0 24 24" fill="white" className="h-5 w-5">
          <path d="M20.447 20.452h-3.554v-5.569c0-1.328-.027-3.037-1.852-3.037-1.853 0-2.136 1.445-2.136 2.939v5.667H9.351V9h3.414v1.561h.046c.477-.9 1.637-1.85 3.37-1.85 3.601 0 4.267 2.37 4.267 5.455v6.286zM5.337 7.433a2.062 2.062 0 0 1-2.063-2.065 2.064 2.064 0 1 1 2.063 2.065zm1.782 13.019H3.555V9h3.564v11.452zM22.225 0H1.771C.792 0 0 .774 0 1.729v20.542C0 23.227.792 24 1.771 24h20.451C23.2 24 24 23.227 24 22.271V1.729C24 .774 23.2 0 22.222 0h.003z" />
        </svg>
      ),
    },
    {
      name: "Facebook",
      bg: "#1877F2",
      url: `https://www.facebook.com/sharer/sharer.php?u=${pageUrl}&quote=${enc}`,
      icon: (
        <svg viewBox="0 0 24 24" fill="white" className="h-5 w-5">
          <path d="M24 12.073c0-6.627-5.373-12-12-12s-12 5.373-12 12c0 5.99 4.388 10.954 10.125 11.854v-8.385H7.078v-3.47h3.047V9.43c0-3.007 1.792-4.669 4.533-4.669 1.312 0 2.686.235 2.686.235v2.953H15.83c-1.491 0-1.956.925-1.956 1.874v2.25h3.328l-.532 3.47h-2.796v8.385C19.612 23.027 24 18.062 24 12.073z" />
        </svg>
      ),
    },
    {
      name: "Email",
      bg: "#6366f1",
      url: `mailto:?subject=${encTitle}&body=${enc}`,
      icon: <Mail className="h-5 w-5 text-white" />,
    },
  ];

  const copyToClipboard = async () => {
    let ok = false;
    try {
      await navigator.clipboard.writeText(content);
      ok = true;
    } catch {
      try {
        const ta = document.createElement("textarea");
        ta.value = content;
        ta.style.cssText = "position:fixed;top:0;left:0;opacity:0;pointer-events:none;";
        document.body.appendChild(ta);
        ta.focus();
        ta.select();
        ok = document.execCommand("copy");
        document.body.removeChild(ta);
      } catch { ok = false; }
    }
    if (ok) {
      setCopied(true);
      toast.success("Copied!");
      setTimeout(() => setCopied(false), 2500);
    } else {
      toast.error("Copy failed.");
    }
  };



  // Determine if native PDF file sharing is available
  const canNativeShare = typeof navigator !== "undefined" && !!navigator.share;

  return (
    <div className="fixed inset-0 z-[300] flex items-end sm:items-center justify-center p-4">
      {/* Backdrop */}
      <div className="absolute inset-0 bg-black/60 backdrop-blur-sm" onClick={onClose} />

      {/* Modal */}
      <div className="relative bg-background border border-border/70 rounded-2xl shadow-2xl w-full max-w-[360px] mx-auto overflow-hidden animate-in fade-in slide-in-from-bottom-5 duration-300">

        {/* Header */}
        <div className="flex items-center justify-between px-5 pt-5 pb-4 border-b border-border/50">
          <div className="min-w-0">
            <p className="text-[10px] font-bold uppercase tracking-widest text-muted-foreground/50 mb-0.5">Share</p>
            <h2 className="text-sm font-semibold text-foreground truncate max-w-[260px]">{title}</h2>
          </div>
          <button onClick={onClose} className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-muted/60 hover:bg-muted text-muted-foreground transition-colors ml-2">
            <X className="h-3.5 w-3.5" />
          </button>
        </div>

        {/* PDF Downloaded Banner */}
        {pdfDownloaded && (
          <div className="mx-5 mt-4 flex items-center gap-2.5 rounded-xl bg-emerald-500/10 border border-emerald-500/20 px-3.5 py-2.5">
            <div className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-emerald-500/20">
              <Check className="h-3.5 w-3.5 text-emerald-500" />
            </div>
            <div className="min-w-0 flex-1">
              <p className="text-[11px] font-semibold text-emerald-600 dark:text-emerald-400">PDF Downloaded!</p>
              <p className="text-[10px] text-muted-foreground/60 truncate">{pdfFilename}</p>
            </div>
          </div>
        )}

        

        {/* Social Platforms Grid */}
        <div className="px-5 pt-4 pb-2">
          <p className="text-[10px] font-semibold uppercase tracking-wider text-muted-foreground/50 mb-3">Share via</p>
          <div className="grid grid-cols-3 gap-x-3 gap-y-4">
            {platforms.map((p) => (
              <a
                key={p.name}
                href={p.url}
                target="_blank"
                rel="noopener noreferrer"
                onClick={onClose}
                className="flex flex-col items-center gap-1.5 group"
              >
                <div
                  style={{ backgroundColor: p.bg }}
                  className="h-12 w-12 rounded-2xl flex items-center justify-center shadow-md group-hover:scale-110 group-hover:shadow-lg transition-all duration-200 active:scale-95"
                >
                  {p.icon}
                </div>
                <span className="text-[10px] font-medium text-muted-foreground text-center leading-tight">{p.name}</span>
              </a>
            ))}
          </div>
        </div>

        {/* Divider */}
        <div className="mx-5 my-4 h-px bg-border/50" />

        {/* Action Buttons */}
        <div className="px-5 pb-5 space-y-2">
          {pdfBlob && pdfFilename && (
            <button
              onClick={downloadPdfAgain}
              className="flex w-full items-center gap-3 rounded-xl border border-border/70 bg-muted/20 hover:bg-muted/50 px-4 py-2.5 text-sm font-medium transition-all duration-150 active:scale-[0.99] group"
            >
              <div className="flex h-7 w-7 items-center justify-center rounded-lg bg-primary/10 group-hover:bg-primary/20 transition-colors shrink-0">
                <Download className="h-3.5 w-3.5 text-primary" />
              </div>
              <span className="flex-1 text-left text-foreground text-[13px]">Download PDF Again</span>
            </button>
          )}
          {canNativeShare && (
            <button
              onClick={shareText}
              className="flex w-full items-center gap-3 rounded-xl border border-border/70 bg-muted/20 hover:bg-muted/50 px-4 py-2.5 text-sm font-medium transition-all duration-150 active:scale-[0.99] group"
            >
              <div className="flex h-7 w-7 items-center justify-center rounded-lg bg-primary/10 group-hover:bg-primary/20 transition-colors shrink-0">
                <Share2 className="h-3.5 w-3.5 text-primary" />
              </div>
              <span className="flex-1 text-left text-foreground text-[13px]">Share Text</span>
            </button>
          )}
          <button
            onClick={copyToClipboard}
            className="flex w-full items-center gap-3 rounded-xl border border-border/70 bg-muted/20 hover:bg-muted/50 px-4 py-2.5 text-sm font-medium transition-all duration-150 active:scale-[0.99] group"
          >
            <div className={cn(
              "flex h-7 w-7 items-center justify-center rounded-lg transition-colors shrink-0",
              copied ? "bg-green-500/10" : "bg-muted/60 group-hover:bg-muted"
            )}>
              {copied ? <Check className="h-3.5 w-3.5 text-green-500" /> : <Copy className="h-3.5 w-3.5 text-muted-foreground" />}
            </div>
            <span className="flex-1 text-left text-foreground text-[13px]">{copied ? "Copied!" : "Copy to Clipboard"}</span>
          </button>
        </div>
      </div>
    </div>
  );
}


