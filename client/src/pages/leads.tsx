import { useState, useMemo } from "react";
import { useQuery } from "@tanstack/react-query";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Skeleton } from "@/components/ui/skeleton";
import { Badge } from "@/components/ui/badge";
import { LeadCard } from "@/components/lead-card";
import { LeadDetailModal } from "@/components/lead-detail-modal";
import { AiScriptModal } from "@/components/ai-script-modal";
import { DateRangePicker } from "@/components/date-range-picker";
import { useDateStore } from "@/lib/date-store";
import { 
  Users, 
  LayoutGrid, 
  List, 
  Filter,
  RefreshCw
} from "lucide-react";
import type { Lead, Broker } from "@shared/schema";
import { queryClient } from "@/lib/queryClient";

type LeadWithBroker = Lead & { broker?: Broker | null };

const PIPELINE_STAGES = [
  { value: "all", label: "Todos los estados" },
  { value: "new", label: "Nuevo" },
  { value: "contacted", label: "Contactado" },
  { value: "qualified", label: "Calificado" },
  { value: "proposal", label: "Propuesta" },
  { value: "negotiation", label: "Negociación" },
  { value: "won", label: "Ganado" },
  { value: "lost", label: "Perdido" },
];

export default function Leads() {
  const { dateRange } = useDateStore();
  const [selectedBrokerId, setSelectedBrokerId] = useState<string>("all");
  const [selectedPipeline, setSelectedPipeline] = useState<string>("all");
  const [viewMode, setViewMode] = useState<"grid" | "list">("grid");
  const [selectedLead, setSelectedLead] = useState<LeadWithBroker | null>(null);
  const [detailModalOpen, setDetailModalOpen] = useState(false);
  const [scriptModalOpen, setScriptModalOpen] = useState(false);

  const buildQueryParams = () => {
    const params = new URLSearchParams();
    if (dateRange.startDate) {
      params.set("startDate", dateRange.startDate.toISOString());
    }
    if (dateRange.endDate) {
      params.set("endDate", dateRange.endDate.toISOString());
    }
    if (selectedBrokerId && selectedBrokerId !== "all") {
      params.set("brokerId", selectedBrokerId);
    }
    if (selectedPipeline && selectedPipeline !== "all") {
      params.set("pipelineStage", selectedPipeline);
    }
    return params.toString();
  };

  const queryParams = buildQueryParams();
  const queryUrl = `/api/leads${queryParams ? `?${queryParams}` : ""}`;

  const { data: leads, isLoading, refetch } = useQuery<LeadWithBroker[]>({
    queryKey: ["/api/leads", dateRange.startDate?.toISOString(), dateRange.endDate?.toISOString(), selectedBrokerId, selectedPipeline],
    queryFn: async () => {
      const res = await fetch(queryUrl, { credentials: "include" });
      if (!res.ok) throw new Error("Failed to fetch leads");
      return res.json();
    },
  });

  const { data: brokers } = useQuery<Broker[]>({
    queryKey: ["/api/brokers"],
  });

  const handleViewDetails = (lead: LeadWithBroker) => {
    setSelectedLead(lead);
    setDetailModalOpen(true);
  };

  const handleViewScript = (lead: LeadWithBroker) => {
    setSelectedLead(lead);
    setScriptModalOpen(true);
  };

  const handleRefresh = () => {
    queryClient.invalidateQueries({ queryKey: ["/api/leads"] });
    refetch();
  };

  const stats = useMemo(() => {
    if (!leads) return { total: 0, qualified: 0, highIntent: 0 };
    return {
      total: leads.length,
      qualified: leads.filter(l => l.pipelineStage === "qualified" || l.status === "qualified").length,
      highIntent: leads.filter(l => (l.aiIntent || 0) >= 70).length,
    };
  }, [leads]);

  return (
    <div className="p-6 space-y-6 max-w-7xl mx-auto">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="text-3xl font-bold text-foreground flex items-center gap-2">
            <Users className="h-8 w-8 text-primary" />
            Gestión de Leads
          </h1>
          <p className="text-muted-foreground mt-1">
            Análisis de prospectos con inteligencia artificial
          </p>
        </div>

        <div className="flex items-center gap-2">
          <DateRangePicker />
          <Button
            variant="outline"
            size="icon"
            onClick={handleRefresh}
            data-testid="button-refresh-leads"
          >
            <RefreshCw className="h-4 w-4" />
          </Button>
        </div>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <Card>
          <CardContent className="pt-4 pb-4">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-sm text-muted-foreground">Total Leads</p>
                <p className="text-2xl font-bold text-foreground">{stats.total}</p>
              </div>
              <Users className="h-8 w-8 text-primary/50" />
            </div>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="pt-4 pb-4">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-sm text-muted-foreground">Calificados</p>
                <p className="text-2xl font-bold text-foreground">{stats.qualified}</p>
              </div>
              <Badge variant="secondary" className="bg-primary/10 text-primary">
                {stats.total > 0 ? Math.round((stats.qualified / stats.total) * 100) : 0}%
              </Badge>
            </div>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="pt-4 pb-4">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-sm text-muted-foreground">Alta Intención</p>
                <p className="text-2xl font-bold text-emerald-600">{stats.highIntent}</p>
              </div>
              <Badge variant="secondary" className="bg-emerald-100 text-emerald-800 dark:bg-emerald-900/30 dark:text-emerald-300">
                70%+
              </Badge>
            </div>
          </CardContent>
        </Card>
      </div>

      <Card>
        <CardContent className="pt-4 pb-4">
          <div className="flex flex-col sm:flex-row sm:items-center gap-4">
            <div className="flex items-center gap-2 text-muted-foreground">
              <Filter className="h-4 w-4" />
              <span className="text-sm font-medium">Filtros:</span>
            </div>

            <div className="flex flex-wrap items-center gap-3 flex-1">
              <Select 
                value={selectedBrokerId} 
                onValueChange={setSelectedBrokerId}
              >
                <SelectTrigger className="w-[180px]" data-testid="select-broker">
                  <SelectValue placeholder="Broker" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="all">Todos los brokers</SelectItem>
                  {brokers?.map((broker) => (
                    <SelectItem key={broker.id} value={broker.id}>
                      {broker.name}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>

              <Select 
                value={selectedPipeline} 
                onValueChange={setSelectedPipeline}
              >
                <SelectTrigger className="w-[180px]" data-testid="select-pipeline">
                  <SelectValue placeholder="Pipeline" />
                </SelectTrigger>
                <SelectContent>
                  {PIPELINE_STAGES.map((stage) => (
                    <SelectItem key={stage.value} value={stage.value}>
                      {stage.label}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>

            <div className="flex items-center gap-1 border rounded-md p-1">
              <Button
                size="icon"
                variant={viewMode === "grid" ? "default" : "ghost"}
                className="h-8 w-8"
                onClick={() => setViewMode("grid")}
                data-testid="button-view-grid"
              >
                <LayoutGrid className="h-4 w-4" />
              </Button>
              <Button
                size="icon"
                variant={viewMode === "list" ? "default" : "ghost"}
                className="h-8 w-8"
                onClick={() => setViewMode("list")}
                data-testid="button-view-list"
              >
                <List className="h-4 w-4" />
              </Button>
            </div>
          </div>
        </CardContent>
      </Card>

      {isLoading ? (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {[...Array(6)].map((_, i) => (
            <Skeleton key={i} className="h-[280px]" />
          ))}
        </div>
      ) : leads && leads.length > 0 ? (
        <div className={
          viewMode === "grid" 
            ? "grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4" 
            : "space-y-3"
        }>
          {leads.map((lead) => (
            <LeadCard
              key={lead.id}
              lead={lead}
              onViewDetails={handleViewDetails}
              onViewScript={handleViewScript}
            />
          ))}
        </div>
      ) : (
        <Card>
          <CardContent className="py-12 text-center">
            <Users className="h-12 w-12 text-muted-foreground mx-auto mb-4" />
            <h3 className="text-lg font-semibold text-foreground mb-1">
              No se encontraron leads
            </h3>
            <p className="text-muted-foreground">
              Intenta ajustar los filtros o sincronizar con GHL
            </p>
          </CardContent>
        </Card>
      )}

      <LeadDetailModal
        open={detailModalOpen}
        onOpenChange={setDetailModalOpen}
        lead={selectedLead}
      />

      <AiScriptModal
        open={scriptModalOpen}
        onOpenChange={setScriptModalOpen}
        lead={selectedLead}
      />
    </div>
  );
}
