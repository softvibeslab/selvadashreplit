import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { BarChart3, TrendingUp } from "lucide-react";

export default function Reports() {
  return (
    <div className="p-6 space-y-6 max-w-7xl mx-auto">
      <div>
        <h1 className="text-3xl font-bold text-foreground">Reportes Financieros</h1>
        <p className="text-muted-foreground mt-1">
          Análisis de ventas y rendimiento del equipo
        </p>
      </div>

      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <BarChart3 className="w-5 h-5 text-primary" />
            Reportes Disponibles
          </CardTitle>
        </CardHeader>
        <CardContent>
          <div className="text-center py-12">
            <TrendingUp className="w-16 h-16 text-muted-foreground mx-auto mb-4" />
            <h3 className="text-lg font-semibold text-foreground mb-2">
              Módulo de Reportes en Desarrollo
            </h3>
            <p className="text-muted-foreground">
              Los reportes financieros detallados estarán disponibles próximamente.
              <br />
              Incluirán análisis de ventas, comisiones, y proyecciones de ingresos.
            </p>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
