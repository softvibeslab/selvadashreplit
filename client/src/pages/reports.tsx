import { useQuery } from "@tanstack/react-query";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import {
  BarChart3,
  TrendingUp,
  Users,
  Target,
  DollarSign,
  Award,
} from "lucide-react";
import {
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ResponsiveContainer,
  PieChart,
  Pie,
  Cell,
  Legend,
  LineChart,
  Line,
} from "recharts";
import type { LeaderboardEntry, PointsBreakdown, DashboardStats } from "@shared/schema";

const COLORS = ["#10b981", "#f59e0b", "#3b82f6", "#8b5cf6", "#ec4899"];

export default function Reports() {
  const { data: stats, isLoading: statsLoading } = useQuery<DashboardStats>({
    queryKey: ["/api/dashboard/stats"],
  });

  const { data: leaderboard, isLoading: leaderboardLoading } = useQuery<
    LeaderboardEntry[]
  >({
    queryKey: ["/api/dashboard/leaderboard"],
  });

  const { data: breakdown, isLoading: breakdownLoading } =
    useQuery<PointsBreakdown>({
      queryKey: ["/api/dashboard/breakdown"],
    });

  const isLoading = statsLoading || leaderboardLoading || breakdownLoading;

  // Prepare data for charts
  const brokerChartData =
    leaderboard?.map((entry) => ({
      name: entry.broker.name.split(" ")[0],
      puntos: entry.totalPoints,
      meta: entry.broker.monthlyGoalPoints,
      progreso: Math.round(
        (entry.totalPoints / entry.broker.monthlyGoalPoints) * 100
      ),
    })) || [];

  const activityPieData = breakdown
    ? [
        { name: "Presentaciones", value: breakdown.presentations, color: "#10b981" },
        { name: "Apartados", value: breakdown.apartados, color: "#f59e0b" },
        { name: "Ventas", value: breakdown.ventas, color: "#3b82f6" },
      ].filter((item) => item.value > 0)
    : [];

  // Goal progress data
  const goalProgressData =
    leaderboard?.map((entry) => ({
      name: entry.broker.name.split(" ")[0],
      progreso: Math.min(
        100,
        Math.round((entry.totalPoints / entry.broker.monthlyGoalPoints) * 100)
      ),
    })) || [];

  // Team performance summary
  const teamSummary = leaderboard
    ? {
        totalPoints: leaderboard.reduce((sum, e) => sum + e.totalPoints, 0),
        totalGoal: leaderboard.reduce(
          (sum, e) => sum + e.broker.monthlyGoalPoints,
          0
        ),
        avgProgress: Math.round(
          leaderboard.reduce(
            (sum, e) =>
              sum + (e.totalPoints / e.broker.monthlyGoalPoints) * 100,
            0
          ) / leaderboard.length
        ),
        topPerformer: leaderboard[0]?.broker.name || "-",
      }
    : null;

  return (
    <div className="p-6 space-y-6 max-w-7xl mx-auto">
      <div>
        <h1 className="text-3xl font-bold text-foreground">
          Reportes y Analiticas
        </h1>
        <p className="text-muted-foreground mt-1">
          Analisis de rendimiento del equipo y metricas de ventas
        </p>
      </div>

      {/* Summary Cards */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
        <Card>
          <CardContent className="pt-6">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-sm text-muted-foreground">Puntos Totales</p>
                <p className="text-3xl font-bold text-primary">
                  {isLoading ? "-" : teamSummary?.totalPoints || 0}
                </p>
                <p className="text-xs text-muted-foreground mt-1">
                  de {teamSummary?.totalGoal || 0} meta
                </p>
              </div>
              <Target className="w-10 h-10 text-primary/20" />
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardContent className="pt-6">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-sm text-muted-foreground">Progreso Promedio</p>
                <p className="text-3xl font-bold text-emerald-600">
                  {isLoading ? "-" : `${teamSummary?.avgProgress || 0}%`}
                </p>
                <p className="text-xs text-muted-foreground mt-1">
                  del equipo
                </p>
              </div>
              <TrendingUp className="w-10 h-10 text-emerald-600/20" />
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardContent className="pt-6">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-sm text-muted-foreground">Ventas Cerradas</p>
                <p className="text-3xl font-bold text-amber-500">
                  {isLoading ? "-" : breakdown?.ventas || 0}
                </p>
                <p className="text-xs text-muted-foreground mt-1">
                  este periodo
                </p>
              </div>
              <DollarSign className="w-10 h-10 text-amber-500/20" />
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardContent className="pt-6">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-sm text-muted-foreground">Top Performer</p>
                <p className="text-xl font-bold text-foreground truncate">
                  {isLoading ? "-" : teamSummary?.topPerformer || "-"}
                </p>
                <p className="text-xs text-muted-foreground mt-1">
                  {leaderboard?.[0]?.totalPoints || 0} pts
                </p>
              </div>
              <Award className="w-10 h-10 text-amber-500/20" />
            </div>
          </CardContent>
        </Card>
      </div>

      {/* Charts Row 1 */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Broker Performance Bar Chart */}
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <BarChart3 className="w-5 h-5 text-primary" />
              Puntos por Broker
            </CardTitle>
          </CardHeader>
          <CardContent>
            {isLoading ? (
              <Skeleton className="h-[300px]" />
            ) : (
              <ResponsiveContainer width="100%" height={300}>
                <BarChart data={brokerChartData}>
                  <CartesianGrid strokeDasharray="3 3" className="stroke-muted" />
                  <XAxis
                    dataKey="name"
                    className="text-xs"
                    tick={{ fill: "hsl(var(--muted-foreground))" }}
                  />
                  <YAxis
                    className="text-xs"
                    tick={{ fill: "hsl(var(--muted-foreground))" }}
                  />
                  <Tooltip
                    contentStyle={{
                      backgroundColor: "hsl(var(--card))",
                      border: "1px solid hsl(var(--border))",
                      borderRadius: "8px",
                    }}
                  />
                  <Bar
                    dataKey="puntos"
                    fill="#10b981"
                    radius={[4, 4, 0, 0]}
                    name="Puntos"
                  />
                  <Bar
                    dataKey="meta"
                    fill="#e5e7eb"
                    radius={[4, 4, 0, 0]}
                    name="Meta"
                  />
                </BarChart>
              </ResponsiveContainer>
            )}
          </CardContent>
        </Card>

        {/* Activity Distribution Pie Chart */}
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <Users className="w-5 h-5 text-primary" />
              Distribucion de Actividades
            </CardTitle>
          </CardHeader>
          <CardContent>
            {isLoading ? (
              <Skeleton className="h-[300px]" />
            ) : activityPieData.length > 0 ? (
              <ResponsiveContainer width="100%" height={300}>
                <PieChart>
                  <Pie
                    data={activityPieData}
                    cx="50%"
                    cy="50%"
                    innerRadius={60}
                    outerRadius={100}
                    paddingAngle={5}
                    dataKey="value"
                    label={({ name, value }) => `${name}: ${value}`}
                  >
                    {activityPieData.map((entry, index) => (
                      <Cell key={`cell-${index}`} fill={entry.color} />
                    ))}
                  </Pie>
                  <Tooltip
                    contentStyle={{
                      backgroundColor: "hsl(var(--card))",
                      border: "1px solid hsl(var(--border))",
                      borderRadius: "8px",
                    }}
                  />
                  <Legend />
                </PieChart>
              </ResponsiveContainer>
            ) : (
              <div className="h-[300px] flex items-center justify-center text-muted-foreground">
                No hay datos de actividades
              </div>
            )}
          </CardContent>
        </Card>
      </div>

      {/* Charts Row 2 */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Goal Progress */}
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <Target className="w-5 h-5 text-primary" />
              Progreso hacia Meta Mensual
            </CardTitle>
          </CardHeader>
          <CardContent>
            {isLoading ? (
              <Skeleton className="h-[300px]" />
            ) : (
              <ResponsiveContainer width="100%" height={300}>
                <BarChart data={goalProgressData} layout="vertical">
                  <CartesianGrid strokeDasharray="3 3" className="stroke-muted" />
                  <XAxis
                    type="number"
                    domain={[0, 100]}
                    tick={{ fill: "hsl(var(--muted-foreground))" }}
                    tickFormatter={(value) => `${value}%`}
                  />
                  <YAxis
                    type="category"
                    dataKey="name"
                    tick={{ fill: "hsl(var(--muted-foreground))" }}
                    width={80}
                  />
                  <Tooltip
                    contentStyle={{
                      backgroundColor: "hsl(var(--card))",
                      border: "1px solid hsl(var(--border))",
                      borderRadius: "8px",
                    }}
                    formatter={(value: number) => [`${value}%`, "Progreso"]}
                  />
                  <Bar
                    dataKey="progreso"
                    fill="#10b981"
                    radius={[0, 4, 4, 0]}
                    background={{ fill: "#e5e7eb", radius: 4 }}
                  />
                </BarChart>
              </ResponsiveContainer>
            )}
          </CardContent>
        </Card>

        {/* Leaderboard Table */}
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <Award className="w-5 h-5 text-primary" />
              Ranking del Equipo
            </CardTitle>
          </CardHeader>
          <CardContent>
            {isLoading ? (
              <div className="space-y-3">
                <Skeleton className="h-12" />
                <Skeleton className="h-12" />
                <Skeleton className="h-12" />
              </div>
            ) : (
              <div className="space-y-3">
                {leaderboard?.map((entry, index) => (
                  <div
                    key={entry.broker.id}
                    className="flex items-center justify-between p-3 rounded-lg bg-muted/50"
                  >
                    <div className="flex items-center gap-3">
                      <div
                        className={`w-8 h-8 rounded-full flex items-center justify-center text-sm font-bold ${
                          index === 0
                            ? "bg-amber-100 text-amber-700"
                            : index === 1
                            ? "bg-slate-200 text-slate-700"
                            : index === 2
                            ? "bg-orange-100 text-orange-700"
                            : "bg-muted text-muted-foreground"
                        }`}
                      >
                        {entry.rank}
                      </div>
                      <div>
                        <p className="font-medium text-foreground">
                          {entry.broker.name}
                        </p>
                        <p className="text-xs text-muted-foreground">
                          {Math.round(
                            (entry.totalPoints / entry.broker.monthlyGoalPoints) *
                              100
                          )}
                          % de meta
                        </p>
                      </div>
                    </div>
                    <div className="text-right">
                      <p className="font-bold text-primary">{entry.totalPoints}</p>
                      <p className="text-xs text-muted-foreground">puntos</p>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </CardContent>
        </Card>
      </div>

      {/* Activity Summary */}
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <TrendingUp className="w-5 h-5 text-primary" />
            Resumen de Actividades
          </CardTitle>
        </CardHeader>
        <CardContent>
          {isLoading ? (
            <Skeleton className="h-20" />
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
              <div className="text-center p-4 rounded-lg bg-emerald-50 dark:bg-emerald-950/20">
                <p className="text-4xl font-bold text-emerald-600">
                  {breakdown?.presentations || 0}
                </p>
                <p className="text-sm text-muted-foreground mt-1">
                  Presentaciones
                </p>
                <p className="text-xs text-emerald-600 mt-1">
                  Zooms + Visitas
                </p>
              </div>
              <div className="text-center p-4 rounded-lg bg-amber-50 dark:bg-amber-950/20">
                <p className="text-4xl font-bold text-amber-600">
                  {breakdown?.apartados || 0}
                </p>
                <p className="text-sm text-muted-foreground mt-1">Apartados</p>
                <p className="text-xs text-amber-600 mt-1">10 pts c/u</p>
              </div>
              <div className="text-center p-4 rounded-lg bg-blue-50 dark:bg-blue-950/20">
                <p className="text-4xl font-bold text-blue-600">
                  {breakdown?.ventas || 0}
                </p>
                <p className="text-sm text-muted-foreground mt-1">
                  Ventas Cerradas
                </p>
                <p className="text-xs text-blue-600 mt-1">5-10 pts c/u</p>
              </div>
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
