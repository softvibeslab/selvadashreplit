import { useQuery } from "@tanstack/react-query";
import { LeadsTable } from "@/components/leads-table";
import { Skeleton } from "@/components/ui/skeleton";
import type { Lead } from "@shared/schema";

export default function Leads() {
  const { data: leads, isLoading } = useQuery<Lead[]>({
    queryKey: ["/api/leads"],
  });

  return (
    <div className="p-6 space-y-6 max-w-7xl mx-auto">
      <div>
        <h1 className="text-3xl font-bold text-foreground">Gestión de Leads</h1>
        <p className="text-muted-foreground mt-1">
          Análisis de prospectos con inteligencia artificial
        </p>
      </div>

      {isLoading ? (
        <Skeleton className="h-[600px]" />
      ) : leads ? (
        <LeadsTable leads={leads} />
      ) : null}
    </div>
  );
}
