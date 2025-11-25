import { Card, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Avatar, AvatarFallback } from "@/components/ui/avatar";
import { 
  Mail, 
  Phone, 
  DollarSign, 
  MessageSquare, 
  Calendar, 
  FileText,
  TrendingUp
} from "lucide-react";
import { SiWhatsapp } from "react-icons/si";
import type { Lead, Broker } from "@shared/schema";
import { format } from "date-fns";
import { es } from "date-fns/locale";

interface LeadCardProps {
  lead: Lead & { broker?: Broker | null };
  onViewDetails: (lead: Lead) => void;
  onViewScript: (lead: Lead) => void;
}

const SOURCE_STYLES: Record<string, string> = {
  facebook: "bg-blue-100 text-blue-800 dark:bg-blue-900/50 dark:text-blue-200",
  google: "bg-red-100 text-red-800 dark:bg-red-900/50 dark:text-red-200",
  website: "bg-purple-100 text-purple-800 dark:bg-purple-900/50 dark:text-purple-200",
  referral: "bg-amber-100 text-amber-800 dark:bg-amber-900/50 dark:text-amber-200",
};

const STATUS_STYLES: Record<string, { bg: string; text: string; label: string }> = {
  new: { bg: "bg-blue-500", text: "text-white", label: "nuevo" },
  qualified: { bg: "bg-primary", text: "text-white", label: "calificado" },
  contacted: { bg: "bg-amber-500", text: "text-white", label: "contactado" },
  proposal: { bg: "bg-violet-500", text: "text-white", label: "propuesta" },
  negotiation: { bg: "bg-orange-500", text: "text-white", label: "negociación" },
  won: { bg: "bg-emerald-500", text: "text-white", label: "ganado" },
  lost: { bg: "bg-slate-400", text: "text-white", label: "perdido" },
};

function getIntentColorClass(intent: number): string {
  if (intent >= 70) return "text-emerald-600 dark:text-emerald-400";
  if (intent >= 40) return "text-amber-600 dark:text-amber-400";
  return "text-red-500 dark:text-red-400";
}

function getIntentBgClass(intent: number): string {
  if (intent >= 70) return "bg-emerald-100 dark:bg-emerald-900/30";
  if (intent >= 40) return "bg-amber-100 dark:bg-amber-900/30";
  return "bg-red-100 dark:bg-red-900/30";
}

export function LeadCard({ lead, onViewDetails, onViewScript }: LeadCardProps) {
  const intentValue = lead.aiIntent || 0;
  const statusStyle = STATUS_STYLES[lead.pipelineStage || lead.status] || STATUS_STYLES.new;
  const sourceStyle = SOURCE_STYLES[lead.source.toLowerCase()] || "bg-muted text-muted-foreground";
  
  const whatsappNumber = lead.phone?.replace(/[^0-9]/g, "") || "";
  const whatsappLink = `https://wa.me/${whatsappNumber}`;
  
  const interests = Array.isArray(lead.interests) ? (lead.interests as string[]) : [];

  return (
    <Card 
      className="hover-elevate cursor-pointer transition-all"
      onClick={() => onViewDetails(lead)}
      data-testid={`lead-card-${lead.id}`}
    >
      <CardContent className="p-4 space-y-3">
        <div className="flex items-start justify-between gap-2">
          <div className="flex items-center gap-3">
            <Avatar className="h-10 w-10 border-2 border-primary/20">
              <AvatarFallback className="bg-primary/10 text-primary font-semibold">
                {lead.name.split(" ").map(n => n[0]).join("").slice(0, 2)}
              </AvatarFallback>
            </Avatar>
            <div className="min-w-0">
              <h3 className="font-semibold text-foreground truncate">{lead.name}</h3>
              <Badge variant="secondary" className={`text-xs ${sourceStyle}`}>
                {lead.source}
              </Badge>
            </div>
          </div>
          
          <Badge 
            className={`${statusStyle.bg} ${statusStyle.text} text-xs shrink-0`}
          >
            {statusStyle.label}
          </Badge>
        </div>

        <div className="space-y-1.5 text-sm">
          {lead.email && (
            <div className="flex items-center gap-2 text-muted-foreground">
              <Mail className="h-3.5 w-3.5 shrink-0" />
              <span className="truncate">{lead.email}</span>
            </div>
          )}
          {lead.phone && (
            <div className="flex items-center gap-2 text-muted-foreground">
              <Phone className="h-3.5 w-3.5 shrink-0" />
              <span>{lead.phone}</span>
            </div>
          )}
          {lead.budget && (
            <div className="flex items-center gap-2 text-muted-foreground">
              <DollarSign className="h-3.5 w-3.5 shrink-0" />
              <span className="font-medium text-foreground">
                ${lead.budget.toLocaleString()} MXN
              </span>
            </div>
          )}
        </div>

        <div className="flex items-center justify-between pt-2 border-t border-border/50">
          <div className="flex items-center gap-2">
            <span className="text-xs text-muted-foreground">Análisis IA</span>
            <div className={`flex items-center gap-1 px-2 py-0.5 rounded-full ${getIntentBgClass(intentValue)}`}>
              <TrendingUp className={`h-3 w-3 ${getIntentColorClass(intentValue)}`} />
              <span className={`text-xs font-semibold ${getIntentColorClass(intentValue)}`}>
                {Math.round(intentValue)}% intención
              </span>
            </div>
          </div>
        </div>

        {lead.aiRecommendation && (
          <p className="text-xs text-muted-foreground bg-muted/50 px-2 py-1 rounded">
            {lead.aiRecommendation}
          </p>
        )}

        {lead.nextActionDate && (
          <div className="bg-accent/5 border border-accent/20 rounded-md p-2">
            <p className="text-xs font-medium text-foreground">Próxima acción:</p>
            <p className="text-xs text-muted-foreground">
              {lead.nextActionDescription || "Seguimiento programado"}
            </p>
            <p className="text-xs text-muted-foreground">
              {format(new Date(lead.nextActionDate), "d 'de' MMMM, HH:mm", { locale: es })}
            </p>
          </div>
        )}

        <div className="flex items-center justify-between pt-2 border-t border-border/50">
          <div className="flex items-center gap-1">
            <Button
              size="icon"
              variant="ghost"
              className="h-8 w-8"
              onClick={(e) => {
                e.stopPropagation();
                if (lead.phone) window.open(`tel:${lead.phone}`, "_self");
              }}
              disabled={!lead.phone}
              data-testid={`button-call-${lead.id}`}
            >
              <Phone className="h-4 w-4" />
            </Button>
            <Button
              size="icon"
              variant="ghost"
              className="h-8 w-8"
              onClick={(e) => {
                e.stopPropagation();
                if (lead.email) window.open(`mailto:${lead.email}`, "_blank");
              }}
              disabled={!lead.email}
              data-testid={`button-email-${lead.id}`}
            >
              <Mail className="h-4 w-4" />
            </Button>
            <Button
              size="icon"
              variant="ghost"
              className="h-8 w-8 text-green-600"
              onClick={(e) => {
                e.stopPropagation();
                if (whatsappNumber) window.open(whatsappLink, "_blank");
              }}
              disabled={!whatsappNumber}
              data-testid={`button-whatsapp-${lead.id}`}
            >
              <SiWhatsapp className="h-4 w-4" />
            </Button>
            <Button
              size="icon"
              variant="ghost"
              className="h-8 w-8"
              onClick={(e) => e.stopPropagation()}
              data-testid={`button-calendar-${lead.id}`}
            >
              <Calendar className="h-4 w-4" />
            </Button>
          </div>
          
          <Button
            size="sm"
            variant="default"
            onClick={(e) => {
              e.stopPropagation();
              onViewScript(lead);
            }}
            data-testid={`button-script-${lead.id}`}
          >
            Ver Script
          </Button>
        </div>
      </CardContent>
    </Card>
  );
}
