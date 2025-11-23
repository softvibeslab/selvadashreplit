import { sql } from "drizzle-orm";
import { pgTable, text, varchar, integer, timestamp, real } from "drizzle-orm/pg-core";
import { createInsertSchema } from "drizzle-zod";
import { z } from "zod";

// Broker Schema - Represents sales agents
export const brokers = pgTable("brokers", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  name: text("name").notNull(),
  avatarUrl: text("avatar_url"),
  status: text("status").notNull().default("active"),
  monthlyGoalPoints: integer("monthly_goal_points").notNull().default(270),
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
  budget: integer("budget"),
  aiIntent: real("ai_intent"),
  aiSentiment: text("ai_sentiment"),
  assignedTo: varchar("assigned_to"),
  createdAt: timestamp("created_at").notNull().default(sql`now()`),
  updatedAt: timestamp("updated_at").notNull().default(sql`now()`),
});

export const insertLeadSchema = createInsertSchema(leads).omit({ id: true, createdAt: true, updatedAt: true });
export type InsertLead = z.infer<typeof insertLeadSchema>;
export type Lead = typeof leads.$inferSelect;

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

// Points Breakdown Type
export interface PointsBreakdown {
  presentations: number;
  apartados: number;
  ventas: number;
}
