import { useQuery } from "@tanstack/react-query";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Progress } from "@/components/ui/progress";
import { Skeleton } from "@/components/ui/skeleton";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { ScrollArea } from "@/components/ui/scroll-area";
import { Separator } from "@/components/ui/separator";
import { 
  Trophy, 
  Target, 
  TrendingUp, 
  TrendingDown, 
  Lightbulb, 
  Activity,
  Users,
  Sparkles
} from "lucide-react";
import { PieChart, Pie, Cell, ResponsiveContainer, BarChart, Bar, XAxis, YAxis, Tooltip } from "recharts";
import type { BrokerStats } from "@shared/schema";

interface BrokerDetailModalProps {
  brokerId: string | null;
  brokerName?: string;
  isOpen: boolean;
  onClose: () => void;
}

const CATEGORY_COLORS = {
  remote: "#3b82f6",    // Blue
  physical: "#10b981",  // Emerald
  commitment: "#f59e0b", // Amber
  close: "#8b5cf6",     // Purple
};

const CATEGORY_LABELS: Record<string, string> = {
  remote: "Interacción Remota",
  physical: "Interacción Física",
  commitment: "Compromiso",
  close: "Cierre",
};

export function BrokerDetailModal({ brokerId, brokerName, isOpen, onClose }: BrokerDetailModalProps) {
  const { data: stats, isLoading: statsLoading } = useQuery<BrokerStats>({
    queryKey: ["/api/brokers", brokerId, "stats"],
    enabled: !!brokerId && isOpen,
  });

  const { data: suggestions, isLoading: suggestionsLoading } = useQuery<{
    suggestions: string[];
    fromCache: boolean;
  }>({
    queryKey: ["/api/brokers", brokerId, "ai-suggestions"],
    enabled: !!brokerId && isOpen,
  });

  const categoryData = stats?.breakdownByCategory
    ? [
        { name: "Remota", value: stats.breakdownByCategory.remote.points, color: CATEGORY_COLORS.remote },
        { name: "Física", value: stats.breakdownByCategory.physical.points, color: CATEGORY_COLORS.physical },
        { name: "Compromiso", value: stats.breakdownByCategory.commitment.points, color: CATEGORY_COLORS.commitment },
        { name: "Cierre", value: stats.breakdownByCategory.close.points, color: CATEGORY_COLORS.close },
      ].filter(d => d.value > 0)
    : [];

  const typeData = stats?.breakdownByType
    ?.slice(0, 8)
    .map(item => ({
      name: item.label.length > 12 ? item.label.substring(0, 12) + "..." : item.label,
      points: item.totalPoints,
      count: item.count,
    })) || [];

  return (
    <Dialog open={isOpen} onOpenChange={(open) => !open && onClose()}>
      <DialogContent className="max-w-4xl max-h-[90vh] overflow-hidden">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-3">
            {stats?.broker && (
              <Avatar className="w-10 h-10">
                <AvatarImage src={stats.broker.avatarUrl || undefined} alt={stats.broker.name} />
                <AvatarFallback className="bg-primary text-primary-foreground">
                  {stats.broker.name.split(" ").map(n => n[0]).join("").slice(0, 2)}
                </AvatarFallback>
              </Avatar>
            )}
            <div>
              <span className="text-xl">{stats?.broker?.name || brokerName || "Cargando..."}</span>
              {stats && (
                <div className="flex items-center gap-2 mt-1">
                  <Badge variant="outline" className="text-xs">
                    <Trophy className="w-3 h-3 mr-1" />
                    Rank #{stats.rank}
                  </Badge>
                  <Badge 
                    variant={stats.comparisonToTeam.aboveAverage ? "default" : "secondary"}
                    className="text-xs"
                  >
                    {stats.comparisonToTeam.aboveAverage ? (
                      <TrendingUp className="w-3 h-3 mr-1" />
                    ) : (
                      <TrendingDown className="w-3 h-3 mr-1" />
                    )}
                    Percentil {stats.comparisonToTeam.percentile}%
                  </Badge>
                </div>
              )}
            </div>
          </DialogTitle>
        </DialogHeader>

        <ScrollArea className="h-[70vh] pr-4">
          {statsLoading ? (
            <div className="space-y-4">
              <Skeleton className="h-24" />
              <Skeleton className="h-64" />
              <Skeleton className="h-48" />
            </div>
          ) : stats ? (
            <div className="space-y-6">
              {/* Progress Overview */}
              <Card>
                <CardContent className="pt-6">
                  <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
                    <div className="text-center">
                      <div className="text-4xl font-bold text-primary" data-testid="broker-total-points">
                        {stats.totalPoints}
                      </div>
                      <div className="text-sm text-muted-foreground">Puntos Totales</div>
                    </div>
                    <div className="text-center">
                      <div className="text-4xl font-bold text-foreground">
                        {stats.totalActivities}
                      </div>
                      <div className="text-sm text-muted-foreground">Actividades</div>
                    </div>
                    <div className="text-center">
                      <div className="text-4xl font-bold text-accent">
                        {stats.comparisonToTeam.averagePoints}
                      </div>
                      <div className="text-sm text-muted-foreground">Promedio Equipo</div>
                    </div>
                  </div>
                  
                  <Separator className="my-4" />
                  
                  <div className="space-y-2">
                    <div className="flex justify-between text-sm">
                      <span className="flex items-center gap-1">
                        <Target className="w-4 h-4" />
                        Progreso hacia meta mensual
                      </span>
                      <span className="font-medium">
                        {stats.totalPoints} / {stats.broker.monthlyGoalPoints} pts
                      </span>
                    </div>
                    <Progress 
                      value={stats.monthlyGoalProgress} 
                      className="h-3"
                    />
                    <div className="text-xs text-muted-foreground text-right">
                      {stats.monthlyGoalProgress.toFixed(1)}% completado
                    </div>
                  </div>
                </CardContent>
              </Card>

              {/* Charts Row */}
              <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                {/* Category Breakdown Pie */}
                <Card>
                  <CardHeader className="pb-2">
                    <CardTitle className="text-base flex items-center gap-2">
                      <Activity className="w-4 h-4" />
                      Puntos por Categoría
                    </CardTitle>
                  </CardHeader>
                  <CardContent>
                    {categoryData.length > 0 ? (
                      <div className="flex items-center gap-4">
                        <div className="w-32 h-32">
                          <ResponsiveContainer width="100%" height="100%">
                            <PieChart>
                              <Pie
                                data={categoryData}
                                cx="50%"
                                cy="50%"
                                innerRadius={25}
                                outerRadius={50}
                                paddingAngle={2}
                                dataKey="value"
                              >
                                {categoryData.map((entry, index) => (
                                  <Cell key={`cell-${index}`} fill={entry.color} />
                                ))}
                              </Pie>
                            </PieChart>
                          </ResponsiveContainer>
                        </div>
                        <div className="space-y-2 flex-1">
                          {Object.entries(stats.breakdownByCategory).map(([key, data]) => {
                            if (key === "total" || data.points === 0) return null;
                            return (
                              <div key={key} className="flex items-center justify-between text-sm">
                                <div className="flex items-center gap-2">
                                  <div 
                                    className="w-3 h-3 rounded-full" 
                                    style={{ backgroundColor: CATEGORY_COLORS[key as keyof typeof CATEGORY_COLORS] }}
                                  />
                                  <span>{CATEGORY_LABELS[key]}</span>
                                </div>
                                <Badge variant="outline" className="text-xs">
                                  {data.count} ({data.points} pts)
                                </Badge>
                              </div>
                            );
                          })}
                        </div>
                      </div>
                    ) : (
                      <div className="h-32 flex items-center justify-center text-muted-foreground">
                        Sin datos de actividades
                      </div>
                    )}
                  </CardContent>
                </Card>

                {/* Type Breakdown Bar */}
                <Card>
                  <CardHeader className="pb-2">
                    <CardTitle className="text-base flex items-center gap-2">
                      <TrendingUp className="w-4 h-4" />
                      Puntos por Tipo de Actividad
                    </CardTitle>
                  </CardHeader>
                  <CardContent>
                    {typeData.length > 0 ? (
                      <ResponsiveContainer width="100%" height={150}>
                        <BarChart data={typeData} layout="vertical">
                          <XAxis type="number" hide />
                          <YAxis type="category" dataKey="name" width={80} tick={{ fontSize: 11 }} />
                          <Tooltip 
                            formatter={(value: number, name: string, props: any) => [
                              `${value} pts (${props.payload.count} actividades)`,
                              "Puntos"
                            ]}
                          />
                          <Bar dataKey="points" fill="hsl(var(--primary))" radius={[0, 4, 4, 0]} />
                        </BarChart>
                      </ResponsiveContainer>
                    ) : (
                      <div className="h-32 flex items-center justify-center text-muted-foreground">
                        Sin datos de actividades
                      </div>
                    )}
                  </CardContent>
                </Card>
              </div>

              {/* Detailed Breakdown Table */}
              <Card>
                <CardHeader className="pb-2">
                  <CardTitle className="text-base flex items-center gap-2">
                    <Users className="w-4 h-4" />
                    Desglose Detallado de Actividades
                  </CardTitle>
                </CardHeader>
                <CardContent>
                  <div className="overflow-x-auto">
                    <table className="w-full text-sm">
                      <thead>
                        <tr className="border-b">
                          <th className="text-left py-2 font-medium">Tipo de Actividad</th>
                          <th className="text-left py-2 font-medium">Categoría</th>
                          <th className="text-center py-2 font-medium">Cantidad</th>
                          <th className="text-center py-2 font-medium">Pts/Unidad</th>
                          <th className="text-right py-2 font-medium">Total Pts</th>
                        </tr>
                      </thead>
                      <tbody>
                        {stats.breakdownByType.map((item, index) => (
                          <tr key={index} className="border-b border-border/50">
                            <td className="py-2">{item.label}</td>
                            <td className="py-2">
                              <Badge variant="outline" className="text-xs">
                                {item.category}
                              </Badge>
                            </td>
                            <td className="py-2 text-center">{item.count}</td>
                            <td className="py-2 text-center text-muted-foreground">
                              {item.pointsPerUnit}
                            </td>
                            <td className="py-2 text-right font-medium text-primary">
                              {item.totalPoints}
                            </td>
                          </tr>
                        ))}
                        <tr className="font-bold">
                          <td className="py-2" colSpan={4}>TOTAL</td>
                          <td className="py-2 text-right text-primary">
                            {stats.totalPoints}
                          </td>
                        </tr>
                      </tbody>
                    </table>
                  </div>
                </CardContent>
              </Card>

              {/* AI Suggestions */}
              <Card className="border-primary/20 bg-primary/5">
                <CardHeader className="pb-2">
                  <CardTitle className="text-base flex items-center gap-2">
                    <Sparkles className="w-4 h-4 text-primary" />
                    Sugerencias de Mejora (IA)
                    {suggestions?.fromCache && (
                      <Badge variant="secondary" className="ml-2 text-xs">
                        Cache
                      </Badge>
                    )}
                  </CardTitle>
                </CardHeader>
                <CardContent>
                  {suggestionsLoading ? (
                    <div className="space-y-2">
                      <Skeleton className="h-6 w-full" />
                      <Skeleton className="h-6 w-5/6" />
                      <Skeleton className="h-6 w-4/6" />
                    </div>
                  ) : suggestions?.suggestions && suggestions.suggestions.length > 0 ? (
                    <ul className="space-y-3">
                      {suggestions.suggestions.map((suggestion, index) => (
                        <li key={index} className="flex items-start gap-2">
                          <Lightbulb className="w-4 h-4 mt-0.5 text-accent shrink-0" />
                          <span className="text-sm">{suggestion}</span>
                        </li>
                      ))}
                    </ul>
                  ) : (
                    <div className="text-sm text-muted-foreground flex items-center gap-2">
                      <Lightbulb className="w-4 h-4" />
                      No hay sugerencias disponibles en este momento
                    </div>
                  )}
                </CardContent>
              </Card>

              {/* Recent Activities */}
              {stats.recentActivities.length > 0 && (
                <Card>
                  <CardHeader className="pb-2">
                    <CardTitle className="text-base flex items-center gap-2">
                      <Activity className="w-4 h-4" />
                      Actividades Recientes
                    </CardTitle>
                  </CardHeader>
                  <CardContent>
                    <div className="space-y-2">
                      {stats.recentActivities.slice(0, 5).map((activity, index) => {
                        const isFromGHL = activity.description.includes("(de GHL)");
                        return (
                          <div 
                            key={activity.id || index}
                            className="flex items-center justify-between py-2 border-b border-border/50 last:border-0"
                          >
                            <div>
                              <span className="text-sm">{activity.description}</span>
                              <div className="text-xs text-muted-foreground">
                                {isFromGHL ? "Sincronizado de GHL" : new Date(activity.createdAt).toLocaleDateString("es-MX", {
                                  day: "numeric",
                                  month: "short",
                                  hour: "2-digit",
                                  minute: "2-digit",
                                })}
                              </div>
                            </div>
                            <Badge className="bg-primary text-primary-foreground">
                              +{activity.pointsAwarded} pts
                            </Badge>
                          </div>
                        );
                      })}
                    </div>
                  </CardContent>
                </Card>
              )}
            </div>
          ) : (
            <div className="flex items-center justify-center h-48 text-muted-foreground">
              No se pudieron cargar los datos del broker
            </div>
          )}
        </ScrollArea>
      </DialogContent>
    </Dialog>
  );
}
