import { useState } from "react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Trophy, Medal, Award, ChevronRight } from "lucide-react";
import { BrokerDetailModal } from "./broker-detail-modal";
import type { LeaderboardEntry } from "@shared/schema";

interface LeaderboardProps {
  entries: LeaderboardEntry[];
}

export function Leaderboard({ entries }: LeaderboardProps) {
  const [selectedBrokerId, setSelectedBrokerId] = useState<string | null>(null);
  const [selectedBrokerName, setSelectedBrokerName] = useState<string>("");

  const handleBrokerClick = (brokerId: string, brokerName: string) => {
    setSelectedBrokerId(brokerId);
    setSelectedBrokerName(brokerName);
  };
  const getRankIcon = (rank: number) => {
    if (rank === 1) return <Trophy className="w-4 h-4 text-accent" />;
    if (rank === 2) return <Medal className="w-4 h-4 text-muted-foreground" />;
    if (rank === 3) return <Award className="w-4 h-4 text-amber-700" />;
    return null;
  };

  const getRankBadge = (rank: number) => {
    if (rank === 1) return "bg-accent text-accent-foreground";
    if (rank === 2) return "bg-muted text-muted-foreground";
    if (rank === 3) return "bg-amber-100 text-amber-900 dark:bg-amber-900 dark:text-amber-100";
    return "bg-card text-card-foreground";
  };

  return (
    <Card data-testid="leaderboard">
      <CardHeader>
        <CardTitle className="flex items-center gap-2">
          <Trophy className="w-5 h-5 text-accent" />
          Ranking de Brokers
        </CardTitle>
      </CardHeader>
      <CardContent>
        <div className="space-y-3">
          {entries.map((entry) => (
            <div
              key={entry.broker.id}
              className="flex items-center gap-4 p-3 rounded-lg hover-elevate border border-card-border cursor-pointer"
              data-testid={`leaderboard-entry-${entry.broker.id}`}
              onClick={() => handleBrokerClick(entry.broker.id, entry.broker.name)}
            >
              <Badge
                className={`w-8 h-8 flex items-center justify-center rounded-full ${getRankBadge(entry.rank)}`}
                data-testid={`rank-${entry.rank}`}
              >
                {getRankIcon(entry.rank) || `#${entry.rank}`}
              </Badge>
              
              <Avatar className="w-10 h-10">
                <AvatarImage src={entry.broker.avatarUrl || undefined} alt={entry.broker.name} />
                <AvatarFallback className="bg-primary text-primary-foreground">
                  {entry.broker.name.split(" ").map(n => n[0]).join("").slice(0, 2)}
                </AvatarFallback>
              </Avatar>

              <div className="flex-1">
                <p className="font-semibold text-foreground">{entry.broker.name}</p>
                <p className="text-xs text-muted-foreground">
                  {entry.totalPoints} / {entry.broker.monthlyGoalPoints} pts
                </p>
              </div>

              <div className="text-right flex items-center gap-2">
                <div>
                  <p className="text-2xl font-bold text-primary" data-testid={`points-${entry.broker.id}`}>
                    {entry.totalPoints}
                  </p>
                  <p className="text-xs text-muted-foreground">puntos</p>
                </div>
                <ChevronRight className="w-5 h-5 text-muted-foreground" />
              </div>
            </div>
          ))}
        </div>
      </CardContent>

      {/* Broker Detail Modal */}
      <BrokerDetailModal
        brokerId={selectedBrokerId}
        brokerName={selectedBrokerName}
        isOpen={selectedBrokerId !== null}
        onClose={() => setSelectedBrokerId(null)}
      />
    </Card>
  );
}
