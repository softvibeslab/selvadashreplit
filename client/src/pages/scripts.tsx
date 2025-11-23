import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { FileText, Sparkles } from "lucide-react";

export default function Scripts() {
  return (
    <div className="p-6 space-y-6 max-w-7xl mx-auto">
      <div>
        <h1 className="text-3xl font-bold text-foreground">Scripts de Ventas</h1>
        <p className="text-muted-foreground mt-1">
          Biblioteca de scripts generados por IA
        </p>
      </div>

      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <Sparkles className="w-5 h-5 text-primary" />
            Scripts Disponibles
          </CardTitle>
        </CardHeader>
        <CardContent>
          <div className="text-center py-12">
            <FileText className="w-16 h-16 text-muted-foreground mx-auto mb-4" />
            <h3 className="text-lg font-semibold text-foreground mb-2">
              Próximamente
            </h3>
            <p className="text-muted-foreground">
              La biblioteca de scripts estará disponible pronto.
              <br />
              Por ahora, puedes generar scripts desde la sección de Leads.
            </p>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
