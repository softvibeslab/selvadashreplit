import { sql } from "drizzle-orm";
import { pgTable, text, varchar, integer, timestamp, real, jsonb } from "drizzle-orm/pg-core";
import { createInsertSchema } from "drizzle-zod";
import { z } from "zod";

// User Schema - Authentication and role management
export const users = pgTable("users", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  email: text("email").notNull().unique(),
  name: text("name").notNull(),
  role: text("role").notNull().default("broker"), // "admin" | "broker"
  brokerId: varchar("broker_id"), // Reference to broker profile, null for admins
  ghlId: text("ghl_id"), // GoHighLevel contact ID
  ghlType: text("ghl_type"), // GHL account type
  createdAt: timestamp("created_at").notNull().default(sql`now()`),
});

export const insertUserSchema = createInsertSchema(users).omit({ id: true, createdAt: true }).extend({
  email: z.string().email(),
  name: z.string().min(1),
  role: z.enum(["admin", "broker"]),
});
export type InsertUser = z.infer<typeof insertUserSchema>;
export type User = typeof users.$inferSelect;

// Broker Schema - Represents sales agents
export const brokers = pgTable("brokers", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  name: text("name").notNull(),
  email: text("email"),
  avatarUrl: text("avatar_url"),
  status: text("status").notNull().default("active"),
  monthlyGoalPoints: integer("monthly_goal_points").notNull().default(270),
  ghlId: text("ghl_id"),
  ghlType: text("ghl_type"),
});

export const insertBrokerSchema = createInsertSchema(brokers).omit({ id: true });
export type InsertBroker = z.infer<typeof insertBrokerSchema>;
export type Broker = typeof brokers.$inferSelect;

// Activity Log Schema - Tracks gamification points
export const activities = pgTable("activities", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  brokerId: varchar("broker_id").notNull(),
  activityType: text("activity_type").notNull(),
  pointsAwarded: integer("points_awarded").notNull(),
  leadId: varchar("lead_id"),
  description: text("description").notNull(),
  createdAt: timestamp("created_at").notNull().default(sql`now()`),
});

export const insertActivitySchema = createInsertSchema(activities).omit({ id: true, createdAt: true });
export type InsertActivity = z.infer<typeof insertActivitySchema>;
export type Activity = typeof activities.$inferSelect;

// Lead Schema - Customer prospects with AI analysis
export const leads = pgTable("leads", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  name: text("name").notNull(),
  email: text("email"),
  phone: text("phone"),
  source: text("source").notNull(),
  status: text("status").notNull().default("new"),
  pipelineStage: text("pipeline_stage").default("new"), // new, contacted, qualified, proposal, negotiation, won, lost
  budget: integer("budget"),
  aiIntent: real("ai_intent"),
  aiSentiment: text("ai_sentiment"),
  aiRecommendation: text("ai_recommendation"), // AI-generated next action recommendation
  aiKeyPoints: jsonb("ai_key_points"), // Array of key conversation points
  interests: jsonb("interests"), // Array of interest tags
  notes: text("notes"), // Broker notes about the lead
  nextActionType: text("next_action_type"), // call, meeting, email, zoom, visit
  nextActionDate: timestamp("next_action_date"),
  nextActionDescription: text("next_action_description"),
  lastContactDate: timestamp("last_contact_date"),
  conversationSummary: text("conversation_summary"), // AI summary of last conversation
  assignedTo: varchar("assigned_to"),
  ghlContactId: text("ghl_contact_id"), // GoHighLevel contact ID for sync mapping
  ghlOpportunityId: text("ghl_opportunity_id"), // GoHighLevel opportunity ID
  createdAt: timestamp("created_at").notNull().default(sql`now()`),
  updatedAt: timestamp("updated_at").notNull().default(sql`now()`),
});

export const insertLeadSchema = createInsertSchema(leads).omit({ id: true, createdAt: true, updatedAt: true });
export type InsertLead = z.infer<typeof insertLeadSchema>;
export type Lead = typeof leads.$inferSelect;

// Lead Analysis Response Type (for AI analysis endpoint)
export interface LeadAnalysis {
  sentiment: string;
  intentScore: number;
  keyPoints: string[];
  recommendation: string;
  conversationSummary?: string;
  suggestedNextAction?: {
    type: string;
    description: string;
    urgency: "high" | "medium" | "low";
  };
}

// Session Type
export interface SessionUser {
  id: string;
  email: string;
  name: string;
  role: "admin" | "broker";
  brokerId?: string;
}

// System Health Types
export interface SystemHealth {
  ghl: boolean;
  n8n: boolean;
  vapi: boolean;
  localDb: boolean;
  lastUpdate: Date;
}

// Dashboard Stats Types
export interface DashboardStats {
  totalPoints: number;
  pointsGoal: number;
  totalSales: number;
  salesGoal: number;
  activeAgents: number;
  agentsGoal: number;
}

// Leaderboard Entry Type
export interface LeaderboardEntry {
  broker: Broker;
  totalPoints: number;
  rank: number;
}

// Points Breakdown Type (Legacy - for dashboard chart)
export interface PointsBreakdown {
  presentations: number;
  apartados: number;
  ventas: number;
}

// Detailed Points Breakdown by Category
export interface PointsBreakdownByCategory {
  remote: { count: number; points: number; activities: string[] };
  physical: { count: number; points: number; activities: string[] };
  commitment: { count: number; points: number; activities: string[] };
  close: { count: number; points: number; activities: string[] };
  total: number;
}

// Activity Type Breakdown for detailed view
export interface ActivityTypeBreakdown {
  type: string;
  label: string;
  category: string;
  count: number;
  pointsPerUnit: number;
  totalPoints: number;
}

// Broker Statistics Response
export interface BrokerStats {
  broker: Broker;
  totalPoints: number;
  rank: number;
  totalActivities: number;
  monthlyGoalProgress: number; // percentage 0-100
  breakdownByCategory: PointsBreakdownByCategory;
  breakdownByType: ActivityTypeBreakdown[];
  recentActivities: Activity[];
  comparisonToTeam: {
    averagePoints: number;
    percentile: number;
    aboveAverage: boolean;
  };
  aiSuggestions?: string[];
}

// Daily Plans Schema - Broker daily planning and goals
export const dailyPlans = pgTable("daily_plans", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  brokerId: varchar("broker_id").notNull(),
  date: timestamp("date").notNull(),
  goals: text("goals").notNull(),
  tasks: text("tasks").notNull(), // JSON array stored as text
  completed: integer("completed").notNull().default(0),
  total: integer("total").notNull().default(0),
  notes: text("notes"),
  createdAt: timestamp("created_at").notNull().default(sql`now()`),
});

export const insertDailyPlanSchema = createInsertSchema(dailyPlans).omit({ id: true, createdAt: true });
export type InsertDailyPlan = z.infer<typeof insertDailyPlanSchema>;
export type DailyPlan = typeof dailyPlans.$inferSelect;

// Saved Scripts Schema - AI generated sales scripts
export const savedScripts = pgTable("saved_scripts", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  leadId: varchar("lead_id").notNull(),
  leadName: text("lead_name").notNull(),
  content: text("content").notNull(),
  generatedBy: varchar("generated_by"),
  createdAt: timestamp("created_at").notNull().default(sql`now()`),
});

export const insertSavedScriptSchema = createInsertSchema(savedScripts).omit({ id: true, createdAt: true });
export type InsertSavedScript = z.infer<typeof insertSavedScriptSchema>;
export type SavedScript = typeof savedScripts.$inferSelect;

// Call History Schema - Track all broker calls
export const callHistory = pgTable("call_history", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  brokerId: varchar("broker_id").notNull(),
  leadId: varchar("lead_id"),
  leadName: text("lead_name"),
  duration: integer("duration"), // in seconds
  status: text("status").notNull(), // completed, missed, scheduled
  recordingUrl: text("recording_url"),
  transcription: text("transcription"),
  vapiCallId: text("vapi_call_id"),
  createdAt: timestamp("created_at").notNull().default(sql`now()`),
});

export const insertCallHistorySchema = createInsertSchema(callHistory).omit({ id: true, createdAt: true });
export type InsertCallHistory = z.infer<typeof insertCallHistorySchema>;
export type CallHistory = typeof callHistory.$inferSelect;

// Sync Logs Schema - Track GHL synchronization history
export const syncLogs = pgTable("sync_logs", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  syncType: text("sync_type").notNull(), // "full" | "contacts" | "opportunities" | "calendar"
  status: text("status").notNull(), // "started" | "completed" | "failed"
  contactsSynced: integer("contacts_synced").default(0),
  opportunitiesSynced: integer("opportunities_synced").default(0),
  activitiesSynced: integer("activities_synced").default(0),
  errors: jsonb("errors"), // Array of error messages
  duration: integer("duration"), // Duration in milliseconds
  triggeredBy: varchar("triggered_by"), // User ID who triggered sync
  startedAt: timestamp("started_at").notNull().default(sql`now()`),
  completedAt: timestamp("completed_at"),
});

export const insertSyncLogSchema = createInsertSchema(syncLogs).omit({ id: true });
export type InsertSyncLog = z.infer<typeof insertSyncLogSchema>;
export type SyncLog = typeof syncLogs.$inferSelect;

// Discrepancy Alerts Schema - Track data inconsistencies between GHL and local DB
export const discrepancyAlerts = pgTable("discrepancy_alerts", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  alertType: text("alert_type").notNull(), // "missing_lead" | "missing_activity" | "point_mismatch" | "count_mismatch"
  severity: text("severity").notNull().default("warning"), // "info" | "warning" | "critical"
  entity: text("entity").notNull(), // "lead" | "activity" | "broker" | "opportunity"
  entityId: varchar("entity_id"), // The ID of the entity in question
  localValue: text("local_value"), // What our DB has
  ghlValue: text("ghl_value"), // What GHL has
  message: text("message").notNull(), // Human-readable description
  resolved: integer("resolved").notNull().default(0), // 0 = open, 1 = resolved
  resolvedBy: varchar("resolved_by"), // User ID who resolved
  resolvedAt: timestamp("resolved_at"),
  createdAt: timestamp("created_at").notNull().default(sql`now()`),
});

export const insertDiscrepancyAlertSchema = createInsertSchema(discrepancyAlerts).omit({ id: true, createdAt: true });
export type InsertDiscrepancyAlert = z.infer<typeof insertDiscrepancyAlertSchema>;
export type DiscrepancyAlert = typeof discrepancyAlerts.$inferSelect;

// AI Cache Schema - Semantic cache for AI-processed queries
export const aiCache = pgTable("ai_cache", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  queryHash: text("query_hash").notNull().unique(), // Hash of normalized query
  originalQuery: text("original_query").notNull(), // User's original question
  cacheType: text("cache_type").notNull(), // "script" | "analytics" | "report" | "general"
  toolsCalled: jsonb("tools_called").notNull(), // Structured array of MCP tools used
  rawData: jsonb("raw_data").notNull(), // Structured tool responses
  aiSummary: text("ai_summary").notNull(), // Claude's processed/simplified answer
  relatedContactIds: jsonb("related_contact_ids"), // Array of GHL contact IDs for smart invalidation
  relatedOpportunityIds: jsonb("related_opportunity_ids"), // Array of GHL opportunity IDs
  conversationContext: text("conversation_context"), // Optional conversation history
  expiresAt: timestamp("expires_at"), // Cache invalidation timestamp
  createdAt: timestamp("created_at").notNull().default(sql`now()`),
  lastAccessedAt: timestamp("last_accessed_at").notNull().default(sql`now()`),
  accessCount: integer("access_count").notNull().default(1),
});

export const insertAiCacheSchema = createInsertSchema(aiCache).omit({ id: true, createdAt: true });
export type InsertAiCache = z.infer<typeof insertAiCacheSchema>;
export type AiCache = typeof aiCache.$inferSelect;
