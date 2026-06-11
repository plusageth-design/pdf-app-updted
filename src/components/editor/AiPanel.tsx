import * as React from "react";
import { useEffect, useRef, useState, useCallback } from "react";
import {
  Sparkles, Loader2, X, MessageSquare, Send, FileText, Plus,
  Settings, History, Bot, Zap, Check, ChevronDown, ArrowUpRight,
  Trash2, RotateCcw, Copy, ExternalLink, User, ChevronRight,
  Globe, BookOpen, StopCircle
} from "lucide-react";
import { useNavigate } from "@tanstack/react-router";
import {
  useSidebarChat, createConversation, appendMessage,
  patchLastAssistant, makeId, type ChatMsg,
  useConversations, deleteConversation
} from "@/lib/ai-chat-store";
import { useAiKeys, resolveProvider, setAiKeys } from "@/lib/ai-keys-store";
import { streamChat } from "@/lib/ai-service";
import { fetchLibrary } from "@/lib/pdf-store";
import { useSpaceStore } from "@/lib/spaces-store";
import { cn } from "@/lib/utils";

type Scope = "page" | "doc";
type Overlay = "settings" | "history" | null;

const QUICK_PROMPTS = [
  { icon: BookOpen, label: "Summarize", prompt: "Summarize the key points on this page concisely." },
  { icon: Sparkles, label: "Explain", prompt: "Explain the main concepts in simple terms." },
  { icon: FileText, label: "Key Points", prompt: "List the main key points as bullet points." },
  { icon: Globe, label: "Translate", prompt: "Translate the content of this page to English." },
];

export function AiPanel({
  onClose, pdfId, page, getPageText, getDocText, variant = "floating",
  initialPrompt, initialScope = "page"
}: {
  onClose: () => void;
  pdfId?: string;
  page: number;
  getPageText: () => Promise<string>;
  getDocText: () => Promise<string>;
  variant?: "floating" | "sidebar";
  initialPrompt?: string;
  initialScope?: Scope;
}) {
  const keys = useAiKeys();
  const provider = resolveProvider(keys);
  const conversations = useConversations();
  const { currentSpaceId } = useSpaceStore();
  const navigate = useNavigate();

  const active = useSidebarChat(pdfId);
  const messages = active?.messages || [];

  const [input, setInput] = useState("");
  const [scope, setScope] = useState<Scope>("page");
  const [streaming, setStreaming] = useState(false);
  const [overlay, setOverlay] = useState<Overlay>(null);
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [inputFocused, setInputFocused] = useState(false);

  const scrollRef = useRef<HTMLDivElement>(null);
  const textareaRef = useRef<HTMLTextAreaElement>(null);
  const abortRef = useRef<AbortController | null>(null);
  const hasTriggeredRef = useRef(false);

  const hasChatStarted = messages.length > 0;
  const isSidebar = variant === "sidebar";
  const providerLabel = provider === "openai" ? "GPT-4o" : provider === "gemini" ? "Gemini 1.5" : "Inkwell AI";
  const isConfigured = !!(provider === "openai" ? keys.openaiKey : provider === "gemini" ? keys.geminiKey : true);

  // Auto-scroll on new messages
  useEffect(() => {
    if (scrollRef.current) {
      scrollRef.current.scrollTop = scrollRef.current.scrollHeight;
    }
  }, [messages.length, streaming, overlay]);

  // Auto-resize textarea
  useEffect(() => {
    const ta = textareaRef.current;
    if (!ta) return;
    ta.style.height = "auto";
    ta.style.height = Math.min(ta.scrollHeight, 200) + "px";
  }, [input]);

  // Handle initial prompt trigger
  useEffect(() => {
    if (initialPrompt && !hasTriggeredRef.current) {
      hasTriggeredRef.current = true;
      if (initialScope) setScope(initialScope);
      runPrompt(initialPrompt);
    }
  }, [initialPrompt]);

  const runPrompt = useCallback(async (userText: string) => {
    if (streaming || !userText.trim()) return;

    let convId = active?.id;
    if (!convId) {
      const lib = await fetchLibrary();
      const doc = lib.find(d => d.id === pdfId);
      const c = createConversation({
        title: doc ? doc.name : "Chat",
        pdfId,
        pdfName: doc?.name
      });
      convId = c.id;
    }

    const userMsg: ChatMsg = { role: "user", content: userText, id: makeId(), createdAt: Date.now() };
    const assistantMsg: ChatMsg = { role: "assistant", content: "", id: makeId(), createdAt: Date.now() };

    appendMessage(convId, userMsg);
    appendMessage(convId, assistantMsg);

    setStreaming(true);
    abortRef.current?.abort();
    const ctrl = new AbortController();
    abortRef.current = ctrl;

    try {
      const ctx = scope === "doc" ? await getDocText() : await getPageText();
      let acc = "";
      await streamChat({
        messages: (active?.messages || []).concat(userMsg).map(({ role, content }) => ({ role, content })),
        pdfContext: ctx,
        signal: ctrl.signal,
        onDelta: (chunk) => {
          acc += chunk;
          patchLastAssistant(convId!, acc);
        },
      });
    } catch (e: any) {
      if (e?.name !== "AbortError") {
        patchLastAssistant(convId!, `Error: ${e?.message || "Failed to get response. Check your API key."}`);
      }
    } finally {
      setStreaming(false);
    }
  }, [streaming, active, pdfId, scope, getDocText, getPageText]);

  const send = () => {
    const t = input.trim();
    if (!t || streaming) return;
    setInput("");
    runPrompt(t);
  };

  const regeneratePrompt = useCallback(async () => {
    if (streaming || !active?.id || messages.length < 2) return;
    const convId = active.id;
    
    // Clear the last assistant message text so it shows loading/streaming cleanly
    patchLastAssistant(convId, "");

    setStreaming(true);
    abortRef.current?.abort();
    const ctrl = new AbortController();
    abortRef.current = ctrl;

    try {
      const ctx = scope === "doc" ? await getDocText() : await getPageText();
      let acc = "";
      
      // Pass all messages except the very last one (which is the assistant message we are regenerating)
      const payloadMessages = messages.slice(0, -1).map(({ role, content }) => ({ role, content }));

      await streamChat({
        messages: payloadMessages,
        pdfContext: ctx,
        signal: ctrl.signal,
        onDelta: (chunk) => {
          acc += chunk;
          patchLastAssistant(convId, acc);
        },
      });
    } catch (e: any) {
      if (e?.name !== "AbortError") {
        patchLastAssistant(convId, `Error: ${e?.message || "Failed to get response. Check your API key."}`);
      }
    } finally {
      setStreaming(false);
    }
  }, [streaming, active, messages, scope, getDocText, getPageText]);

  const stopStreaming = () => {
    abortRef.current?.abort();
    setStreaming(false);
  };

  const startNewChat = async () => {
    abortRef.current?.abort();
    setStreaming(false);
    const lib = await fetchLibrary();
    const doc = lib.find(d => d.id === pdfId);
    createConversation({
      title: doc ? doc.name : "New Chat",
      pdfId,
      pdfName: doc?.name
    });
    setOverlay(null);
  };

  const copyMessage = async (id: string, content: string) => {
    try {
      if (navigator.clipboard && window.isSecureContext) {
        await navigator.clipboard.writeText(content);
      } else {
        const textArea = document.createElement("textarea");
        textArea.value = content;
        textArea.style.position = "absolute";
        textArea.style.left = "-999999px";
        document.body.prepend(textArea);
        textArea.select();
        try {
          document.execCommand('copy');
        } finally {
          textArea.remove();
        }
      }
      setCopiedId(id);
      setTimeout(() => setCopiedId(null), 2000);
    } catch (err) {
      console.error("Failed to copy!", err);
    }
  };

  const clearChat = () => {
    if (active?.id) deleteConversation(active.id);
    setOverlay(null);
  };

  return (
    <div className={cn(
      "flex flex-col bg-card text-card-foreground",
      isSidebar
        ? "h-full w-full rounded-none border-l border-border/60"
        : "fixed inset-x-3 bottom-3 top-auto z-50 h-[min(780px,calc(100vh-5rem))] rounded-3xl border border-border/60 shadow-2xl animate-in fade-in zoom-in-95 duration-200 sm:inset-x-auto sm:bottom-auto sm:right-4 sm:top-20 sm:w-[420px]"
    )}>

      {/* ── Header ── */}
      <div className="flex items-center justify-between px-3 py-2 shrink-0 relative z-40 bg-card border-b border-border/50 gap-2">
        <div className="flex items-center gap-2 min-w-0">
          <div className="relative flex shrink-0 h-6 w-6 items-center justify-center">
            <Bot className="h-5 w-5 text-foreground" />
            <span className={cn(
              "absolute -top-0.5 -right-0.5 h-2 w-2 rounded-full border border-card",
              isConfigured ? "bg-emerald-500" : "bg-amber-400"
            )} />
          </div>
          <div className="flex flex-col min-w-0 cursor-pointer hover:opacity-80 transition-opacity" onClick={() => setOverlay(overlay === "settings" ? null : "settings")}>
            <div className="flex items-center gap-1.5 min-w-0">
              <span className="text-[13px] font-semibold text-foreground tracking-tight truncate">AI Assistant</span>
              <ChevronDown className="shrink-0 h-3 w-3 text-muted-foreground" />
            </div>
            <div className="text-[11px] text-muted-foreground leading-none font-medium mt-0.5 truncate">{providerLabel}</div>
          </div>
        </div>

        <div className="flex items-center shrink-0">
          <button
            onClick={startNewChat}
            className="flex h-7 w-7 items-center justify-center rounded-lg text-muted-foreground hover:bg-muted hover:text-foreground transition-colors"
            title="New Chat"
          >
            <Plus className="h-4 w-4" />
          </button>
          <button
            onClick={() => navigate({
              to: "/$spaceId/ai-chat",
              params: { spaceId: currentSpaceId || "default" } as any,
              search: { id: active?.id, pdfId } as any
            })}
            className="flex h-7 w-7 sm:flex items-center justify-center rounded-lg text-muted-foreground hover:bg-muted hover:text-foreground transition-colors hidden"
            title="Open full chat"
          >
            <ArrowUpRight className="h-4 w-4" />
          </button>
          <button
            onClick={() => setOverlay(overlay === "history" ? null : "history")}
            className={cn(
              "flex h-7 w-7 items-center justify-center rounded-lg transition-colors",
              overlay === "history" ? "bg-muted text-foreground" : "text-muted-foreground hover:bg-muted hover:text-foreground"
            )}
            title="History"
          >
            <History className="h-4 w-4" />
          </button>
          <div className="w-px h-4 bg-border/60 mx-0.5" />
          <button
            onClick={onClose}
            className="flex h-7 w-7 items-center justify-center rounded-lg text-muted-foreground hover:bg-muted hover:text-foreground transition-colors"
          >
            <X className="h-4 w-4" />
          </button>
        </div>
      </div>

      {/* ── Body ── */}
      <div className="relative flex-1 flex flex-col min-h-0 overflow-hidden">

        {/* Settings Dropdown Overlay */}
        {overlay === "settings" && (
          <div className="absolute inset-x-0 top-0 z-30 flex flex-col bg-card border-b border-border shadow-sm animate-in slide-in-from-top-2 duration-150">
            <div className="flex items-center justify-between px-4 py-2 border-b border-border/50">
              <span className="text-xs font-semibold text-muted-foreground">AI Configuration</span>
              <button onClick={() => setOverlay(null)} className="h-6 w-6 flex items-center justify-center rounded-md hover:bg-muted text-muted-foreground transition-colors">
                <X className="h-4 w-4" />
              </button>
            </div>
            <div className="p-2 space-y-1 flex-1 max-h-[60vh] overflow-y-auto custom-scrollbar">
              <ModelRow
                active={provider === "openai"}
                onClick={() => { setAiKeys({ preferred: "openai" }); setOverlay(null); }}
                icon={Bot}
                label="GPT-4o"
                badge="OpenAI"
                desc="Best reasoning & complex analysis"
              />
              <ModelRow
                active={provider === "gemini"}
                onClick={() => { setAiKeys({ preferred: "gemini" }); setOverlay(null); }}
                icon={Zap}
                label="Gemini 1.5 Pro"
                badge="Google"
                desc="Long documents & multimodal"
              />
              <ModelRow
                active={provider === "lovable"}
                onClick={() => { setAiKeys({ preferred: "auto" }); setOverlay(null); }}
                icon={Sparkles}
                label="Inkwell AI"
                badge="Built-in"
                desc="Default — no key required"
              />
            </div>
            <div className="p-2 bg-muted/20 border-t border-border/50 grid grid-cols-2 gap-2">
              <button
                onClick={() => navigate({ to: "/settings" })}
                className="flex items-center justify-center gap-1.5 rounded-md border border-border/60 bg-card px-3 py-1.5 text-xs font-medium text-foreground hover:bg-muted transition-colors"
              >
                <Settings className="h-3.5 w-3.5" />
                <span>API Keys</span>
              </button>
              {hasChatStarted && (
                <button
                  onClick={clearChat}
                  className="flex items-center justify-center gap-1.5 rounded-md border border-destructive/20 bg-destructive/5 px-3 py-1.5 text-xs font-medium text-destructive hover:bg-destructive/10 transition-colors"
                >
                  <Trash2 className="h-3.5 w-3.5" />
                  <span>Clear Chat</span>
                </button>
              )}
            </div>
          </div>
        )}

        {/* History Panel */}
        {overlay === "history" && (
          <div className="absolute inset-0 z-30 flex flex-col bg-card/95 backdrop-blur-md animate-in slide-in-from-top-2 duration-200">
            <div className="flex items-center justify-between px-4 py-3 border-b border-border/50 bg-card">
              <span className="text-[11px] font-bold uppercase tracking-widest text-muted-foreground">Conversations</span>
              <div className="flex items-center gap-1.5">
                <button onClick={startNewChat} className="flex items-center gap-1.5 h-6 px-2 rounded-md bg-primary/10 text-primary hover:bg-primary/20 transition-colors text-[10px] font-bold">
                  <Plus className="h-3 w-3" /> New
                </button>
                <button onClick={() => setOverlay(null)} className="h-6 w-6 flex items-center justify-center rounded-md hover:bg-muted text-muted-foreground transition-colors">
                  <X className="h-3.5 w-3.5" />
                </button>
              </div>
            </div>
            <div className="flex-1 overflow-y-auto p-3 space-y-2">
              {conversations.length > 0 ? conversations.map((c) => (
                <div
                  key={c.id}
                  className={cn(
                    "group flex items-center gap-3 rounded-xl border px-3 py-3 cursor-pointer transition-all duration-200",
                    active?.id === c.id
                      ? "border-primary/30 bg-primary/5 ring-1 ring-primary/10 shadow-sm"
                      : "border-border/50 bg-muted/30 hover:bg-muted hover:border-border/80"
                  )}
                  onClick={() => {
                    navigate({
                      to: "/$spaceId/ai-chat",
                      params: { spaceId: currentSpaceId || "default" } as any,
                      search: { id: c.id, pdfId: c.pdfId } as any
                    });
                    setOverlay(null);
                  }}
                >
                  <MessageSquare className={cn("h-4 w-4 shrink-0", active?.id === c.id ? "text-primary" : "text-muted-foreground")} />
                  <div className="flex-1 min-w-0">
                    <div className="text-[12px] font-semibold truncate text-foreground">{c.title}</div>
                    {c.pdfName && (
                      <div className="text-[10px] text-muted-foreground truncate mt-1 flex items-center gap-1.5 font-medium">
                        <FileText className="h-3 w-3 shrink-0" />
                        {c.pdfName}
                      </div>
                    )}
                  </div>
                  <button
                    onClick={(e) => { e.stopPropagation(); deleteConversation(c.id); }}
                    className="h-7 w-7 flex items-center justify-center rounded-md text-muted-foreground opacity-0 group-hover:opacity-100 hover:bg-destructive/10 hover:text-destructive transition-all"
                    title="Delete Chat"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                </div>
              )) : (
                <div className="flex flex-col items-center justify-center h-48 text-center">
                  <MessageSquare className="h-10 w-10 text-muted-foreground/30 mb-4" />
                  <p className="text-[12px] text-muted-foreground font-semibold">No conversations yet</p>
                </div>
              )}
            </div>
          </div>
        )}

        {/* Messages area */}
        <div ref={scrollRef} className="flex-1 overflow-y-auto custom-scrollbar scroll-smooth">
          {!hasChatStarted ? (
            /* ── Empty state ── */
            <div className="flex flex-col h-full px-5 pt-8 pb-4">
              <div className="flex flex-col items-center text-center mb-8">
                <div className="h-10 w-10 flex items-center justify-center mb-3">
                  <Bot className="h-8 w-8 text-foreground/80" />
                </div>
                <h2 className="text-base font-semibold text-foreground">How can I help?</h2>
                <p className="mt-1 text-xs text-muted-foreground max-w-[240px] leading-relaxed">
                  Ask anything about this document — summaries, explanations, translations, and more.
                </p>
              </div>

              {/* Quick prompts */}
              <div className="grid grid-cols-2 gap-3 mt-auto mb-4">
                {QUICK_PROMPTS.map(({ icon: Icon, label, prompt }) => (
                  <button
                    key={label}
                    onClick={() => runPrompt(prompt)}
                    className="flex flex-col items-start gap-2 rounded-2xl border border-border/60 bg-card p-3.5 text-left hover:bg-muted/50 hover:border-border hover:shadow-sm transition-all duration-200"
                  >
                    <Icon className="h-4 w-4 text-primary" />
                    <span className="text-[12px] font-bold text-foreground">{label}</span>
                  </button>
                ))}
              </div>
            </div>
          ) : (
            /* ── Chat messages ── */
            <div className="px-4 py-6 space-y-6">
              {messages.map((m, i) => (
                <MessageBubble
                  key={m.id}
                  msg={m}
                  isStreaming={streaming && i === messages.length - 1}
                  isLast={i === messages.length - 1}
                  copiedId={copiedId}
                  onCopy={copyMessage}
                  onRegenerate={regeneratePrompt}
                />
              ))}
            </div>
          )}
        </div>
      </div>

      {/* ── Composer (ChatGPT Style) ── */}
      <div className="shrink-0 px-4 pb-4 pt-1 bg-card">
        <div className={cn(
          "relative rounded-[24px] border transition-all duration-200 overflow-hidden flex flex-col bg-muted/20",
          inputFocused ? "border-primary/40 shadow-[0_4px_20px_rgba(0,0,0,0.06)] bg-card" : "border-border/60 hover:border-border"
        )}>
          <textarea
            ref={textareaRef}
            value={input}
            onChange={e => setInput(e.target.value)}
            onKeyDown={e => {
              if (e.key === "Enter" && !e.shiftKey) { e.preventDefault(); send(); }
            }}
            onFocus={() => setInputFocused(true)}
            onBlur={() => setInputFocused(false)}
            rows={1}
            placeholder="Message AI Assistant..."
            disabled={streaming}
            className="w-full resize-none bg-transparent px-4 pt-3.5 pb-2 text-[14px] leading-relaxed text-foreground placeholder:text-muted-foreground/60 outline-none disabled:opacity-60 min-h-[44px] max-h-[200px] custom-scrollbar"
            style={{ overflow: "auto" }}
          />

          {/* Bottom bar inside input */}
          <div className="flex items-center justify-between px-2 pb-2 pt-1 gap-2">
            <div className="flex flex-wrap items-center gap-1.5 pl-1.5 min-w-0">
              <ScopePill
                active={scope === "page"}
                onClick={() => setScope("page")}
                label={`Page ${page}`}
              />
              <ScopePill
                active={scope === "doc"}
                onClick={() => setScope("doc")}
                label="Full Document"
              />
            </div>
            
            <div className="flex items-center shrink-0 pr-0.5">
              {streaming ? (
                <button
                  onClick={stopStreaming}
                  className="flex h-8 w-8 items-center justify-center rounded-full bg-foreground text-background hover:scale-105 active:scale-95 transition-all duration-200"
                  title="Stop generating"
                >
                  <StopCircle className="h-4 w-4" />
                </button>
              ) : (
                <button
                  onClick={send}
                  disabled={!input.trim()}
                  className={cn(
                    "flex h-8 w-8 items-center justify-center rounded-full transition-all duration-200 active:scale-95",
                    input.trim()
                      ? "bg-foreground text-background hover:scale-105 shadow-md"
                      : "bg-muted text-muted-foreground/40 cursor-not-allowed"
                  )}
                  title="Send message"
                >
                  <Send className="h-3.5 w-3.5" />
                </button>
              )}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

/* ── Sub-components ── */

function MessageBubble({ msg, isStreaming, isLast, copiedId, onCopy, onRegenerate }: {
  msg: ChatMsg;
  isStreaming: boolean;
  isLast: boolean;
  copiedId: string | null;
  onCopy: (id: string, content: string) => void;
  onRegenerate?: () => void;
}) {
  const isUser = msg.role === "user";
  const isError = msg.content.startsWith("Error:");

  return (
    <div className={cn("flex gap-3 group w-full", isUser && "justify-end")}>
      {/* AI Avatar */}
      {!isUser && (
        <div className="shrink-0 h-6 w-6 rounded-md flex items-center justify-center mt-0.5 text-foreground">
          <Bot className="h-5 w-5" />
        </div>
      )}

      <div className={cn("flex flex-col gap-1 min-w-0", isUser ? "max-w-[85%] items-end" : "max-w-[90%]")}>
        {/* Text bubble or plain text */}
        <div className={cn(
          "text-[14px] leading-relaxed max-w-full",
          isUser
            ? "bg-muted text-foreground rounded-[20px] px-4 py-2"
            : isError
              ? "text-destructive py-1"
              : "text-foreground py-1"
        )}>
          <div className="whitespace-pre-wrap break-words [word-break:break-word]">{msg.content}</div>
          {isStreaming && (
            <span className="inline-flex ml-1 gap-0.5 items-center">
              {[0, 1, 2].map(i => (
                <span
                  key={i}
                  className="h-1.5 w-1.5 rounded-full bg-primary/60"
                  style={{ animation: `typingDot 1.2s ease-in-out ${i * 0.2}s infinite` }}
                />
              ))}
            </span>
          )}
        </div>

        {/* Action row for assistant */}
        {!isUser && !isStreaming && msg.content && (
          <div className="flex items-center gap-1 mt-1 opacity-0 group-hover:opacity-100 transition-opacity">
            <button
              onClick={() => onCopy(msg.id, msg.content)}
              className="flex items-center justify-center h-6 w-6 rounded-md text-muted-foreground hover:bg-muted hover:text-foreground transition-colors"
              title="Copy response"
            >
              {copiedId === msg.id
                ? <Check className="h-3 w-3 text-emerald-500" />
                : <Copy className="h-3 w-3" />
              }
            </button>
            {isLast && onRegenerate && (
              <button
                onClick={onRegenerate}
                className="flex items-center justify-center h-6 w-6 rounded-md text-muted-foreground hover:bg-muted hover:text-foreground transition-colors"
                title="Regenerate"
              >
                <RotateCcw className="h-3 w-3" />
              </button>
            )}
          </div>
        )}
      </div>
    </div>
  );
}

function ModelRow({ active, onClick, icon: Icon, label, badge, desc }: {
  active: boolean; onClick: () => void; icon: any; label: string; badge: string; desc: string;
}) {
  return (
    <button
      onClick={onClick}
      className={cn(
        "flex w-full items-center gap-3 rounded-md px-2 py-2 text-left transition-colors",
        active
          ? "bg-accent/50"
          : "hover:bg-muted/50"
      )}
    >
      <div className={cn(
        "flex items-center justify-center shrink-0 text-muted-foreground",
        active && "text-foreground"
      )}>
        <Icon className="h-4 w-4" />
      </div>
      <div className="flex-1 min-w-0">
        <div className="flex items-center gap-1.5">
          <span className="text-xs font-semibold text-foreground">{label}</span>
          <span className="text-[9px] font-medium text-muted-foreground border border-border/60 px-1 rounded-sm">{badge}</span>
        </div>
        <div className="text-[10px] text-muted-foreground mt-0.5">{desc}</div>
      </div>
      {active && <Check className="h-3.5 w-3.5 text-foreground shrink-0" />}
    </button>
  );
}

function ScopePill({ active, onClick, label }: { active: boolean; onClick: () => void; label: string }) {
  return (
    <button
      onClick={onClick}
      className={cn(
        "px-2.5 py-1 rounded-lg text-[10px] font-bold transition-all duration-200 border",
        active
          ? "bg-primary/10 border-primary/20 text-primary shadow-sm"
          : "bg-transparent border-transparent text-muted-foreground hover:bg-muted/60"
      )}
    >
      {label}
    </button>
  );
}
