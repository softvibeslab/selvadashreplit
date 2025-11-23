import { useQuery } from "@tanstack/react-query";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { Badge } from "@/components/ui/badge";
import { Progress } from "@/components/ui/progress";
import { UserSquare2, Target, Trophy } from "lucide-react";
import { Skeleton } from "@/components/ui/skeleton";
import type { LeaderboardEntry } from "@shared/schema";

export default function Brokers() {
  const { data: brokers, isLoading } = useQuery<LeaderboardEntry[]>({
    queryKey: ["/api/dashboard/leaderboard"],
  });

  return (
    <div className="p-6 space-y-6 max-w-7xl mx-auto">
      <div>
        <h1 className="text-3xl font-bold text-foreground">Brokers</h1>
        <p className="text-muted-foreground mt-1">
          Equipo de ventas y rendimiento
        </p>
      </div>

      {isLoading ? (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
          <Skeleton className="h-[200px]" />
          <Skeleton className="h-[200px]" />
          <Skeleton className="h-[200px]" />
        </div>
      ) : brokers ? (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
          {brokers.map((entry) => {
            const percentage = Math.round((entry.totalPoints / entry.broker.monthlyGoalPoints) * 100);
            const isTopPerformer = entry.rank <= 3;

            return (
              <Card key={entry.broker.id} data-testid={`broker-card-${entry.broker.id}`}>
                <CardHeader className="pb-3">
                  <div className="flex items-start gap-3">
                    <Avatar className="w-12 h-12">
                      <AvatarImage src={entry.broker.avatarUrl || undefined} />
                      <AvatarFallback className="bg-primary text-primary-foreground">
                        {entry.broker.name.split(" ").map(n => n[0]).join("").slice(0, 2)}
                      </AvatarFallback>
                    </Avatar>
                    <div className="flex-1">
                      <div className="flex items-center justify-between">
                        <CardTitle className="text-lg">{entry.broker.name}</CardTitle>
                        {isTopPerformer && (
                          <Trophy className="w-4 h-4 text-accent" />
                        )}
                      </div>
                      <div className="flex items-center gap-2 mt-1">
                        <Badge variant="secondary" className="text-xs">
                          Rank #{entry.rank}
                        </Badge>
                        <Badge variant={entry.broker.status === "active" ? "default" : "secondary"}>
                          {entry.broker.status}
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
                      <span className="text-xs font-semibold text-foreground">
                        {percentage}%
                      </span>
                    </div>
                    <Progress value={percentage} className="h-2" />
                  </div>
                </CardContent>
              </Card>
            );
          })}
        </div>
      ) : null}
    </div>
  );
}
