import { createFileRoute } from "@tanstack/react-router";
import { Star } from "lucide-react";

export const Route = createFileRoute("/starred")({
  component: StarredPage,
});

function StarredPage() {
  return (
    <div className="flex-1 space-y-8 p-6">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between border-b border-border/50 pb-8">
        <div>
          <h2 className="text-2xl font-bold tracking-tight text-foreground">Starred Items</h2>
          <p className="text-muted-foreground mt-1 text-sm">Your most important projects and collections for quick access.</p>
        </div>
      </div>

      <div className="flex flex-col items-center justify-center py-20 text-center space-y-6">
        <div className="h-14 w-14 rounded-lg bg-muted/60 border border-border/50 flex items-center justify-center">
          <Star className="h-6 w-6 text-muted-foreground/60" />
        </div>
        <div className="space-y-1">
          <h3 className="text-lg font-semibold text-foreground">No starred items yet</h3>
          <p className="text-muted-foreground text-sm max-w-[280px]">Star workspaces or documents to see them here for quick access.</p>
        </div>
      </div>
    </div>
  );
}
