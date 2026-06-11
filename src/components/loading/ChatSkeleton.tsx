import { Shimmer } from "./Shimmer";

/**
 * Chat message placeholder for AI panels that haven't loaded yet.
 */
export function ChatSkeleton({ rows = 3 }: { rows?: number }) {
  return (
    <div className="space-y-4 p-2" aria-busy="true">
      {Array.from({ length: rows }).map((_, i) => {
        const isUser = i % 2 === 1;
        return (
          <div key={i} className={`flex gap-2 ${isUser ? "flex-row-reverse" : ""}`}>
            <Shimmer className="h-6 w-6 shrink-0 rounded-full" />
            <div className={`flex max-w-[75%] flex-col gap-1.5 ${isUser ? "items-end" : ""}`}>
              <Shimmer className="h-3 w-40 rounded" />
              <Shimmer className="h-3 w-56 rounded" />
              {!isUser && <Shimmer className="h-3 w-32 rounded" />}
            </div>
          </div>
        );
      })}
    </div>
  );
}

/** Inline "Thinking…" dots with a label, used while waiting for first AI token. */
export function ThinkingIndicator({ label = "Thinking" }: { label?: string }) {
  return (
    <div className="inline-flex items-center gap-2 text-xs text-muted-foreground">
      <span className="font-medium">{label}</span>
      <span className="inline-flex gap-0.5">
        <Dot />
        <Dot delay={150} />
        <Dot delay={300} />
      </span>
    </div>
  );
}

function Dot({ delay = 0 }: { delay?: number }) {
  return (
    <span
      className="h-1.5 w-1.5 rounded-full bg-current animate-[typing-dot_1.2s_ease-in-out_infinite]"
      style={{ animationDelay: `${delay}ms` }}
    />
  );
}
