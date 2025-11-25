/**
 * Selva Dentro - Sistema de Gamificación de Puntos
 * 
 * Configuración centralizada del sistema de puntos para el leaderboard de brokers.
 * Basado en la documentación oficial de "Análisis y Wiki de Dashboard".
 * 
 * Categorías:
 * - Interacción Remota: Actividades virtuales con menor impacto
 * - Interacción Física: Actividades presenciales con alto impacto
 * - Compromiso: Reservas monetarias
 * - Cierre: Ventas completadas
 */

export interface ActivityTypeConfig {
  key: string;
  label: string;
  labelEs: string;
  points: number;
  category: "remote" | "physical" | "commitment" | "close";
  categoryLabel: string;
  description: string;
  ghlEventType?: string; // Mapping to GHL calendar event types
}

/**
 * Tabla de Valores de Puntos por Actividad (según documentación oficial)
 * 
 * Lógica estratégica:
 * - Penalización implícita del trabajo de escritorio (valores bajos)
 * - Premio al trabajo de campo (valores altos)
 * - Enfoque en resultados (apartados y ventas con máximo valor)
 */
export const ACTIVITY_TYPES: Record<string, ActivityTypeConfig> = {
  // === INTERACCIÓN REMOTA ===
  zoom_broker: {
    key: "zoom_broker",
    label: "Zoom with Broker",
    labelEs: "Zoom con Broker",
    points: 1,
    category: "remote",
    categoryLabel: "Interacción Remota",
    description: "Barrera baja, networking con baja probabilidad de conversión inmediata",
    ghlEventType: "zoom_broker",
  },
  eventos_broker: {
    key: "eventos_broker",
    label: "Broker Events",
    labelEs: "Eventos Broker",
    points: 1,
    category: "remote",
    categoryLabel: "Interacción Remota",
    description: "Asistencia pasiva, poco esfuerzo individual",
    ghlEventType: "broker_event",
  },
  zoom_inmobiliarias: {
    key: "zoom_inmobiliarias",
    label: "Zoom with Real Estate Agencies (+3)",
    labelEs: "Zoom con Inmobiliarias (+3)",
    points: 2,
    category: "remote",
    categoryLabel: "Interacción Remota",
    description: "Presentación a equipo aliado, mayor preparación requerida",
    ghlEventType: "zoom_agency",
  },
  zoom_cliente: {
    key: "zoom_cliente",
    label: "Zoom with Final Client",
    labelEs: "Zoom con Cliente Final",
    points: 3,
    category: "remote",
    categoryLabel: "Interacción Remota",
    description: "Contacto directo con tomador de decisiones, alta prioridad",
    ghlEventType: "zoom_client",
  },

  // === INTERACCIÓN FÍSICA ===
  fisica_broker: {
    key: "fisica_broker",
    label: "Physical Visit with Broker",
    labelEs: "Física con Broker",
    points: 3,
    category: "physical",
    categoryLabel: "Interacción Física",
    description: "Esfuerzo logístico, construye relaciones B2B",
    ghlEventType: "visit_broker",
  },
  fisica_inmobiliarias: {
    key: "fisica_inmobiliarias",
    label: "Physical Visit with Real Estate Agencies (+3)",
    labelEs: "Física con Inmobiliarias (+3)",
    points: 4,
    category: "physical",
    categoryLabel: "Interacción Física",
    description: "Presentación de alto nivel, potencial de leads futuros",
    ghlEventType: "visit_agency",
  },
  fisica_cliente: {
    key: "fisica_cliente",
    label: "Physical Visit with Final Client",
    labelEs: "Física con Cliente Final",
    points: 5,
    category: "physical",
    categoryLabel: "Interacción Física",
    description: "Actividad de máximo valor no-cierre, aumenta probabilidad de cierre al experimentar el entorno",
    ghlEventType: "visit_client",
  },

  // === COMPROMISO ===
  apartado: {
    key: "apartado",
    label: "Reservation (Apartado)",
    labelEs: "Apartado",
    points: 10,
    category: "commitment",
    categoryLabel: "Compromiso",
    description: "Reserva monetaria, primer paso real hacia la venta",
    ghlEventType: "reservation",
  },

  // === CIERRE ===
  venta_compartida: {
    key: "venta_compartida",
    label: "Shared Sale (Alliance/Broker)",
    labelEs: "Venta Alianza/Broker",
    points: 5,
    category: "close",
    categoryLabel: "Cierre",
    description: "Venta compartida, menor margen para la empresa",
    ghlEventType: "sale_shared",
  },
  venta_propia: {
    key: "venta_propia",
    label: "Own Sale",
    labelEs: "Venta Propia",
    points: 10,
    category: "close",
    categoryLabel: "Cierre",
    description: "Cierre directo, maximiza ingresos de la empresa",
    ghlEventType: "sale_own",
  },
};

/**
 * Obtener puntos para un tipo de actividad
 */
export function getPointsForActivity(activityType: string): number {
  const config = ACTIVITY_TYPES[activityType];
  if (!config) {
    console.warn(`[Points Config] Unknown activity type: ${activityType}`);
    return 0;
  }
  return config.points;
}

/**
 * Obtener configuración de actividad
 */
export function getActivityConfig(activityType: string): ActivityTypeConfig | undefined {
  return ACTIVITY_TYPES[activityType];
}

/**
 * Obtener todas las actividades por categoría
 */
export function getActivitiesByCategory(category: ActivityTypeConfig["category"]): ActivityTypeConfig[] {
  return Object.values(ACTIVITY_TYPES).filter(a => a.category === category);
}

/**
 * Calcular puntos totales de una lista de actividades
 */
export function calculateTotalPoints(activities: Array<{ activityType: string; pointsAwarded?: number }>): number {
  return activities.reduce((total, activity) => {
    // Si ya tiene puntos asignados, usarlos; si no, calcular
    const points = activity.pointsAwarded ?? getPointsForActivity(activity.activityType);
    return total + points;
  }, 0);
}

/**
 * Desglose de puntos por categoría
 */
export interface PointsBreakdownByCategory {
  remote: { count: number; points: number; activities: string[] };
  physical: { count: number; points: number; activities: string[] };
  commitment: { count: number; points: number; activities: string[] };
  close: { count: number; points: number; activities: string[] };
  total: number;
}

export function calculatePointsBreakdown(
  activities: Array<{ activityType: string; pointsAwarded?: number }>
): PointsBreakdownByCategory {
  const breakdown: PointsBreakdownByCategory = {
    remote: { count: 0, points: 0, activities: [] },
    physical: { count: 0, points: 0, activities: [] },
    commitment: { count: 0, points: 0, activities: [] },
    close: { count: 0, points: 0, activities: [] },
    total: 0,
  };

  for (const activity of activities) {
    const config = ACTIVITY_TYPES[activity.activityType];
    if (!config) {
      console.warn(`[Points Breakdown] Unknown activity: ${activity.activityType}`);
      continue;
    }

    const points = activity.pointsAwarded ?? config.points;
    const category = breakdown[config.category];
    category.count++;
    category.points += points;
    if (!category.activities.includes(config.labelEs)) {
      category.activities.push(config.labelEs);
    }
    breakdown.total += points;
  }

  return breakdown;
}

/**
 * Desglose detallado por tipo de actividad
 */
export interface ActivityTypeBreakdown {
  type: string;
  label: string;
  category: string;
  count: number;
  pointsPerUnit: number;
  totalPoints: number;
}

export function calculateDetailedBreakdown(
  activities: Array<{ activityType: string; pointsAwarded?: number }>
): ActivityTypeBreakdown[] {
  const counts: Record<string, number> = {};

  for (const activity of activities) {
    counts[activity.activityType] = (counts[activity.activityType] || 0) + 1;
  }

  return Object.entries(counts)
    .map(([type, count]) => {
      const config = ACTIVITY_TYPES[type];
      if (!config) {
        return {
          type,
          label: type,
          category: "Desconocido",
          count,
          pointsPerUnit: 0,
          totalPoints: 0,
        };
      }
      return {
        type,
        label: config.labelEs,
        category: config.categoryLabel,
        count,
        pointsPerUnit: config.points,
        totalPoints: count * config.points,
      };
    })
    .sort((a, b) => b.totalPoints - a.totalPoints);
}

/**
 * Lista de todos los tipos de actividad válidos
 */
export const VALID_ACTIVITY_TYPES = Object.keys(ACTIVITY_TYPES);

/**
 * Validar si un tipo de actividad es válido
 */
export function isValidActivityType(type: string): boolean {
  return type in ACTIVITY_TYPES;
}

/**
 * Mapeo de tipos legacy a tipos nuevos (para migración de datos)
 */
export const LEGACY_TYPE_MAPPING: Record<string, string> = {
  // Tipos antiguos en el código
  "zoom_client": "zoom_cliente",
  "visita_fisica_cliente": "fisica_cliente",
  "presentacion_virtual": "zoom_inmobiliarias", // Reclasificado como zoom con inmobiliarias
  "visita_fisica_broker": "fisica_broker",
  // Mantener tipos ya correctos
  "zoom_broker": "zoom_broker",
  "zoom_cliente": "zoom_cliente",
  "zoom_inmobiliarias": "zoom_inmobiliarias",
  "fisica_broker": "fisica_broker",
  "fisica_cliente": "fisica_cliente",
  "fisica_inmobiliarias": "fisica_inmobiliarias",
  "apartado": "apartado",
  "venta_compartida": "venta_compartida",
  "venta_propia": "venta_propia",
  "eventos_broker": "eventos_broker",
};

/**
 * Normalizar tipo de actividad (convierte legacy a nuevo)
 */
export function normalizeActivityType(type: string): string {
  return LEGACY_TYPE_MAPPING[type] || type;
}
