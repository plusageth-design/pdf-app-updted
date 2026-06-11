import { Outlet } from "@tanstack/react-router";
import { DashboardSidebar } from "@/components/DashboardSidebar";

// Renders the global sidebar + the nested route's content.
// The top navbar (AppHeader) is rendered by __root.tsx so it stays sticky across the whole app.
export function DashboardLayout() {
  return (
    <div className="flex w-full flex-1">
      <DashboardSidebar />
      <div className="flex min-h-[calc(100vh-3.5rem)] min-w-0 flex-1 flex-col">
        <Outlet />
      </div>
    </div>
  );
}
