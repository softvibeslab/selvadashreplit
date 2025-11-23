// Gamification Point System for Selva Dentro
// Based on the technical specification document

export type ActivityType =
  | "zoom_broker"
  | "zoom_client"
  | "zoom_inmobiliarias"
  | "evento_broker"
  | "visita_fisica_broker"
  | "visita_fisica_cliente"
  | "presentacion_virtual"
  | "apartado"
  | "venta_propia"
  | "venta_compartida";

export const ACTIVITY_POINTS: Record<ActivityType, number> = {
  zoom_broker: 1,
  evento_broker: 1,
  zoom_inmobiliarias: 2,
  zoom_client: 3,
  visita_fisica_broker: 3,
  visita_fisica_cliente: 5,
  presentacion_virtual: 10,
  apartado: 10,
  venta_propia: 10,
  venta_compartida: 5,
};

export const ACTIVITY_LABELS: Record<ActivityType, string> = {
  zoom_broker: "Zoom con Broker",
  evento_broker: "Evento Broker",
  zoom_inmobiliarias: "Zoom Inmobiliarias (+3)",
  zoom_client: "Zoom Cliente Final",
  visita_fisica_broker: "Visita Física Broker",
  visita_fisica_cliente: "Visita Física Cliente",
  presentacion_virtual: "Presentación Virtual",
  apartado: "Apartado",
  venta_propia: "Venta Propia",
  venta_compartida: "Venta Compartida",
};

export function calculatePoints(activityType: ActivityType): number {
  return ACTIVITY_POINTS[activityType] || 0;
}

export function getActivityLabel(activityType: ActivityType): string {
  return ACTIVITY_LABELS[activityType] || activityType;
}

// AI Intent Scoring helpers
export function getIntentColor(intent: number): string {
  if (intent >= 80) return "emerald";
  if (intent >= 50) return "amber";
  return "red";
}

export function getIntentLabel(intent: number): string {
  if (intent >= 80) return "Alta";
  if (intent >= 50) return "Media";
  return "Baja";
}
