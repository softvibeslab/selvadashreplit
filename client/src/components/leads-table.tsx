import { useState } from "react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Progress } from "@/components/ui/progress";
import { Users, FileText, ExternalLink } from "lucide-react";
import type { Lead } from "@shared/schema";
import { getIntentColor, getIntentLabel } from "@/lib/gamification";
import { AiScriptModal } from "./ai-script-modal";

interface LeadsTableProps {
  leads: Lead[];
}

const SOURCE_COLORS: Record<string, string> = {
  facebook: "bg-blue-100 text-blue-800 dark:bg-blue-900 dark:text-blue-100",
  google: "bg-red-100 text-red-800 dark:bg-red-900 dark:text-red-100",
  website: "bg-primary/10 text-primary",
  referral: "bg-accent/10 text-accent-foreground",
};

const STATUS_COLORS: Record<string, string> = {
  new: "bg-blue-100 text-blue-800 dark:bg-blue-900 dark:text-blue-100",
  qualified: "bg-primary/10 text-primary",
  contacted: "bg-amber-100 text-amber-800 dark:bg-amber-900 dark:text-amber-100",
  booked: "bg-accent/10 text-accent-foreground",
  closed: "bg-emerald-100 text-emerald-800 dark:bg-emerald-900 dark:text-emerald-100",
  lost: "bg-muted text-muted-foreground",
};

export function LeadsTable({ leads }: LeadsTableProps) {
  const [selectedLead, setSelectedLead] = useState<Lead | null>(null);
  const [scriptModalOpen, setScriptModalOpen] = useState(false);

  const handleViewScript = (lead: Lead) => {
    setSelectedLead(lead);
    setScriptModalOpen(true);
  };

  return (
    <>
      <Card data-testid="leads-table">
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <Users className="w-5 h-5 text-primary" />
            Gestión de Leads con IA
          </CardTitle>
        </CardHeader>
        <CardContent>
          <div className="overflow-x-auto">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Nombre</TableHead>
                  <TableHead>Fuente</TableHead>
                  <TableHead>Estado</TableHead>
                  <TableHead>Presupuesto</TableHead>
                  <TableHead>Intención IA</TableHead>
                  <TableHead className="text-right">Acciones</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {leads.length === 0 ? (
                  <TableRow>
                    <TableCell colSpan={6} className="text-center py-8 text-muted-foreground">
                      No hay leads disponibles
                    </TableCell>
                  </TableRow>
                ) : (
                  leads.map((lead) => {
                    const intentValue = lead.aiIntent || 0;
                    const intentColor = getIntentColor(intentValue);
                    const intentLabel = getIntentLabel(intentValue);

                    return (
                      <TableRow key={lead.id} data-testid={`lead-row-${lead.id}`}>
                        <TableCell className="font-medium">
                          <div>
                            <p className="text-foreground">{lead.name}</p>
                            {lead.email && (
                              <p className="text-xs text-muted-foreground">{lead.email}</p>
                            )}
                          </div>
                        </TableCell>
                        <TableCell>
                          <Badge 
                            variant="secondary"
                            className={SOURCE_COLORS[lead.source.toLowerCase()] || ""}
                          >
                            {lead.source}
                          </Badge>
                        </TableCell>
                        <TableCell>
                          <Badge 
                            variant="secondary"
                            className={STATUS_COLORS[lead.status.toLowerCase()] || ""}
                          >
                            {lead.status}
                          </Badge>
                        </TableCell>
                        <TableCell>
                          {lead.budget ? (
                            <span className="text-foreground font-medium">
                              ${lead.budget.toLocaleString()}
                            </span>
                          ) : (
                            <span className="text-muted-foreground">-</span>
                          )}
                        </TableCell>
                        <TableCell>
                          <div className="w-full max-w-[200px]" data-testid={`intent-${lead.id}`}>
                            <div className="flex items-center justify-between mb-1">
                              <span className="text-xs font-medium text-foreground">
                                {intentLabel}
                              </span>
                              <span className="text-xs font-semibold text-foreground">
                                {Math.round(intentValue)}%
                              </span>
                            </div>
                            <Progress
                              value={intentValue}
                              className={`h-2 [&>div]:bg-${intentColor}-500`}
                            />
                          </div>
                        </TableCell>
                        <TableCell className="text-right">
                          <div className="flex items-center justify-end gap-2">
                            <Button
                              size="sm"
                              variant="outline"
                              onClick={() => handleViewScript(lead)}
                              data-testid={`button-view-script-${lead.id}`}
                            >
                              <FileText className="w-4 h-4 mr-1" />
                              <span className="hidden sm:inline">Ver Script</span>
                            </Button>
                          </div>
                        </TableCell>
                      </TableRow>
                    );
                  })
                )}
              </TableBody>
            </Table>
          </div>
        </CardContent>
      </Card>

      <AiScriptModal
        open={scriptModalOpen}
        onOpenChange={setScriptModalOpen}
        lead={selectedLead}
      />
    </>
  );
}
