import { Building, Code, Brush, BookOpen, Briefcase, Smile, LucideIcon } from "lucide-react";
import { cn } from "@/lib/utils";

const ICONS: Record<string, LucideIcon> = {
  Building,
  Code,
  Brush,
  BookOpen,
  Briefcase,
  Smile,
};

interface SpaceIconProps {
  icon?: string | null;
  name: string;
  className?: string;
  iconClassName?: string;
}

export function SpaceIcon({ icon, name, className, iconClassName }: SpaceIconProps) {
  const iconId = icon ? icon.charAt(0).toUpperCase() + icon.slice(1).toLowerCase() : "";
  const Icon = iconId ? ICONS[iconId] : null;

  if (Icon) {
    return (
      <div className={cn("flex items-center justify-center rounded bg-violet-100 text-violet-600 dark:bg-violet-900/30", className)}>
        <Icon className={cn("h-3.5 w-3.5", iconClassName)} />
      </div>
    );
  }

  // Fallback to initials
  const initials = name.charAt(0).toUpperCase();

  return (
    <div className={cn("flex items-center justify-center rounded bg-violet-100 font-bold text-violet-600 dark:bg-violet-900/30", className)}>
      {initials}
    </div>
  );
}
