import { useQuery } from "@tanstack/react-query";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Skeleton } from "@/components/ui/skeleton";
import { ScrollArea } from "@/components/ui/scroll-area";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import {
  Phone,
  PhoneCall,
  PhoneMissed,
  PhoneOff,
  Clock,
  Calendar,
  User,
  Headphones,
} from "lucide-react";
import { format, formatDistanceToNow } from "date-fns";
import { es } from "date-fns/locale";
import type { CallHistory, Broker } from "@shared/schema";

interface CallStats {
  totalCalls: number;
  callsToday: number;
  completedCalls: number;
  missedCalls: number;
  scheduledCalls: number;
  averageDuration: number;
  totalDuration: number;
}

interface EnrichedCall extends CallHistory {
  broker: Broker | null;
}

function formatDuration(seconds: number): string {
  if (seconds < 60) return `${seconds}s`;
  const minutes = Math.floor(seconds / 60);
  const remainingSeconds = seconds % 60;
  if (minutes < 60) return `${minutes}m ${remainingSeconds}s`;
  const hours = Math.floor(minutes / 60);
  const remainingMinutes = minutes % 60;
  return `${hours}h ${remainingMinutes}m`;
}

function getStatusIcon(status: string) {
  switch (status) {
    case "completed":
      return <PhoneCall className="w-4 h-4 text-emerald-600" />;
    case "missed":
      return <PhoneMissed className="w-4 h-4 text-red-500" />;
    case "scheduled":
      return <Phone className="w-4 h-4 text-amber-500" />;
    default:
      return <PhoneOff className="w-4 h-4 text-muted-foreground" />;
  }
}

function getStatusBadge(status: string) {
  switch (status) {
    case "completed":
      return (
        <Badge className="bg-emerald-100 text-emerald-700 hover:bg-emerald-100">
          Completada
        </Badge>
      );
    case "missed":
      return (
        <Badge className="bg-red-100 text-red-700 hover:bg-red-100">
          Perdida
        </Badge>
      );
    case "scheduled":
      return (
        <Badge className="bg-amber-100 text-amber-700 hover:bg-amber-100">
          Programada
        </Badge>
      );
    default:
      return <Badge variant="secondary">{status}</Badge>;
  }
}

export default function Calls() {
  const { data: stats, isLoading: statsLoading } = useQuery<CallStats>({
    queryKey: ["/api/calls/stats"],
  });

  const { data: calls, isLoading: callsLoading } = useQuery<EnrichedCall[]>({
    queryKey: ["/api/calls"],
  });

  const isLoading = statsLoading || callsLoading;

  return (
    <div className="p-6 space-y-6 max-w-7xl mx-auto">
      <div>
        <h1 className="text-3xl font-bold text-foreground">Historial de Llamadas</h1>
        <p className="text-muted-foreground mt-1">
          Registro de llamadas y estadisticas de comunicacion
        </p>
      </div>

      {/* Stats Cards */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
        <Card>
          <CardContent className="pt-6">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-sm text-muted-foreground">Total Llamadas</p>
                <p className="text-3xl font-bold text-foreground">
                  {isLoading ? "-" : stats?.totalCalls || 0}
                </p>
              </div>
              <Phone className="w-10 h-10 text-primary/20" />
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardContent className="pt-6">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-sm text-muted-foreground">Llamadas Hoy</p>
                <p className="text-3xl font-bold text-emerald-600">
                  {isLoading ? "-" : stats?.callsToday || 0}
                </p>
              </div>
              <PhoneCall className="w-10 h-10 text-emerald-600/20" />
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardContent className="pt-6">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-sm text-muted-foreground">Llamadas Perdidas</p>
                <p className="text-3xl font-bold text-red-500">
                  {isLoading ? "-" : stats?.missedCalls || 0}
                </p>
              </div>
              <PhoneMissed className="w-10 h-10 text-red-500/20" />
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardContent className="pt-6">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-sm text-muted-foreground">Duracion Promedio</p>
                <p className="text-3xl font-bold text-amber-500">
                  {isLoading ? "-" : formatDuration(stats?.averageDuration || 0)}
                </p>
              </div>
              <Clock className="w-10 h-10 text-amber-500/20" />
            </div>
          </CardContent>
        </Card>
      </div>

      {/* Calls List */}
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <Headphones className="w-5 h-5 text-primary" />
            Registro de Llamadas
          </CardTitle>
        </CardHeader>
        <CardContent>
          {isLoading ? (
            <div className="space-y-4">
              <Skeleton className="h-20" />
              <Skeleton className="h-20" />
              <Skeleton className="h-20" />
            </div>
          ) : calls && calls.length > 0 ? (
            <ScrollArea className="h-[500px]">
              <div className="space-y-3">
                {calls.map((call) => (
                  <div
                    key={call.id}
                    className="flex items-center justify-between p-4 border rounded-lg hover:bg-muted/50 transition-colors"
                  >
                    <div className="flex items-center gap-4">
                      <div className="w-10 h-10 rounded-full bg-muted flex items-center justify-center">
                        {getStatusIcon(call.status)}
                      </div>
                      <div>
                        <div className="flex items-center gap-2">
                          <span className="font-medium text-foreground">
                            {call.leadName || "Llamada sin lead"}
                          </span>
                          {getStatusBadge(call.status)}
                        </div>
                        <div className="flex items-center gap-4 text-sm text-muted-foreground mt-1">
                          {call.broker && (
                            <div className="flex items-center gap-1">
                              <Avatar className="w-4 h-4">
                                <AvatarImage src={call.broker.avatarUrl || undefined} />
                                <AvatarFallback className="text-[8px]">
                                  {call.broker.name
                                    .split(" ")
                                    .map((n) => n[0])
                                    .join("")}
                                </AvatarFallback>
                              </Avatar>
                              <span>{call.broker.name}</span>
                            </div>
                          )}
                          <div className="flex items-center gap-1">
                            <Calendar className="w-3 h-3" />
                            {format(new Date(call.createdAt), "d MMM, HH:mm", {
                              locale: es,
                            })}
                          </div>
                        </div>
                      </div>
                    </div>
                    <div className="text-right">
                      {call.duration && call.duration > 0 ? (
                        <div className="flex items-center gap-1 text-sm font-medium text-foreground">
                          <Clock className="w-4 h-4" />
                          {formatDuration(call.duration)}
                        </div>
                      ) : (
                        <span className="text-sm text-muted-foreground">-</span>
                      )}
                      <div className="text-xs text-muted-foreground mt-1">
                        {formatDistanceToNow(new Date(call.createdAt), {
                          addSuffix: true,
                          locale: es,
                        })}
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            </ScrollArea>
          ) : (
            <div className="text-center py-12">
              <Phone className="w-16 h-16 text-muted-foreground mx-auto mb-4" />
              <h3 className="text-lg font-semibold text-foreground mb-2">
                No hay llamadas registradas
              </h3>
              <p className="text-muted-foreground">
                Las llamadas realizadas a traves de la plataforma aparecerán aquí.
                <br />
                Integración con Vapi AI próximamente.
              </p>
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
