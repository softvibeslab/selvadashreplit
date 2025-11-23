import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { PieChart, Pie, Cell, ResponsiveContainer, Legend, Tooltip } from "recharts";
import { PieChart as PieChartIcon } from "lucide-react";
import type { PointsBreakdown } from "@shared/schema";

interface PointsBreakdownProps {
  breakdown: PointsBreakdown;
}

const COLORS = {
  presentaciones: "hsl(var(--chart-1))",
  apartados: "hsl(var(--chart-2))",
  ventas: "hsl(var(--primary))",
};

export function PointsBreakdownChart({ breakdown }: PointsBreakdownProps) {
  const data = [
    { name: "Presentaciones", value: breakdown.presentations, color: COLORS.presentaciones },
    { name: "Apartados", value: breakdown.apartados, color: COLORS.apartados },
    { name: "Ventas", value: breakdown.ventas, color: COLORS.ventas },
  ].filter(item => item.value > 0);

  return (
    <Card data-testid="points-breakdown">
      <CardHeader>
        <CardTitle className="flex items-center gap-2">
          <PieChartIcon className="w-5 h-5 text-primary" />
          Desglose de Puntuación
        </CardTitle>
      </CardHeader>
      <CardContent>
        {data.length === 0 ? (
          <p className="text-sm text-muted-foreground text-center py-8">
            No hay datos para mostrar
          </p>
        ) : (
          <ResponsiveContainer width="100%" height={300}>
            <PieChart>
              <Pie
                data={data}
                cx="50%"
                cy="50%"
                innerRadius={60}
                outerRadius={90}
                paddingAngle={5}
                dataKey="value"
                label={({ name, value }) => `${name}: ${value}`}
              >
                {data.map((entry, index) => (
                  <Cell key={`cell-${index}`} fill={entry.color} />
                ))}
              </Pie>
              <Tooltip 
                contentStyle={{
                  backgroundColor: "hsl(var(--card))",
                  border: "1px solid hsl(var(--border))",
                  borderRadius: "8px",
                }}
              />
              <Legend 
                verticalAlign="bottom"
                height={36}
                iconType="circle"
              />
            </PieChart>
          </ResponsiveContainer>
        )}
      </CardContent>
    </Card>
  );
}
