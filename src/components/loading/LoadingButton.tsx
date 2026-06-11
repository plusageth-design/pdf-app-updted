import { Loader2 } from "lucide-react";
import { forwardRef, type ButtonHTMLAttributes, type ReactNode } from "react";
import { cn } from "@/lib/utils";

type Props = ButtonHTMLAttributes<HTMLButtonElement> & {
  loading?: boolean;
  loadingText?: ReactNode;
  icon?: ReactNode;
};

/**
 * Drop-in button with built-in loading state. Shows spinner + alt text and
 * disables itself while `loading` is true.
 */
export const LoadingButton = forwardRef<HTMLButtonElement, Props>(
  ({ loading, loadingText, icon, children, disabled, className, ...rest }, ref) => {
    return (
      <button
        ref={ref}
        disabled={loading || disabled}
        className={cn(
          "inline-flex items-center justify-center gap-1.5 rounded-md px-3 py-1.5 text-xs font-medium transition",
          "bg-primary text-primary-foreground hover:bg-primary/90",
          "disabled:opacity-60 disabled:cursor-not-allowed",
          className,
        )}
        {...rest}
      >
        {loading ? (
          <>
            <Loader2 className="h-3.5 w-3.5 animate-spin" />
            {loadingText ?? children}
          </>
        ) : (
          <>
            {icon}
            {children}
          </>
        )}
      </button>
    );
  },
);
LoadingButton.displayName = "LoadingButton";
