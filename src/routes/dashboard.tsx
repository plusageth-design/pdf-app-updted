import { createFileRoute, Link } from "@tanstack/react-router";
import { useSpaceStore } from "@/lib/spaces-store";
import { useMemo, useState, useEffect } from "react";
import { 
  BarChart3, Users, FileText, StickyNote, Bookmark, 
  History as HistoryIcon, ArrowUpRight, TrendingUp,
  Clock, Calendar, CheckCircle2, AlertCircle, LayoutDashboard
} from "lucide-react";
import { cn } from "@/lib/utils";

import { supabase } from "@/integrations/client";

export const Route = createFileRoute("/dashboard")({
  component: Dashboard,
});

function Dashboard() {
  const { spaces } = useSpaceStore();
  const [stats, setStats] = useState({
    documents: 0,
    edits: 0,
    activity: Array(12).fill(0),
    insights: [] as any[],
    loading: true
  });

  useEffect(() => {
    async function fetchStats() {
      try {
        const { count: docCount } = await (supabase as any)
          .from('documents')
          .select('*', { count: 'exact', head: true });
        
        const { data: editsData } = await (supabase as any)
          .from('document_edits')
          .select('updated_at, document_id')
          .order('updated_at', { ascending: false });

        const edits = editsData || [];
        const activity = Array(12).fill(0);
        const hourlyStats = Array(24).fill(0);

        edits.forEach((e: any) => {
          const date = new Date(e.updated_at);
          activity[date.getMonth()]++;
          hourlyStats[date.getHours()]++;
        });

        // Derive insights
        const peakHour = hourlyStats.indexOf(Math.max(...hourlyStats));
        const ampm = peakHour >= 12 ? 'PM' : 'AM';
        const displayHour = peakHour % 12 || 12;

        const insights = [
          {
            icon: TrendingUp,
            color: "text-emerald-500",
            title: "Peak Productivity",
            desc: `You are most active around ${displayHour} ${ampm}.`,
            time: "Real-time"
          },
          {
            icon: FileText,
            color: "text-blue-500",
            title: "Document Engagement",
            desc: `You've made ${edits.length} revisions across your library.`,
            time: "Updated"
          }
        ];

        setStats({
          documents: docCount || 0,
          edits: edits.length,
          activity,
          insights,
          loading: false
        });
      } catch (e) {
        console.error("Failed to fetch analytics", e);
        setStats(s => ({ ...s, loading: false }));
      }
    }

    fetchStats();
  }, []);

  return (
    <div className="flex-1 space-y-8 p-6">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between border-b border-border/50 pb-8">
        <div>
          <h2 className="text-2xl font-bold tracking-tight text-foreground">Analytics</h2>
          <p className="text-muted-foreground mt-1 text-sm">Monitor performance and activity across your workspaces.</p>
        </div>
        <div className="flex items-center gap-2 text-xs font-semibold text-muted-foreground bg-muted/60 px-3 py-1.5 rounded-lg border border-border/40">
          <Calendar className="h-3.5 w-3.5" />
          Last 30 days
        </div>
      </div>

      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <MetricCard 
          title="Total Workspaces" 
          value={spaces.length} 
          change="+2" 
          icon={LayoutDashboard} 
          trend="up" 
        />
        <MetricCard 
          title="Total Documents" 
          value={stats.documents} 
          change="+12%" 
          icon={FileText} 
          trend="up" 
        />
        <MetricCard 
          title="Edits Created" 
          value={stats.edits} 
          change="+5 today" 
          icon={StickyNote} 
          trend="up" 
        />
        <MetricCard 
          title="Active Sessions" 
          value="1" 
          change="Live" 
          icon={Bookmark} 
          trend="up" 
        />
      </div>

      <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-7">
        {/* Activity Chart Placeholder */}
        <div className="col-span-4 rounded-xl border border-border bg-card p-6 shadow-sm">
          <div className="flex items-center justify-between mb-4">
            <h3 className="font-semibold text-foreground">Activity Patterns</h3>
            <BarChart3 className="h-4 w-4 text-muted-foreground" />
          </div>
          <div className="h-[300px] flex items-end justify-between gap-2 px-2">
            {stats.activity.map((count, i) => {
              const max = Math.max(...stats.activity, 1);
              const height = (count / max) * 90 + 5; // ensure some height if > 0
              return (
                <div 
                  key={i} 
                  className="w-full bg-violet-600/20 rounded-t-md hover:bg-violet-600/40 transition-all relative group"
                  style={{ height: `${height}%` }}
                >
                  <div className="absolute -top-8 left-1/2 -translate-x-1/2 bg-popover text-popover-foreground text-[10px] px-1.5 py-0.5 rounded border border-border opacity-0 group-hover:opacity-100 transition-opacity whitespace-nowrap">
                    {count} edits
                  </div>
                </div>
              );
            })}
          </div>
          <div className="flex justify-between mt-4 text-[10px] text-muted-foreground uppercase tracking-widest px-1">
            <span>Jan</span>
            <span>Feb</span>
            <span>Mar</span>
            <span>Apr</span>
            <span>May</span>
            <span>Jun</span>
            <span>Jul</span>
            <span>Aug</span>
            <span>Sep</span>
            <span>Oct</span>
            <span>Nov</span>
            <span>Dec</span>
          </div>
        </div>

        {/* Recent Events / Alerts */}
        <div className="col-span-3 rounded-xl border border-border bg-card p-6 shadow-sm">
          <h3 className="font-semibold text-foreground mb-6">Recent Insights</h3>
          <div className="space-y-6">
            {stats.insights.length > 0 ? stats.insights.map((insight, i) => (
              <EventItem 
                key={i}
                icon={insight.icon} 
                color={insight.color} 
                title={insight.title} 
                desc={insight.desc}
                time={insight.time}
              />
            )) : (
              <p className="text-sm text-muted-foreground italic">Gathering more data to provide insights...</p>
            )}
            <EventItem 
              icon={CheckCircle2} 
              color="text-blue-500" 
              title="Space Optimized" 
              desc={`You have ${spaces.length} active workspaces.`}
              time="Real-time"
            />
          </div>
          <button className="w-full mt-8 py-2 text-xs font-medium text-muted-foreground hover:text-foreground border border-dashed border-border rounded-lg transition-colors">
            Refresh Analytics
          </button>
        </div>
      </div>
    </div>
  );
}

function MetricCard({ title, value, change, icon: Icon, trend }: { title: string, value: any, change: string, icon: any, trend: 'up' | 'down' }) {
  return (
    <div className="rounded-lg border border-border bg-background p-4 shadow-sm transition-all hover:border-border/80">
      <div className="flex items-center justify-between mb-3">
        <span className="text-[11px] font-bold uppercase tracking-wider text-muted-foreground/60">{title}</span>
        <div className={cn(
          "flex items-center gap-1 text-[10px] font-bold px-1.5 py-0.5 rounded border",
          trend === 'up' 
            ? "bg-emerald-500/5 text-emerald-600 border-emerald-500/10" 
            : "bg-red-500/5 text-red-600 border-red-500/10"
        )}>
          {change}
        </div>
      </div>
      <p className="text-2xl font-bold text-foreground">{value}</p>
    </div>
  );
}

function EventItem({ icon: Icon, color, title, desc, time }: { icon: any, color: string, title: string, desc: string, time: string }) {
  return (
    <div className="flex gap-4">
      <div className={cn("mt-1 shrink-0", color)}>
        <Icon className="h-4 w-4" />
      </div>
      <div className="space-y-1">
        <p className="text-sm font-medium text-foreground leading-none">{title}</p>
        <p className="text-xs text-muted-foreground leading-relaxed">{desc}</p>
        <p className="text-[10px] text-muted-foreground/50">{time}</p>
      </div>
    </div>
  );
}


