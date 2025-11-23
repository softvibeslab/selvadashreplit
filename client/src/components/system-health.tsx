import { Badge } from "@/components/ui/badge";
import { Activity, CheckCircle2, XCircle } from "lucide-react";
import type { SystemHealth } from "@shared/schema";

interface SystemHealthProps {
  health: SystemHealth;
}

export function SystemHealthIndicator({ health }: SystemHealthProps) {
  const activeCount = [health.ghl, health.n8n, health.vapi, health.localDb].filter(Boolean).length;
  const totalCount = 4;
  const allActive = activeCount === totalCount;

  const services = [
    { name: "GHL", active: health.ghl },
    { name: "n8n", active: health.n8n },
    { name: "Vapi", active: health.vapi },
    { name: "Local DB", active: health.localDb },
  ];

  return (
    <div className="flex items-center gap-3" data-testid="system-health">
      <div className="flex items-center gap-2">
        <Activity className={`w-4 h-4 ${allActive ? "text-primary" : "text-amber-500"}`} />
        <span className="text-sm font-medium text-foreground">Estado APIs:</span>
      </div>
      <Badge
        variant={allActive ? "default" : "secondary"}
        className={allActive ? "bg-primary text-primary-foreground" : ""}
        data-testid="health-badge"
      >
        {activeCount}/{totalCount}
      </Badge>
      <div className="hidden md:flex items-center gap-2">
        {services.map((service) => (
          <div key={service.name} className="flex items-center gap-1">
            {service.active ? (
              <CheckCircle2 className="w-3 h-3 text-primary" />
            ) : (
              <XCircle className="w-3 h-3 text-destructive" />
            )}
            <span className="text-xs text-muted-foreground">{service.name}</span>
          </div>
        ))}
      </div>
    </div>
  );
}
