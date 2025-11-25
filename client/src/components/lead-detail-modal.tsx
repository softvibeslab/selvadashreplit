import { useState } from "react";
import { useQuery, useMutation } from "@tanstack/react-query";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Card, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { Skeleton } from "@/components/ui/skeleton";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { ScrollArea } from "@/components/ui/scroll-area";
import {
  Mail,
  Phone,
  DollarSign,
  Calendar,
  User,
  Globe,
  TrendingUp,
  MessageSquare,
  CheckCircle2,
  AlertCircle,
  Clock,
  Save,
} from "lucide-react";
import { SiWhatsapp } from "react-icons/si";
import type { Lead, Broker, LeadAnalysis } from "@shared/schema";
import { apiRequest, queryClient } from "@/lib/queryClient";
import { useToast } from "@/hooks/use-toast";
import { format } from "date-fns";
import { es } from "date-fns/locale";

interface LeadDetailModalProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  lead: (Lead & { broker?: Broker | null }) | null;
}

const STATUS_LABELS: Record<string, string> = {
  new: "Nuevo",
  qualified: "Calificado",
  contacted: "Contactado",
  proposal: "Propuesta",
  negotiation: "Negociación",
  won: "Ganado",
  lost: "Perdido",
};

const URGENCY_STYLES: Record<string, { bg: string; icon: typeof AlertCircle }> = {
  high: { bg: "bg-red-100 text-red-800 dark:bg-red-900/30 dark:text-red-300", icon: AlertCircle },
  medium: { bg: "bg-amber-100 text-amber-800 dark:bg-amber-900/30 dark:text-amber-300", icon: Clock },
  low: { bg: "bg-slate-100 text-slate-800 dark:bg-slate-800 dark:text-slate-300", icon: CheckCircle2 },
};

function getIntentColorClass(intent: number): string {
  if (intent >= 70) return "text-emerald-600";
  if (intent >= 40) return "text-amber-600";
  return "text-red-500";
}

function getSentimentIcon(sentiment: string) {
  switch (sentiment?.toLowerCase()) {
    case "positive":
      return { label: "Positivo", color: "text-emerald-600" };
    case "negative":
      return { label: "Negativo", color: "text-red-500" };
    default:
      return { label: "Neutral", color: "text-amber-600" };
  }
}

export function LeadDetailModal({ open, onOpenChange, lead }: LeadDetailModalProps) {
  const { toast } = useToast();
  const [notes, setNotes] = useState(lead?.notes || "");
  const [notesEdited, setNotesEdited] = useState(false);

  const { data: analysis, isLoading: analysisLoading, isError: analysisError } = useQuery<LeadAnalysis>({
    queryKey: ["/api/leads", lead?.id, "analysis"],
    enabled: open && !!lead?.id,
    retry: 1,
    staleTime: 60000,
  });

  const saveNotesMutation = useMutation({
    mutationFn: async (newNotes: string) => {
      return apiRequest("PATCH", `/api/leads/${lead?.id}/notes`, { notes: newNotes });
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/leads"] });
      setNotesEdited(false);
      toast({ title: "Notas guardadas", description: "Las notas se han actualizado correctamente." });
    },
    onError: () => {
      toast({ title: "Error", description: "No se pudieron guardar las notas.", variant: "destructive" });
    },
  });

  if (!lead) return null;

  const whatsappNumber = lead.phone?.replace(/[^0-9]/g, "") || "";
  const whatsappLink = `https://wa.me/${whatsappNumber}`;
  const interests = Array.isArray(lead.interests) ? (lead.interests as string[]) : [];
  const sentimentInfo = getSentimentIcon(analysis?.sentiment || lead.aiSentiment || "neutral");
  const urgencyStyle = URGENCY_STYLES[analysis?.suggestedNextAction?.urgency || "medium"];
  const UrgencyIcon = urgencyStyle.icon;

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-3xl max-h-[90vh] overflow-hidden flex flex-col" data-testid="lead-detail-modal">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2 text-xl">
            Detalles del Lead
          </DialogTitle>
        </DialogHeader>

        <ScrollArea className="flex-1">
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4 p-1">
            <div className="space-y-4">
              <Card>
                <CardContent className="pt-4 space-y-3">
                  <h3 className="font-semibold text-foreground flex items-center gap-2">
                    <User className="h-4 w-4 text-primary" />
                    Información del Lead
                  </h3>
                  
                  <div className="space-y-2 text-sm">
                    <div className="flex justify-between">
                      <span className="text-muted-foreground">Nombre:</span>
                      <span className="font-medium text-foreground">{lead.name}</span>
                    </div>
                    {lead.email && (
                      <div className="flex justify-between items-center">
                        <span className="text-muted-foreground">Email:</span>
                        <a href={`mailto:${lead.email}`} className="font-medium text-primary hover:underline">
                          {lead.email}
                        </a>
                      </div>
                    )}
                    {lead.phone && (
                      <div className="flex justify-between">
                        <span className="text-muted-foreground">Teléfono:</span>
                        <a href={`tel:${lead.phone}`} className="font-medium text-foreground">
                          {lead.phone}
                        </a>
                      </div>
                    )}
                    <div className="flex justify-between">
                      <span className="text-muted-foreground">Fuente:</span>
                      <span className="font-medium text-foreground">{lead.source}</span>
                    </div>
                    {lead.budget && (
                      <div className="flex justify-between">
                        <span className="text-muted-foreground">Presupuesto:</span>
                        <span className="font-medium text-foreground">${lead.budget.toLocaleString()} MXN</span>
                      </div>
                    )}
                    <div className="flex justify-between">
                      <span className="text-muted-foreground">Estado:</span>
                      <Badge variant="secondary">
                        {STATUS_LABELS[lead.pipelineStage || lead.status] || lead.status}
                      </Badge>
                    </div>
                  </div>
                </CardContent>
              </Card>

              {interests.length > 0 && (
                <Card>
                  <CardContent className="pt-4">
                    <h3 className="font-semibold text-foreground mb-2">Intereses</h3>
                    <div className="flex flex-wrap gap-2">
                      {interests.map((interest, idx) => (
                        <Badge key={idx} variant="outline" className="bg-primary/5">
                          {interest}
                        </Badge>
                      ))}
                    </div>
                  </CardContent>
                </Card>
              )}

              <Card>
                <CardContent className="pt-4">
                  <div className="flex items-center justify-between mb-2">
                    <h3 className="font-semibold text-foreground">Notas</h3>
                    {notesEdited && (
                      <Button
                        size="sm"
                        onClick={() => saveNotesMutation.mutate(notes)}
                        disabled={saveNotesMutation.isPending}
                        data-testid="button-save-notes"
                      >
                        <Save className="h-4 w-4 mr-1" />
                        Guardar
                      </Button>
                    )}
                  </div>
                  <Textarea
                    placeholder="Agrega notas sobre este lead..."
                    value={notes}
                    onChange={(e) => {
                      setNotes(e.target.value);
                      setNotesEdited(true);
                    }}
                    className="min-h-[100px]"
                    data-testid="input-notes"
                  />
                </CardContent>
              </Card>
            </div>

            <div className="space-y-4">
              <Card>
                <CardContent className="pt-4 space-y-4">
                  <h3 className="font-semibold text-foreground flex items-center gap-2">
                    <TrendingUp className="h-4 w-4 text-primary" />
                    Análisis de IA
                  </h3>

                  {analysisLoading ? (
                    <div className="space-y-2">
                      <Skeleton className="h-4 w-full" />
                      <Skeleton className="h-4 w-3/4" />
                      <Skeleton className="h-20 w-full" />
                    </div>
                  ) : analysisError ? (
                    <div className="text-center py-4 space-y-3">
                      <div className="grid grid-cols-2 gap-3">
                        <div className="bg-muted/50 rounded-md p-3">
                          <p className="text-xs text-muted-foreground mb-1">Sentimiento</p>
                          <p className={`font-semibold ${sentimentInfo.color}`}>
                            {sentimentInfo.label}
                          </p>
                        </div>
                        <div className="bg-muted/50 rounded-md p-3">
                          <p className="text-xs text-muted-foreground mb-1">Intención de compra</p>
                          <p className={`font-semibold ${getIntentColorClass(lead.aiIntent || 0)}`}>
                            {Math.round(lead.aiIntent || 0)}%
                          </p>
                        </div>
                      </div>
                      <div className="bg-amber-50 dark:bg-amber-900/20 border border-amber-200 dark:border-amber-800 rounded-md p-3">
                        <p className="text-sm text-amber-800 dark:text-amber-200">
                          El análisis detallado de IA no está disponible en este momento. 
                          Se muestran los datos básicos almacenados.
                        </p>
                      </div>
                    </div>
                  ) : (
                    <>
                      <div className="grid grid-cols-2 gap-3">
                        <div className="bg-muted/50 rounded-md p-3">
                          <p className="text-xs text-muted-foreground mb-1">Sentimiento</p>
                          <p className={`font-semibold ${sentimentInfo.color}`}>
                            {sentimentInfo.label}
                          </p>
                        </div>
                        <div className="bg-muted/50 rounded-md p-3">
                          <p className="text-xs text-muted-foreground mb-1">Intención de compra</p>
                          <p className={`font-semibold ${getIntentColorClass(analysis?.intentScore || lead.aiIntent || 0)}`}>
                            {Math.round(analysis?.intentScore || lead.aiIntent || 0)}%
                          </p>
                        </div>
                      </div>

                      <div>
                        <p className="text-sm font-medium text-foreground mb-2">Puntos Clave:</p>
                        <ul className="space-y-1">
                          {(analysis?.keyPoints || []).length > 0 ? (
                            analysis?.keyPoints?.map((point, idx) => (
                              <li key={idx} className="text-sm text-muted-foreground flex items-start gap-2">
                                <CheckCircle2 className="h-4 w-4 text-primary shrink-0 mt-0.5" />
                                {point}
                              </li>
                            ))
                          ) : (
                            <li className="text-sm text-muted-foreground">
                              Análisis pendiente...
                            </li>
                          )}
                        </ul>
                      </div>

                      {analysis?.recommendation && (
                        <div className="bg-primary/5 border border-primary/20 rounded-md p-3">
                          <p className="text-sm font-medium text-foreground mb-1">Recomendación:</p>
                          <p className="text-sm text-muted-foreground">{analysis.recommendation}</p>
                        </div>
                      )}

                      {analysis?.suggestedNextAction && (
                        <div className={`rounded-md p-3 ${urgencyStyle.bg}`}>
                          <div className="flex items-center gap-2 mb-1">
                            <UrgencyIcon className="h-4 w-4" />
                            <p className="text-sm font-medium">Próxima acción sugerida</p>
                          </div>
                          <p className="text-sm">{analysis.suggestedNextAction.description}</p>
                        </div>
                      )}
                    </>
                  )}
                </CardContent>
              </Card>

              <Card>
                <CardContent className="pt-4">
                  <h3 className="font-semibold text-foreground mb-3">Acciones Rápidas</h3>
                  <div className="grid grid-cols-2 gap-2">
                    <Button
                      variant="outline"
                      className="w-full"
                      onClick={() => whatsappNumber && window.open(whatsappLink, "_blank")}
                      disabled={!whatsappNumber}
                      data-testid="button-whatsapp-action"
                    >
                      <SiWhatsapp className="h-4 w-4 mr-2 text-green-600" />
                      WhatsApp
                    </Button>
                    <Button
                      variant="outline"
                      className="w-full"
                      onClick={() => lead.phone && window.open(`tel:${lead.phone}`, "_self")}
                      disabled={!lead.phone}
                      data-testid="button-call-action"
                    >
                      <Phone className="h-4 w-4 mr-2" />
                      Llamar
                    </Button>
                    <Button
                      variant="outline"
                      className="w-full"
                      data-testid="button-schedule-action"
                    >
                      <Calendar className="h-4 w-4 mr-2" />
                      Agendar
                    </Button>
                    <Button
                      variant="outline"
                      className="w-full"
                      onClick={() => lead.email && window.open(`mailto:${lead.email}`, "_blank")}
                      disabled={!lead.email}
                      data-testid="button-email-action"
                    >
                      <Mail className="h-4 w-4 mr-2" />
                      Email
                    </Button>
                  </div>
                </CardContent>
              </Card>

              {lead.broker && (
                <Card>
                  <CardContent className="pt-4">
                    <h3 className="font-semibold text-foreground mb-2">Broker Asignado</h3>
                    <div className="flex items-center gap-3">
                      <div className="h-10 w-10 rounded-full bg-primary/10 flex items-center justify-center">
                        <User className="h-5 w-5 text-primary" />
                      </div>
                      <div>
                        <p className="font-medium text-foreground">{lead.broker.name}</p>
                        {lead.broker.email && (
                          <p className="text-sm text-muted-foreground">{lead.broker.email}</p>
                        )}
                      </div>
                    </div>
                  </CardContent>
                </Card>
              )}
            </div>
          </div>
        </ScrollArea>
      </DialogContent>
    </Dialog>
  );
}
