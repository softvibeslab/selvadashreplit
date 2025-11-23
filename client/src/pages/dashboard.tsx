import { useQuery } from "@tanstack/react-query";
import { useCallback } from "react";
import { Target, TrendingUp, Users } from "lucide-react";
import { KpiCard } from "@/components/kpi-card";
import { Leaderboard } from "@/components/leaderboard";
import { ActivityFeed } from "@/components/activity-feed";
import { PointsBreakdownChart } from "@/components/points-breakdown";
import { Skeleton } from "@/components/ui/skeleton";
import { useWebSocket } from "@/hooks/use-websocket";
import { queryClient } from "@/lib/queryClient";
import type { DashboardStats, LeaderboardEntry, PointsBreakdown, Activity, Broker } from "@shared/schema";

export default function Dashboard() {
  const { data: stats, isLoading: statsLoading } = useQuery<DashboardStats>({
    queryKey: ["/api/dashboard/stats"],
  });

  const { data: leaderboard, isLoading: leaderboardLoading } = useQuery<LeaderboardEntry[]>({
    queryKey: ["/api/dashboard/leaderboard"],
  });

  const { data: breakdown, isLoading: breakdownLoading } = useQuery<PointsBreakdown>({
    queryKey: ["/api/dashboard/breakdown"],
  });

  const { data: activities, isLoading: activitiesLoading } = useQuery<(Activity & { broker?: Broker })[]>({
    queryKey: ["/api/dashboard/activities"],
  });

  // WebSocket connection for real-time activity updates
  const handleWebSocketMessage = useCallback((message: any) => {
    if (message.type === "activity") {
      // Invalidate queries to refresh data
      queryClient.invalidateQueries({ queryKey: ["/api/dashboard/activities"] });
      queryClient.invalidateQueries({ queryKey: ["/api/dashboard/stats"] });
      queryClient.invalidateQueries({ queryKey: ["/api/dashboard/leaderboard"] });
      queryClient.invalidateQueries({ queryKey: ["/api/dashboard/breakdown"] });
    }
  }, []);

  useWebSocket("/ws", handleWebSocketMessage);

  return (
    <div className="p-6 space-y-6 max-w-7xl mx-auto">
      <div>
        <h1 className="text-3xl font-bold text-foreground">Dashboard</h1>
        <p className="text-muted-foreground mt-1">
          Panel de control de Selva Dentro Tulum
        </p>
      </div>

      {/* KPI Cards */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
        {statsLoading ? (
          <>
            <Skeleton className="h-[140px]" />
            <Skeleton className="h-[140px]" />
            <Skeleton className="h-[140px]" />
          </>
        ) : stats ? (
          <>
            <KpiCard
              title="Puntos del Mes"
              value={stats.totalPoints}
              goal={stats.pointsGoal}
              icon={Target}
              iconColor="text-primary"
              testId="kpi-points"
            />
            <KpiCard
              title="Ventas"
              value={stats.totalSales}
              goal={stats.salesGoal}
              icon={TrendingUp}
              iconColor="text-accent"
              testId="kpi-sales"
            />
            <KpiCard
              title="Agentes Activos"
              value={stats.activeAgents}
              goal={stats.agentsGoal}
              icon={Users}
              iconColor="text-primary"
              testId="kpi-agents"
            />
          </>
        ) : null}
      </div>

      {/* Leaderboard and Activity Feed */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {leaderboardLoading ? (
          <Skeleton className="h-[500px]" />
        ) : leaderboard ? (
          <Leaderboard entries={leaderboard} />
        ) : null}

        {activitiesLoading ? (
          <Skeleton className="h-[500px]" />
        ) : activities ? (
          <ActivityFeed activities={activities} />
        ) : null}
      </div>

      {/* Points Breakdown */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {breakdownLoading ? (
          <Skeleton className="h-[400px]" />
        ) : breakdown ? (
          <PointsBreakdownChart breakdown={breakdown} />
        ) : null}
      </div>
    </div>
  );
}
