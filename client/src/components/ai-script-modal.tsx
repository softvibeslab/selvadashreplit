import { useEffect, useState } from "react";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { ScrollArea } from "@/components/ui/scroll-area";
import { Copy, Sparkles, RefreshCw, Save, Check } from "lucide-react";
import type { Lead } from "@shared/schema";
import { useToast } from "@/hooks/use-toast";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { apiRequest } from "@/lib/queryClient";

interface AiScriptModalProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  lead: Lead | null;
}

export function AiScriptModal({ open, onOpenChange, lead }: AiScriptModalProps) {
  const [script, setScript] = useState<string>("");
  const [isSaved, setIsSaved] = useState(false);
  const { toast } = useToast();
  const queryClient = useQueryClient();

  const generateScriptMutation = useMutation({
    mutationFn: async (leadId: string) => {
      const response = await apiRequest("POST", "/api/leads/generate-script", { leadId });
      return response.script;
    },
    onSuccess: (data) => {
      setScript(data);
      setIsSaved(false);
    },
    onError: () => {
      toast({
        title: "Error",
        description: "No se pudo generar el script. Intenta de nuevo.",
        variant: "destructive",
      });
    },
  });

  const saveScriptMutation = useMutation({
    mutationFn: async () => {
      if (!lead) throw new Error("No lead selected");
      const response = await apiRequest("POST", "/api/scripts", {
        leadId: lead.id,
        leadName: lead.name,
        content: script,
      });
      return response;
    },
    onSuccess: () => {
      setIsSaved(true);
      queryClient.invalidateQueries({ queryKey: ["/api/scripts"] });
      toast({
        title: "Script guardado",
        description: "El script ha sido guardado en tu biblioteca.",
      });
    },
    onError: () => {
      toast({
        title: "Error",
        description: "No se pudo guardar el script.",
        variant: "destructive",
      });
    },
  });

  useEffect(() => {
    if (open && lead) {
      setScript("");
      setIsSaved(false);
      generateScriptMutation.mutate(lead.id);
    }
  }, [open, lead?.id]);

  const handleCopyScript = () => {
    navigator.clipboard.writeText(script);
    toast({
      title: "Copiado",
      description: "El script ha sido copiado al portapapeles.",
    });
  };

  const handleRegenerate = () => {
    if (lead) {
      setIsSaved(false);
      generateScriptMutation.mutate(lead.id);
    }
  };

  const handleSaveScript = () => {
    saveScriptMutation.mutate();
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-2xl max-h-[80vh]" data-testid="ai-script-modal">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <Sparkles className="w-5 h-5 text-primary" />
            Script de Ventas Generado por IA
          </DialogTitle>
          <DialogDescription>
            {lead ? `Script personalizado para: ${lead.name}` : "Generando script..."}
          </DialogDescription>
        </DialogHeader>

        <div className="flex-1 min-h-[400px]">
          {generateScriptMutation.isPending ? (
            <div className="space-y-3">
              <Skeleton className="h-4 w-full" />
              <Skeleton className="h-4 w-5/6" />
              <Skeleton className="h-4 w-4/6" />
              <Skeleton className="h-4 w-full" />
              <Skeleton className="h-4 w-3/4" />
              <Skeleton className="h-4 w-5/6" />
              <Skeleton className="h-4 w-4/6" />
            </div>
          ) : (
            <ScrollArea className="h-[400px] pr-4">
              <div className="prose prose-sm max-w-none">
                <div className="whitespace-pre-wrap text-sm text-foreground leading-relaxed">
                  {script || "No se pudo generar el script."}
                </div>
              </div>
            </ScrollArea>
          )}
        </div>

        <div className="flex items-center justify-end gap-2 pt-4 border-t">
          <Button
            variant="outline"
            onClick={handleRegenerate}
            disabled={generateScriptMutation.isPending}
            data-testid="button-regenerate-script"
          >
            <RefreshCw className="w-4 h-4 mr-2" />
            Regenerar
          </Button>
          <Button
            variant="outline"
            onClick={handleSaveScript}
            disabled={!script || generateScriptMutation.isPending || saveScriptMutation.isPending || isSaved}
            data-testid="button-save-script"
          >
            {isSaved ? (
              <>
                <Check className="w-4 h-4 mr-2" />
                Guardado
              </>
            ) : (
              <>
                <Save className="w-4 h-4 mr-2" />
                Guardar
              </>
            )}
          </Button>
          <Button
            onClick={handleCopyScript}
            disabled={!script || generateScriptMutation.isPending}
            data-testid="button-copy-script"
          >
            <Copy className="w-4 h-4 mr-2" />
            Copiar Script
          </Button>
        </div>
      </DialogContent>
    </Dialog>
  );
}
