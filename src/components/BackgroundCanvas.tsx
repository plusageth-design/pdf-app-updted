export function BackgroundCanvas() {
  return (
    <div
      aria-hidden
      className="pointer-events-none fixed inset-0 -z-10 bg-background"
    >
      <div
        className="absolute inset-0 opacity-70"
        style={{
          background:
            "linear-gradient(180deg, color-mix(in oklab, var(--primary) 8%, transparent), transparent 38%), linear-gradient(135deg, color-mix(in oklab, var(--accent) 42%, transparent), transparent 56%)",
        }}
      />
      <div
        className="absolute inset-0 opacity-[0.08]"
        style={{
          backgroundImage:
            "linear-gradient(to right, currentColor 1px, transparent 1px), linear-gradient(to bottom, currentColor 1px, transparent 1px)",
          backgroundSize: "32px 32px",
        }}
      />
      <div
        className="absolute inset-0 opacity-[0.045]"
        style={{
          backgroundImage:
            "repeating-linear-gradient(to bottom, transparent 0, transparent 28px, currentColor 29px, transparent 30px)",
        }}
      />
    </div>
  );
}
