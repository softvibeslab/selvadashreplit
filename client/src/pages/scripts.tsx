import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Skeleton } from "@/components/ui/skeleton";
import { ScrollArea } from "@/components/ui/scroll-area";
import {
  FileText,
  Sparkles,
  Trash2,
  Copy,
  User,
  Calendar,
  ChevronDown,
  ChevronUp,
} from "lucide-react";
import { format } from "date-fns";
import { es } from "date-fns/locale";
import { useState } from "react";
import { useToast } from "@/hooks/use-toast";
import type { SavedScript, Lead } from "@shared/schema";

interface EnrichedScript extends SavedScript {
  lead: Lead | null;
}

export default function Scripts() {
  const { toast } = useToast();
  const queryClient = useQueryClient();
  const [expandedScript, setExpandedScript] = useState<string | null>(null);

  const { data: scripts, isLoading } = useQuery<EnrichedScript[]>({
    queryKey: ["/api/scripts"],
  });

  const deleteMutation = useMutation({
    mutationFn: async (id: string) => {
      const res = await fetch(`/api/scripts/${id}`, { method: "DELETE" });
      if (!res.ok) throw new Error("Failed to delete script");
      return res.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/scripts"] });
      toast({
        title: "Script eliminado",
        description: "El script ha sido eliminado correctamente.",
      });
    },
    onError: () => {
      toast({
        title: "Error",
        description: "No se pudo eliminar el script.",
        variant: "destructive",
      });
    },
  });

  const copyToClipboard = (content: string) => {
    navigator.clipboard.writeText(content);
    toast({
      title: "Copiado",
      description: "El script ha sido copiado al portapapeles.",
    });
  };

  const toggleExpand = (id: string) => {
    setExpandedScript(expandedScript === id ? null : id);
  };

  return (
    <div className="p-6 space-y-6 max-w-7xl mx-auto">
      <div>
        <h1 className="text-3xl font-bold text-foreground">Scripts de Ventas</h1>
        <p className="text-muted-foreground mt-1">
          Biblioteca de scripts generados por IA para cada lead
        </p>
      </div>

      {/* Stats Cards */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        <Card>
          <CardContent className="pt-6">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-sm text-muted-foreground">Total Scripts</p>
                <p className="text-3xl font-bold text-primary">
                  {isLoading ? "-" : scripts?.length || 0}
                </p>
              </div>
              <FileText className="w-10 h-10 text-primary/20" />
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardContent className="pt-6">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-sm text-muted-foreground">Leads con Script</p>
                <p className="text-3xl font-bold text-emerald-600">
                  {isLoading
                    ? "-"
                    : new Set(scripts?.map((s) => s.leadId)).size || 0}
                </p>
              </div>
              <User className="w-10 h-10 text-emerald-600/20" />
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardContent className="pt-6">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-sm text-muted-foreground">Generados Hoy</p>
                <p className="text-3xl font-bold text-amber-500">
                  {isLoading
                    ? "-"
                    : scripts?.filter((s) => {
                        const today = new Date();
                        today.setHours(0, 0, 0, 0);
                        return new Date(s.createdAt) >= today;
                      }).length || 0}
                </p>
              </div>
              <Sparkles className="w-10 h-10 text-amber-500/20" />
            </div>
          </CardContent>
        </Card>
      </div>

      {/* Scripts List */}
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <Sparkles className="w-5 h-5 text-primary" />
            Scripts Guardados
          </CardTitle>
        </CardHeader>
        <CardContent>
          {isLoading ? (
            <div className="space-y-4">
              <Skeleton className="h-24" />
              <Skeleton className="h-24" />
              <Skeleton className="h-24" />
            </div>
          ) : scripts && scripts.length > 0 ? (
            <ScrollArea className="h-[600px] pr-4">
              <div className="space-y-4">
                {scripts.map((script) => (
                  <Card
                    key={script.id}
                    className="border border-border hover:border-primary/30 transition-colors"
                  >
                    <CardContent className="pt-4">
                      {/* Header */}
                      <div className="flex items-start justify-between mb-3">
                        <div className="flex items-center gap-3">
                          <div className="w-10 h-10 rounded-full bg-primary/10 flex items-center justify-center">
                            <User className="w-5 h-5 text-primary" />
                          </div>
                          <div>
                            <h3 className="font-semibold text-foreground">
                              {script.leadName}
                            </h3>
                            <div className="flex items-center gap-2 text-xs text-muted-foreground">
                              <Calendar className="w-3 h-3" />
                              {format(new Date(script.createdAt), "d MMM yyyy, HH:mm", {
                                locale: es,
                              })}
                            </div>
                          </div>
                        </div>
                        <div className="flex items-center gap-2">
                          {script.lead && (
                            <Badge
                              variant="secondary"
                              className={
                                (script.lead.aiIntent || 0) > 70
                                  ? "bg-emerald-100 text-emerald-700"
                                  : (script.lead.aiIntent || 0) > 40
                                  ? "bg-amber-100 text-amber-700"
                                  : "bg-red-100 text-red-700"
                              }
                            >
                              {script.lead.aiIntent || 0}% intent
                            </Badge>
                          )}
                          <Button
                            variant="ghost"
                            size="icon"
                            onClick={() => copyToClipboard(script.content)}
                          >
                            <Copy className="w-4 h-4" />
                          </Button>
                          <Button
                            variant="ghost"
                            size="icon"
                            onClick={() => deleteMutation.mutate(script.id)}
                            disabled={deleteMutation.isPending}
                          >
                            <Trash2 className="w-4 h-4 text-destructive" />
                          </Button>
                        </div>
                      </div>

                      {/* Content Preview/Full */}
                      <div
                        className={`bg-muted/50 rounded-lg p-4 text-sm whitespace-pre-wrap ${
                          expandedScript === script.id ? "" : "max-h-32 overflow-hidden"
                        }`}
                      >
                        {script.content}
                      </div>

                      {/* Expand/Collapse */}
                      {script.content.length > 300 && (
                        <Button
                          variant="ghost"
                          size="sm"
                          className="w-full mt-2"
                          onClick={() => toggleExpand(script.id)}
                        >
                          {expandedScript === script.id ? (
                            <>
                              <ChevronUp className="w-4 h-4 mr-1" /> Ver menos
                            </>
                          ) : (
                            <>
                              <ChevronDown className="w-4 h-4 mr-1" /> Ver completo
                            </>
                          )}
                        </Button>
                      )}
                    </CardContent>
                  </Card>
                ))}
              </div>
            </ScrollArea>
          ) : (
            <div className="text-center py-12">
              <FileText className="w-16 h-16 text-muted-foreground mx-auto mb-4" />
              <h3 className="text-lg font-semibold text-foreground mb-2">
                No hay scripts guardados
              </h3>
              <p className="text-muted-foreground">
                Genera scripts desde la sección de Leads haciendo clic en "Generar
                Script" en cualquier lead.
              </p>
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
