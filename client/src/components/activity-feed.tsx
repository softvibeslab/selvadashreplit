import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { Badge } from "@/components/ui/badge";
import { ScrollArea } from "@/components/ui/scroll-area";
import { Activity as ActivityIcon } from "lucide-react";
import type { Activity, Broker } from "@shared/schema";
import { formatDistanceToNow } from "date-fns";
import { es } from "date-fns/locale";

interface ActivityFeedProps {
  activities: (Activity & { broker?: Broker })[];
}

export function ActivityFeed({ activities }: ActivityFeedProps) {
  return (
    <Card data-testid="activity-feed">
      <CardHeader>
        <CardTitle className="flex items-center gap-2">
          <ActivityIcon className="w-5 h-5 text-primary" />
          Actividad Reciente
        </CardTitle>
      </CardHeader>
      <CardContent>
        <ScrollArea className="h-[400px] pr-4">
          <div className="space-y-3">
            {activities.length === 0 ? (
              <p className="text-sm text-muted-foreground text-center py-8">
                No hay actividad reciente
              </p>
            ) : (
              activities.map((activity) => {
                const isFromGHL = activity.description.includes("(de GHL)");
                return (
                  <div
                    key={activity.id}
                    className="flex items-start gap-3 pb-3 border-b border-border last:border-0"
                    data-testid={`activity-${activity.id}`}
                  >
                    <Avatar className="w-8 h-8">
                      <AvatarImage src={activity.broker?.avatarUrl || undefined} />
                      <AvatarFallback className="bg-muted text-xs">
                        {activity.broker?.name?.split(" ").map(n => n[0]).join("").slice(0, 2) || "??"}
                      </AvatarFallback>
                    </Avatar>
                    
                    <div className="flex-1 min-w-0">
                      <div className="flex items-center gap-2 flex-wrap">
                        <span className="font-semibold text-sm text-foreground">
                          {activity.broker?.name || "Broker"}
                        </span>
                        <Badge variant="secondary" className="bg-primary/10 text-primary">
                          +{activity.pointsAwarded} pts
                        </Badge>
                      </div>
                      <p className="text-sm text-muted-foreground mt-1">
                        {activity.description}
                      </p>
                      <p className="text-xs text-muted-foreground mt-1">
                        {isFromGHL 
                          ? "Sincronizado de GHL" 
                          : formatDistanceToNow(new Date(activity.createdAt), { addSuffix: true, locale: es })}
                      </p>
                    </div>
                  </div>
                );
              })
            )}
          </div>
        </ScrollArea>
      </CardContent>
    </Card>
  );
}
