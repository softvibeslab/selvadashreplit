import { useQuery, useMutation } from "@tanstack/react-query";
import { useCallback, useEffect } from "react";
import { Target, TrendingUp, Users, RefreshCw } from "lucide-react";
import { KpiCard } from "@/components/kpi-card";
import { Leaderboard } from "@/components/leaderboard";
import { ActivityFeed } from "@/components/activity-feed";
import { PointsBreakdownChart } from "@/components/points-breakdown";
import { DateRangePicker } from "@/components/date-range-picker";
import { AIChat } from "@/components/ai-chat";
import { Skeleton } from "@/components/ui/skeleton";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { useWebSocket } from "@/hooks/use-websocket";
import { useToast } from "@/hooks/use-toast";
import { queryClient, apiRequest } from "@/lib/queryClient";
import { useDateStore, formatDateForApi } from "@/lib/date-store";
import { formatDistanceToNow } from "date-fns";
import { es } from "date-fns/locale";
import type { DashboardStats, LeaderboardEntry, PointsBreakdown, Activity, Broker } from "@shared/schema";

export default function Dashboard() {
  const { toast } = useToast();
  const { dateRange } = useDateStore();
  
  const dateParams = `?startDate=${formatDateForApi(dateRange.startDate)}&endDate=${formatDateForApi(dateRange.endDate)}`;

  const { data: stats, isLoading: statsLoading } = useQuery<DashboardStats>({
    queryKey: ["/api/dashboard/stats", dateRange.startDate.toISOString(), dateRange.endDate.toISOString()],
    queryFn: async () => {
      const res = await fetch(`/api/dashboard/stats${dateParams}`, { credentials: "include" });
      if (!res.ok) throw new Error("Failed to fetch stats");
      return res.json();
    },
  });

  const { data: leaderboard, isLoading: leaderboardLoading } = useQuery<LeaderboardEntry[]>({
    queryKey: ["/api/dashboard/leaderboard", dateRange.startDate.toISOString(), dateRange.endDate.toISOString()],
    queryFn: async () => {
      const res = await fetch(`/api/dashboard/leaderboard${dateParams}`, { credentials: "include" });
      if (!res.ok) throw new Error("Failed to fetch leaderboard");
      return res.json();
    },
  });

  const { data: breakdown, isLoading: breakdownLoading } = useQuery<PointsBreakdown>({
    queryKey: ["/api/dashboard/breakdown", dateRange.startDate.toISOString(), dateRange.endDate.toISOString()],
    queryFn: async () => {
      const res = await fetch(`/api/dashboard/breakdown${dateParams}`, { credentials: "include" });
      if (!res.ok) throw new Error("Failed to fetch breakdown");
      return res.json();
    },
  });

  const { data: activities, isLoading: activitiesLoading } = useQuery<(Activity & { broker?: Broker })[]>({
    queryKey: ["/api/dashboard/activities", dateRange.startDate.toISOString(), dateRange.endDate.toISOString()],
    queryFn: async () => {
      const res = await fetch(`/api/dashboard/activities${dateParams}`, { credentials: "include" });
      if (!res.ok) throw new Error("Failed to fetch activities");
      return res.json();
    },
  });

  const { data: syncStatus } = useQuery<{
    isSyncing: boolean;
    lastSyncTime: string | null;
    isConnected: boolean;
  }>({
    queryKey: ["/api/ghl/sync/status"],
    refetchInterval: 5000, // Check every 5 seconds
  });

  const syncMutation = useMutation({
    mutationFn: async () => {
      const res = await apiRequest("POST", "/api/ghl/sync", {});
      return await res.json();
    },
    onSuccess: (data: any) => {
      toast({
        title: "Sincronización completada",
        description: `${data.contactsSynced || 0} contactos y ${data.opportunitiesSynced || 0} oportunidades sincronizados`,
      });
      // Invalidate all dashboard queries (prefix match handles date-parameterized keys)
      queryClient.invalidateQueries({ 
        predicate: (query) => {
          const key = query.queryKey[0];
          return typeof key === 'string' && key.startsWith('/api/dashboard/');
        }
      });
      queryClient.invalidateQueries({ queryKey: ["/api/leads"] });
      queryClient.invalidateQueries({ queryKey: ["/api/ghl/sync/status"] });
      queryClient.invalidateQueries({ queryKey: ["/api/system/health"] });
    },
    onError: () => {
      toast({
        title: "Error",
        description: "No se pudo sincronizar con GoHighLevel",
        variant: "destructive",
      });
    },
  });

  // WebSocket connection for real-time activity updates
  const handleWebSocketMessage = useCallback((message: any) => {
    if (message.type === "activity") {
      // Invalidate all dashboard queries (prefix match handles date-parameterized keys)
      queryClient.invalidateQueries({ 
        predicate: (query) => {
          const key = query.queryKey[0];
          return typeof key === 'string' && key.startsWith('/api/dashboard/');
        }
      });
    }
  }, []);

  useWebSocket("/ws", handleWebSocketMessage);

  return (
    <div className="p-6 space-y-6 max-w-7xl mx-auto">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-3xl font-bold text-foreground">Dashboard</h1>
          <p className="text-muted-foreground mt-1">
            Panel de control de Selva Dentro Tulum
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-3">
          <DateRangePicker />
          {syncStatus?.lastSyncTime && (
            <div className="text-sm text-muted-foreground" data-testid="text-last-sync">
              Última sincronización:{" "}
              {formatDistanceToNow(new Date(syncStatus.lastSyncTime), {
                addSuffix: true,
                locale: es,
              })}
            </div>
          )}
          <div className="flex items-center gap-2">
            <Badge
              variant={syncStatus?.isConnected ? "default" : "secondary"}
              className={syncStatus?.isConnected ? "bg-primary" : ""}
              data-testid="badge-ghl-status"
            >
              GHL {syncStatus?.isConnected ? "Conectado" : "Desconectado"}
            </Badge>
            <Button
              onClick={() => syncMutation.mutate()}
              disabled={syncMutation.isPending || syncStatus?.isSyncing}
              size="default"
              data-testid="button-sync-ghl"
            >
              <RefreshCw
                className={`mr-2 h-4 w-4 ${
                  syncMutation.isPending || syncStatus?.isSyncing ? "animate-spin" : ""
                }`}
              />
              Sincronizar con GHL
            </Button>
          </div>
        </div>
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

      {/* Points Breakdown and AI Chat */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {breakdownLoading ? (
          <Skeleton className="h-[400px]" />
        ) : breakdown ? (
          <PointsBreakdownChart breakdown={breakdown} />
        ) : null}

        {/* AI Chat Assistant */}
        <div className="h-[400px]">
          <AIChat />
        </div>
      </div>
    </div>
  );
}
