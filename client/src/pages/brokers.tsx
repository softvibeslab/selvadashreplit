import { useQuery } from "@tanstack/react-query";
import { useState } from "react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Progress } from "@/components/ui/progress";
import { UserSquare2, Target, Trophy, Eye, Users } from "lucide-react";
import { Skeleton } from "@/components/ui/skeleton";
import { BrokerDetailModal } from "@/components/broker-detail-modal";
import type { LeaderboardEntry } from "@shared/schema";

export default function Brokers() {
  const [selectedBrokerId, setSelectedBrokerId] = useState<string | null>(null);
  const [selectedBrokerName, setSelectedBrokerName] = useState<string>("");

  const { data: brokers, isLoading } = useQuery<LeaderboardEntry[]>({
    queryKey: ["/api/dashboard/leaderboard"],
  });

  const openBrokerDetail = (brokerId: string, brokerName: string) => {
    setSelectedBrokerId(brokerId);
    setSelectedBrokerName(brokerName);
  };

  const closeBrokerDetail = () => {
    setSelectedBrokerId(null);
    setSelectedBrokerName("");
  };

  // Calculate team stats
  const teamStats = brokers
    ? {
        totalAgents: brokers.length,
        activeAgents: brokers.filter((b) => b.broker.status === "active").length,
        totalPoints: brokers.reduce((sum, b) => sum + b.totalPoints, 0),
        avgProgress: Math.round(
          brokers.reduce(
            (sum, b) =>
              sum + (b.totalPoints / b.broker.monthlyGoalPoints) * 100,
            0
          ) / brokers.length
        ),
      }
    : null;

  return (
    <div className="p-6 space-y-6 max-w-7xl mx-auto">
      <div>
        <h1 className="text-3xl font-bold text-foreground">Equipo de Brokers</h1>
        <p className="text-muted-foreground mt-1">
          Rendimiento y estadisticas del equipo de ventas
        </p>
      </div>

      {/* Team Summary */}
      <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
        <Card>
          <CardContent className="pt-6">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-sm text-muted-foreground">Total Agentes</p>
                <p className="text-3xl font-bold text-foreground">
                  {isLoading ? "-" : teamStats?.totalAgents || 0}
                </p>
              </div>
              <Users className="w-10 h-10 text-primary/20" />
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardContent className="pt-6">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-sm text-muted-foreground">Agentes Activos</p>
                <p className="text-3xl font-bold text-emerald-600">
                  {isLoading ? "-" : teamStats?.activeAgents || 0}
                </p>
              </div>
              <UserSquare2 className="w-10 h-10 text-emerald-600/20" />
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardContent className="pt-6">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-sm text-muted-foreground">Puntos del Equipo</p>
                <p className="text-3xl font-bold text-primary">
                  {isLoading ? "-" : teamStats?.totalPoints || 0}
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
                <p className="text-3xl font-bold text-amber-500">
                  {isLoading ? "-" : `${teamStats?.avgProgress || 0}%`}
                </p>
              </div>
              <Trophy className="w-10 h-10 text-amber-500/20" />
            </div>
          </CardContent>
        </Card>
      </div>

      {/* Brokers Grid */}
      {isLoading ? (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
          <Skeleton className="h-[250px]" />
          <Skeleton className="h-[250px]" />
          <Skeleton className="h-[250px]" />
        </div>
      ) : brokers ? (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
          {brokers.map((entry) => {
            const percentage = Math.round(
              (entry.totalPoints / entry.broker.monthlyGoalPoints) * 100
            );
            const isTopPerformer = entry.rank <= 3;

            return (
              <Card
                key={entry.broker.id}
                data-testid={`broker-card-${entry.broker.id}`}
                className="hover:border-primary/30 transition-colors cursor-pointer"
                onClick={() => openBrokerDetail(entry.broker.id, entry.broker.name)}
              >
                <CardHeader className="pb-3">
                  <div className="flex items-start gap-3">
                    <Avatar className="w-14 h-14">
                      <AvatarImage src={entry.broker.avatarUrl || undefined} />
                      <AvatarFallback className="bg-primary text-primary-foreground text-lg">
                        {entry.broker.name
                          .split(" ")
                          .map((n) => n[0])
                          .join("")
                          .slice(0, 2)}
                      </AvatarFallback>
                    </Avatar>
                    <div className="flex-1">
                      <div className="flex items-center justify-between">
                        <CardTitle className="text-lg">
                          {entry.broker.name}
                        </CardTitle>
                        {isTopPerformer && (
                          <div
                            className={`w-6 h-6 rounded-full flex items-center justify-center text-xs font-bold ${
                              entry.rank === 1
                                ? "bg-amber-100 text-amber-700"
                                : entry.rank === 2
                                ? "bg-slate-200 text-slate-700"
                                : "bg-orange-100 text-orange-700"
                            }`}
                          >
                            {entry.rank}
                          </div>
                        )}
                      </div>
                      <div className="flex items-center gap-2 mt-1">
                        <Badge variant="secondary" className="text-xs">
                          Rank #{entry.rank}
                        </Badge>
                        <Badge
                          variant={
                            entry.broker.status === "active"
                              ? "default"
                              : "secondary"
                          }
                          className="text-xs"
                        >
                          {entry.broker.status === "active"
                            ? "Activo"
                            : "Inactivo"}
                        </Badge>
                      </div>
                    </div>
                  </div>
                </CardHeader>
                <CardContent className="space-y-4">
                  <div className="flex items-center justify-between">
                    <div className="flex items-center gap-2 text-muted-foreground">
                      <Target className="w-4 h-4" />
                      <span className="text-sm">Puntos</span>
                    </div>
                    <span className="text-2xl font-bold text-primary">
                      {entry.totalPoints}
                    </span>
                  </div>

                  <div>
                    <div className="flex items-center justify-between mb-2">
                      <span className="text-xs text-muted-foreground">
                        Meta: {entry.broker.monthlyGoalPoints}
                      </span>
                      <span
                        className={`text-xs font-semibold ${
                          percentage >= 100
                            ? "text-emerald-600"
                            : percentage >= 50
                            ? "text-amber-600"
                            : "text-red-500"
                        }`}
                      >
                        {percentage}%
                      </span>
                    </div>
                    <Progress
                      value={Math.min(percentage, 100)}
                      className="h-2"
                    />
                  </div>

                  <Button
                    variant="outline"
                    size="sm"
                    className="w-full"
                    onClick={(e) => {
                      e.stopPropagation();
                      openBrokerDetail(entry.broker.id, entry.broker.name);
                    }}
                  >
                    <Eye className="w-4 h-4 mr-2" />
                    Ver Detalles
                  </Button>
                </CardContent>
              </Card>
            );
          })}
        </div>
      ) : null}

      {/* Broker Detail Modal */}
      <BrokerDetailModal
        brokerId={selectedBrokerId}
        brokerName={selectedBrokerName}
        isOpen={!!selectedBrokerId}
        onClose={closeBrokerDetail}
      />
    </div>
  );
}
