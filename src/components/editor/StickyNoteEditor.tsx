import { useEffect, useRef, useState } from "react";
import { X, Trash2, Send, Mic, Smile, Reply, Plus } from "lucide-react";
import type { NoteAnno, NoteReply } from "@/lib/annotation-store";
import { makeId } from "@/lib/annotation-store";
import { cn } from "@/lib/utils";
import { formatDistanceToNow } from "date-fns";
import { toast } from "sonner";

export function StickyNoteEditor({
  note, onChange, onClose, onDelete, onUpdateFull,
}: {
  note: NoteAnno;
  onChange: (text: string) => void;
  onClose: () => void;
  onDelete: () => void;
  onUpdateFull?: (patch: Partial<NoteAnno>) => void;
}) {
  const [val, setVal] = useState(note.text || "");
  const [replyVal, setReplyVal] = useState("");
  const [isRecording, setIsRecording] = useState(false);
  const scrollRef = useRef<HTMLDivElement>(null);
  const textareaRef = useRef<HTMLTextAreaElement>(null);

  useEffect(() => {
    if (scrollRef.current) {
      scrollRef.current.scrollTop = scrollRef.current.scrollHeight;
    }
  }, [note.replies]);

  const addReply = () => {
    if (!replyVal.trim()) return;
    const newReply: NoteReply = {
      id: makeId(),
      userId: "user_me", // Placeholder
      userName: "You",
      content: replyVal.trim(),
      createdAt: Date.now(),
    };
    onUpdateFull?.({
      replies: [...(note.replies || []), newReply]
    });
    setReplyVal("");
  };

  const toggleReaction = (emoji: string) => {
    const reactions = { ...(note.reactions || {}) };
    const users = reactions[emoji] || [];
    if (users.includes("user_me")) {
      reactions[emoji] = users.filter(u => u !== "user_me");
    } else {
      reactions[emoji] = [...users, "user_me"];
    }
    onUpdateFull?.({ reactions });
  };

  const startVoice = () => {
    setIsRecording(true);
    toast.info("Recording voice note...");
    setTimeout(() => {
      setIsRecording(false);
      toast.success("Voice note attached (simulated)");
      onUpdateFull?.({ voiceUrl: "https://example.com/voice.mp3" });
    }, 2000);
  };

  return (
    <div
      className="fixed z-50 w-80 rounded-2xl shadow-2xl animate-scale-in border border-white/20 backdrop-blur-xl overflow-hidden flex flex-col max-h-[450px]"
      style={{ 
        left: Math.min(window.innerWidth - 340, note.x + 100), 
        top: Math.min(window.innerHeight - 480, note.y + 50), 
        background: `linear-gradient(135deg, ${note.color}EE, ${note.color}DD)` 
      }}
    >
      {/* Header */}
      <div className="flex items-center justify-between px-3 py-2 text-[10px] font-bold uppercase tracking-wider text-black/60 border-b border-black/5">
        <div className="flex items-center gap-1.5">
          <StickyNoteIcon className="h-3 w-3" />
          <span>Comment thread · Page {note.page}</span>
        </div>
        <div className="flex gap-1.5">
          <button onClick={onDelete} className="rounded-full p-1 hover:bg-black/10 transition-colors" title="Delete thread">
            <Trash2 className="h-3 w-3" />
          </button>
          <button onClick={() => { onChange(val); onClose(); }} className="rounded-full p-1 hover:bg-black/10 transition-colors">
            <X className="h-3 w-3" />
          </button>
        </div>
      </div>

      {/* Main content + scrollable replies */}
      <div ref={scrollRef} className="flex-1 overflow-y-auto p-3 space-y-4 custom-scrollbar">
        {/* Original Note */}
        <div className="space-y-1.5">
          <textarea
            ref={textareaRef}
            value={val}
            onChange={(e) => setVal(e.target.value)}
            onBlur={() => onChange(val)}
            placeholder="Start a conversation…"
            className="block w-full resize-none bg-transparent text-sm font-medium text-black/90 placeholder:text-black/40 outline-none leading-relaxed"
          />
          {note.voiceUrl && (
            <div className="flex items-center gap-2 bg-black/5 rounded-full px-3 py-1.5 w-fit border border-black/5 animate-pulse">
              <Mic className="h-3 w-3 text-red-500" />
              <span className="text-[10px] font-bold text-black/60">Voice Note Attached</span>
            </div>
          )}
        </div>

        {/* Reactions bar */}
        <div className="flex flex-wrap gap-1">
          {["👍", "❤️", "🔥", "✅", "👀"].map(e => {
            const users = note.reactions?.[e] || [];
            const active = users.includes("user_me");
            return (
              <button 
                key={e} 
                onClick={() => toggleReaction(e)}
                className={cn(
                  "px-2 py-0.5 rounded-full text-xs transition-all border",
                  active ? "bg-black/20 border-black/20" : "bg-black/5 border-transparent hover:bg-black/10"
                )}
              >
                {e} <span className="ml-0.5 opacity-60">{users.length > 0 ? users.length : ""}</span>
              </button>
            );
          })}
        </div>

        {/* Replies list */}
        {note.replies && note.replies.length > 0 && (
          <div className="pt-2 space-y-3 border-t border-black/5">
            {note.replies.map(r => (
              <div key={r.id} className="flex gap-2 group animate-fade-in">
                <div className="w-6 h-6 rounded-full bg-black/10 flex items-center justify-center text-[10px] font-bold shrink-0 text-black/60 uppercase">
                  {r.userName[0]}
                </div>
                <div className="flex-1 space-y-0.5">
                  <div className="flex items-center justify-between">
                    <span className="text-[10px] font-bold text-black/70">{r.userName}</span>
                    <span className="text-[9px] text-black/40">{formatDistanceToNow(r.createdAt)} ago</span>
                  </div>
                  <p className="text-xs text-black/80 leading-snug">{r.content}</p>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Reply input */}
      <div className="p-2 bg-black/5 border-t border-black/5 flex items-center gap-2">
        <button 
          onClick={startVoice}
          className={cn("p-1.5 rounded-full transition-colors", isRecording ? "bg-red-500 text-white animate-pulse" : "hover:bg-black/10")}
        >
          <Mic className="h-4 w-4" />
        </button>
        <div className="flex-1 relative">
          <input 
            value={replyVal}
            onChange={(e) => setReplyVal(e.target.value)}
            onKeyDown={(e) => e.key === "Enter" && addReply()}
            placeholder="Reply..."
            className="w-full bg-black/5 rounded-full px-3 py-1.5 text-xs outline-none focus:ring-1 focus:ring-black/10 placeholder:text-black/30"
          />
        </div>
        <button 
          disabled={!replyVal.trim()}
          onClick={addReply}
          className="p-1.5 rounded-full bg-black/10 hover:bg-black/20 text-black/70 disabled:opacity-30 transition-all active:scale-90"
        >
          <Send className="h-4 w-4" />
        </button>
      </div>
    </div>
  );
}

function StickyNoteIcon({ className }: { className?: string }) {
  return (
    <svg className={className} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
      <path d="M16 3H5a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2v-5l-5-5Z" />
      <path d="M15 9h5" />
      <path d="M15 5v4" />
    </svg>
  );
}
