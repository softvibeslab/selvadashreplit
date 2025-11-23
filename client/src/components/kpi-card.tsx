import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Progress } from "@/components/ui/progress";
import { LucideIcon } from "lucide-react";

interface KpiCardProps {
  title: string;
  value: number | string;
  goal?: number;
  icon: LucideIcon;
  iconColor?: string;
  suffix?: string;
  testId?: string;
}

export function KpiCard({ title, value, goal, icon: Icon, iconColor = "text-primary", suffix = "", testId }: KpiCardProps) {
  const percentage = goal ? Math.round((Number(value) / goal) * 100) : undefined;

  return (
    <Card data-testid={testId}>
      <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
        <CardTitle className="text-sm font-medium text-muted-foreground">
          {title}
        </CardTitle>
        <Icon className={`w-5 h-5 ${iconColor}`} />
      </CardHeader>
      <CardContent>
        <div className="text-3xl font-bold text-foreground" data-testid={`${testId}-value`}>
          {value}{suffix}
        </div>
        {percentage !== undefined && (
          <div className="mt-3">
            <div className="flex items-center justify-between mb-1">
              <span className="text-xs text-muted-foreground">Meta: {goal}</span>
              <span className="text-xs font-semibold text-foreground">{percentage}%</span>
            </div>
            <Progress 
              value={percentage} 
              className="h-2"
              data-testid={`${testId}-progress`}
            />
          </div>
        )}
      </CardContent>
    </Card>
  );
}
