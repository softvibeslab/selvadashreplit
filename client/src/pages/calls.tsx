import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Phone, Headphones } from "lucide-react";
import { Badge } from "@/components/ui/badge";

export default function Calls() {
  return (
    <div className="p-6 space-y-6 max-w-7xl mx-auto">
      <div>
        <h1 className="text-3xl font-bold text-foreground">Llamadas VAPI</h1>
        <p className="text-muted-foreground mt-1">
          Gestión de llamadas automatizadas con IA
        </p>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
        <Card>
          <CardHeader>
            <CardTitle className="text-base">Estado del Sistema</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="flex items-center gap-2">
              <div className="w-2 h-2 rounded-full bg-primary animate-pulse" />
              <span className="text-sm text-muted-foreground">Vapi Conectado</span>
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle className="text-base">Llamadas Hoy</CardTitle>
          </CardHeader>
          <CardContent>
            <p className="text-3xl font-bold text-foreground">0</p>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle className="text-base">Duración Promedio</CardTitle>
          </CardHeader>
          <CardContent>
            <p className="text-3xl font-bold text-foreground">0m</p>
          </CardContent>
        </Card>
      </div>

      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <Headphones className="w-5 h-5 text-primary" />
            Integración Vapi AI
          </CardTitle>
        </CardHeader>
        <CardContent>
          <div className="text-center py-12">
            <Phone className="w-16 h-16 text-muted-foreground mx-auto mb-4" />
            <h3 className="text-lg font-semibold text-foreground mb-2">
              Softphone en Desarrollo
            </h3>
            <p className="text-muted-foreground mb-4">
              La interfaz de llamadas con Vapi AI estará disponible próximamente.
              <br />
              Incluirá análisis de sentimiento en tiempo real y transcripción automática.
            </p>
            <Badge variant="secondary" className="bg-primary/10 text-primary">
              Próximamente
            </Badge>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
