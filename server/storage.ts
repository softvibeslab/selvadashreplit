import {
  type Broker,
  type InsertBroker,
  type Lead,
  type InsertLead,
  type Activity,
  type InsertActivity,
  type User,
  type InsertUser,
  type DiscrepancyAlert,
  type InsertDiscrepancyAlert,
  type SyncLog,
  type InsertSyncLog,
  type SavedScript,
  type InsertSavedScript,
  type CallHistory,
  type InsertCallHistory,
  brokers,
  leads,
  activities,
  users,
  discrepancyAlerts,
  syncLogs,
  savedScripts,
  callHistory,
} from "@shared/schema";
import { randomUUID } from "crypto";
import { db } from "./db";
import { eq, desc } from "drizzle-orm";

// Lead filters interface
export interface LeadFilters {
  startDate?: Date;
  endDate?: Date;
  brokerId?: string;
  pipelineStage?: string;
  status?: string;
}

export interface IStorage {
  // Broker operations
  getBroker(id: string): Promise<Broker | undefined>;
  getAllBrokers(): Promise<Broker[]>;
  createBroker(broker: InsertBroker): Promise<Broker>;
  
  // Lead operations
  getLead(id: string): Promise<Lead | undefined>;
  getAllLeads(): Promise<Lead[]>;
  getLeadsWithFilters(filters: LeadFilters): Promise<Lead[]>;
  createLead(lead: InsertLead): Promise<Lead>;
  updateLead(id: string, lead: Partial<InsertLead>): Promise<Lead | undefined>;
  
  // Activity operations
  getActivitiesByBroker(brokerId: string): Promise<Activity[]>;
  getAllActivities(limit?: number): Promise<Activity[]>;
  createActivity(activity: InsertActivity): Promise<Activity>;

  // User operations
  getUserByEmail(email: string): Promise<User | undefined>;
  createUser(user: InsertUser): Promise<User>;
  
  // Discrepancy Alert operations
  getOpenAlerts(): Promise<DiscrepancyAlert[]>;
  getAllAlerts(limit?: number): Promise<DiscrepancyAlert[]>;
  createAlert(alert: InsertDiscrepancyAlert): Promise<DiscrepancyAlert>;
  resolveAlert(id: string, resolvedBy: string): Promise<DiscrepancyAlert | undefined>;
  
  // Sync Log operations
  createSyncLog(log: InsertSyncLog): Promise<SyncLog>;
  updateSyncLog(id: string, updates: Partial<SyncLog>): Promise<SyncLog | undefined>;
  getRecentSyncLogs(limit?: number): Promise<SyncLog[]>;

  // Saved Scripts operations
  getAllScripts(): Promise<SavedScript[]>;
  getScriptsByLead(leadId: string): Promise<SavedScript[]>;
  createScript(script: InsertSavedScript): Promise<SavedScript>;
  deleteScript(id: string): Promise<boolean>;

  // Call History operations
  getAllCalls(limit?: number): Promise<CallHistory[]>;
  getCallsByBroker(brokerId: string): Promise<CallHistory[]>;
  createCall(call: InsertCallHistory): Promise<CallHistory>;
}

export class MemStorage implements IStorage {
  private brokers: Map<string, Broker>;
  private leads: Map<string, Lead>;
  private activities: Map<string, Activity>;
  private users: Map<string, User>;

  constructor() {
    this.brokers = new Map();
    this.leads = new Map();
    this.activities = new Map();
    this.users = new Map();
    this.seedData();
  }

  // Broker operations
  async getBroker(id: string): Promise<Broker | undefined> {
    return this.brokers.get(id);
  }

  async getAllBrokers(): Promise<Broker[]> {
    return Array.from(this.brokers.values());
  }

  async createBroker(insertBroker: InsertBroker): Promise<Broker> {
    const id = randomUUID();
    const broker: Broker = { 
      ...insertBroker,
      id,
      avatarUrl: insertBroker.avatarUrl || null,
      status: insertBroker.status || "active",
      monthlyGoalPoints: insertBroker.monthlyGoalPoints || 270,
    };
    this.brokers.set(id, broker);
    return broker;
  }

  // Lead operations
  async getLead(id: string): Promise<Lead | undefined> {
    return this.leads.get(id);
  }

  async getAllLeads(): Promise<Lead[]> {
    return Array.from(this.leads.values());
  }

  async getLeadsWithFilters(filters: LeadFilters): Promise<Lead[]> {
    let result = Array.from(this.leads.values());
    
    if (filters.brokerId) {
      result = result.filter(l => l.assignedTo === filters.brokerId);
    }
    if (filters.pipelineStage) {
      result = result.filter(l => l.pipelineStage === filters.pipelineStage);
    }
    if (filters.status) {
      result = result.filter(l => l.status === filters.status);
    }
    if (filters.startDate) {
      result = result.filter(l => l.createdAt >= filters.startDate!);
    }
    if (filters.endDate) {
      result = result.filter(l => l.createdAt <= filters.endDate!);
    }
    
    return result.sort((a, b) => b.createdAt.getTime() - a.createdAt.getTime());
  }

  async createLead(insertLead: InsertLead): Promise<Lead> {
    const id = randomUUID();
    const now = new Date();
    const lead: Lead = { 
      ...insertLead,
      id,
      email: insertLead.email || null,
      phone: insertLead.phone || null,
      status: insertLead.status || "new",
      pipelineStage: insertLead.pipelineStage || "new",
      budget: insertLead.budget || null,
      aiIntent: insertLead.aiIntent || null,
      aiSentiment: insertLead.aiSentiment || null,
      aiRecommendation: insertLead.aiRecommendation || null,
      aiKeyPoints: insertLead.aiKeyPoints || null,
      interests: insertLead.interests || null,
      notes: insertLead.notes || null,
      nextActionType: insertLead.nextActionType || null,
      nextActionDate: insertLead.nextActionDate || null,
      nextActionDescription: insertLead.nextActionDescription || null,
      lastContactDate: insertLead.lastContactDate || null,
      conversationSummary: insertLead.conversationSummary || null,
      assignedTo: insertLead.assignedTo || null,
      ghlContactId: insertLead.ghlContactId || null,
      ghlOpportunityId: insertLead.ghlOpportunityId || null,
      createdAt: now,
      updatedAt: now,
    };
    this.leads.set(id, lead);
    return lead;
  }

  async updateLead(id: string, updates: Partial<InsertLead>): Promise<Lead | undefined> {
    const lead = this.leads.get(id);
    if (!lead) return undefined;
    
    const updatedLead: Lead = { 
      ...lead, 
      ...updates,
      updatedAt: new Date(),
    };
    this.leads.set(id, updatedLead);
    return updatedLead;
  }

  // Activity operations
  async getActivitiesByBroker(brokerId: string): Promise<Activity[]> {
    return Array.from(this.activities.values())
      .filter(a => a.brokerId === brokerId)
      .sort((a, b) => b.createdAt.getTime() - a.createdAt.getTime());
  }

  async getAllActivities(limit?: number): Promise<Activity[]> {
    const all = Array.from(this.activities.values())
      .sort((a, b) => b.createdAt.getTime() - a.createdAt.getTime());
    return limit ? all.slice(0, limit) : all;
  }

  async createActivity(insertActivity: InsertActivity): Promise<Activity> {
    const id = randomUUID();
    const activity: Activity = {
      ...insertActivity,
      id,
      leadId: insertActivity.leadId || null,
      createdAt: new Date(),
    };
    this.activities.set(id, activity);
    return activity;
  }

  // User operations
  async getUserByEmail(email: string): Promise<User | undefined> {
    for (const user of this.users.values()) {
      if (user.email === email) return user;
    }
    return undefined;
  }

  async createUser(insertUser: InsertUser): Promise<User> {
    const id = randomUUID();
    const user: User = {
      ...insertUser,
      id,
      createdAt: new Date(),
      brokerId: insertUser.brokerId || null,
      ghlId: insertUser.ghlId || null,
      ghlType: insertUser.ghlType || null,
    };
    this.users.set(id, user);
    return user;
  }
  
  // Stub implementations for MemStorage (not used in production)
  async getOpenAlerts(): Promise<DiscrepancyAlert[]> { return []; }
  async getAllAlerts(): Promise<DiscrepancyAlert[]> { return []; }
  async createAlert(alert: InsertDiscrepancyAlert): Promise<DiscrepancyAlert> {
    return { ...alert, id: randomUUID(), createdAt: new Date() } as DiscrepancyAlert;
  }
  async resolveAlert(): Promise<DiscrepancyAlert | undefined> { return undefined; }
  async createSyncLog(log: InsertSyncLog): Promise<SyncLog> {
    return { ...log, id: randomUUID() } as SyncLog;
  }
  async updateSyncLog(): Promise<SyncLog | undefined> { return undefined; }
  async getRecentSyncLogs(): Promise<SyncLog[]> { return []; }
  async getAllScripts(): Promise<SavedScript[]> { return []; }
  async getScriptsByLead(): Promise<SavedScript[]> { return []; }
  async createScript(script: InsertSavedScript): Promise<SavedScript> {
    return { ...script, id: randomUUID(), createdAt: new Date() } as SavedScript;
  }
  async deleteScript(): Promise<boolean> { return false; }
  async getAllCalls(): Promise<CallHistory[]> { return []; }
  async getCallsByBroker(): Promise<CallHistory[]> { return []; }
  async createCall(call: InsertCallHistory): Promise<CallHistory> {
    return { ...call, id: randomUUID(), createdAt: new Date() } as CallHistory;
  }

  // Seed initial data
  private seedData() {
    // Create brokers
    const brokerNames = [
      { name: "Mafer González", avatar: "https://api.dicebear.com/7.x/avataaars/svg?seed=Mafer" },
      { name: "Mariano Torres", avatar: "https://api.dicebear.com/7.x/avataaars/svg?seed=Mariano" },
      { name: "Pablo Méndez", avatar: "https://api.dicebear.com/7.x/avataaars/svg?seed=Pablo" },
      { name: "Jaquelite Ruiz", avatar: "https://api.dicebear.com/7.x/avataaars/svg?seed=Jaquelite" },
      { name: "Raquel Sánchez", avatar: "https://api.dicebear.com/7.x/avataaars/svg?seed=Raquel" },
    ];

    const brokerIds: string[] = [];
    brokerNames.forEach(({ name, avatar }) => {
      const id = randomUUID();
      brokerIds.push(id);
      this.brokers.set(id, {
        id,
        name,
        avatarUrl: avatar,
        status: "active",
        monthlyGoalPoints: 270,
      });
    });

    // Create sample activities
    const activityTypes = [
      { type: "zoom_client", points: 3, desc: "Zoom con cliente final" },
      { type: "visita_fisica_cliente", points: 5, desc: "Visita física con cliente" },
      { type: "presentacion_virtual", points: 10, desc: "Presentación virtual de propiedades" },
      { type: "apartado", points: 10, desc: "Apartado de unidad" },
      { type: "venta_propia", points: 10, desc: "Venta cerrada" },
    ];

    // Mafer - 137 points
    for (let i = 0; i < 13; i++) {
      const actType = activityTypes[Math.floor(Math.random() * activityTypes.length)];
      const hoursAgo = Math.floor(Math.random() * 48);
      this.activities.set(randomUUID(), {
        id: randomUUID(),
        brokerId: brokerIds[0],
        activityType: actType.type,
        pointsAwarded: actType.points,
        leadId: null,
        description: actType.desc,
        createdAt: new Date(Date.now() - hoursAgo * 3600000),
      });
    }

    // Mariano - 112 points
    for (let i = 0; i < 11; i++) {
      const actType = activityTypes[Math.floor(Math.random() * activityTypes.length)];
      const hoursAgo = Math.floor(Math.random() * 48);
      this.activities.set(randomUUID(), {
        id: randomUUID(),
        brokerId: brokerIds[1],
        activityType: actType.type,
        pointsAwarded: actType.points,
        leadId: null,
        description: actType.desc,
        createdAt: new Date(Date.now() - hoursAgo * 3600000),
      });
    }

    // Pablo - 102 points
    for (let i = 0; i < 10; i++) {
      const actType = activityTypes[Math.floor(Math.random() * activityTypes.length)];
      const hoursAgo = Math.floor(Math.random() * 48);
      this.activities.set(randomUUID(), {
        id: randomUUID(),
        brokerId: brokerIds[2],
        activityType: actType.type,
        pointsAwarded: actType.points,
        leadId: null,
        description: actType.desc,
        createdAt: new Date(Date.now() - hoursAgo * 3600000),
      });
    }

    // Jaquelite - 69 points
    for (let i = 0; i < 7; i++) {
      const actType = activityTypes[Math.floor(Math.random() * activityTypes.length)];
      const hoursAgo = Math.floor(Math.random() * 48);
      this.activities.set(randomUUID(), {
        id: randomUUID(),
        brokerId: brokerIds[3],
        activityType: actType.type,
        pointsAwarded: actType.points,
        leadId: null,
        description: actType.desc,
        createdAt: new Date(Date.now() - hoursAgo * 3600000),
      });
    }

    // Raquel - 63 points
    for (let i = 0; i < 6; i++) {
      const actType = activityTypes[Math.floor(Math.random() * activityTypes.length)];
      const hoursAgo = Math.floor(Math.random() * 48);
      this.activities.set(randomUUID(), {
        id: randomUUID(),
        brokerId: brokerIds[4],
        activityType: actType.type,
        pointsAwarded: actType.points,
        leadId: null,
        description: actType.desc,
        createdAt: new Date(Date.now() - hoursAgo * 3600000),
      });
    }

    // Create sample leads
    const leadNames = [
      { name: "Carlos Rodríguez", email: "carlos.r@email.com", source: "Facebook", budget: 350000, intent: 92, sentiment: "positive" },
      { name: "Ana Martínez", email: "ana.m@email.com", source: "Google", budget: 420000, intent: 85, sentiment: "positive" },
      { name: "Roberto Silva", email: "roberto.s@email.com", source: "Website", budget: 280000, intent: 78, sentiment: "neutral" },
      { name: "Laura Gómez", email: "laura.g@email.com", source: "Referral", budget: 500000, intent: 65, sentiment: "positive" },
      { name: "Diego Pérez", email: "diego.p@email.com", source: "Facebook", budget: 310000, intent: 58, sentiment: "neutral" },
      { name: "Sofia Hernández", email: "sofia.h@email.com", source: "Google", budget: 390000, intent: 45, sentiment: "negative" },
      { name: "Miguel Ángel Torres", email: "miguel.t@email.com", source: "Website", budget: 270000, intent: 32, sentiment: "negative" },
    ];

    const statuses = ["new", "qualified", "contacted", "booked"];
    const pipelineStages = ["new", "contacted", "qualified", "proposal", "negotiation"];
    const nextActionTypes = ["call", "meeting", "zoom", "email", "visit"];
    const interestTags = [
      ["Penthouse", "Vista al mar"],
      ["Inversión", "Airbnb"],
      ["Familia", "3 recámaras"],
      ["Retiro", "Amenidades"],
      ["Segunda casa", "Playa"],
    ];
    
    leadNames.forEach(({ name, email, source, budget, intent, sentiment }, index) => {
      const id = randomUUID();
      const nextDate = new Date(Date.now() + Math.floor(Math.random() * 7) * 86400000);
      this.leads.set(id, {
        id,
        name,
        email,
        phone: `+52 ${Math.floor(Math.random() * 9000000000 + 1000000000)}`,
        source,
        status: statuses[Math.floor(Math.random() * statuses.length)],
        pipelineStage: pipelineStages[Math.floor(Math.random() * pipelineStages.length)],
        budget,
        aiIntent: intent,
        aiSentiment: sentiment,
        aiRecommendation: intent > 70 ? "Agendar presentación presencial" : "Enviar información adicional",
        aiKeyPoints: null,
        interests: interestTags[index % interestTags.length],
        notes: null,
        nextActionType: nextActionTypes[Math.floor(Math.random() * nextActionTypes.length)],
        nextActionDate: nextDate,
        nextActionDescription: `${nextActionTypes[Math.floor(Math.random() * nextActionTypes.length)]} programado`,
        lastContactDate: new Date(Date.now() - Math.floor(Math.random() * 3) * 86400000),
        conversationSummary: null,
        assignedTo: brokerIds[index % brokerIds.length],
        ghlContactId: null,
        ghlOpportunityId: null,
        createdAt: new Date(Date.now() - Math.floor(Math.random() * 7) * 86400000),
        updatedAt: new Date(Date.now() - Math.floor(Math.random() * 2) * 86400000),
      });
    });
  }
}

// Database Storage using PostgreSQL
export class DatabaseStorage implements IStorage {
  // Broker operations
  async getBroker(id: string): Promise<Broker | undefined> {
    const [broker] = await db.select().from(brokers).where(eq(brokers.id, id));
    return broker || undefined;
  }

  async getAllBrokers(): Promise<Broker[]> {
    return await db.select().from(brokers);
  }

  async createBroker(insertBroker: InsertBroker): Promise<Broker> {
    const [broker] = await db.insert(brokers).values(insertBroker).returning();
    return broker;
  }

  // Lead operations
  async getLead(id: string): Promise<Lead | undefined> {
    const [lead] = await db.select().from(leads).where(eq(leads.id, id));
    return lead || undefined;
  }

  async getAllLeads(): Promise<Lead[]> {
    return await db.select().from(leads).orderBy(desc(leads.createdAt));
  }

  async getLeadsWithFilters(filters: LeadFilters): Promise<Lead[]> {
    const allLeads = await db.select().from(leads).orderBy(desc(leads.createdAt));
    
    let result = allLeads;
    
    if (filters.brokerId) {
      result = result.filter(l => l.assignedTo === filters.brokerId);
    }
    if (filters.pipelineStage) {
      result = result.filter(l => l.pipelineStage === filters.pipelineStage);
    }
    if (filters.status) {
      result = result.filter(l => l.status === filters.status);
    }
    if (filters.startDate) {
      result = result.filter(l => l.createdAt >= filters.startDate!);
    }
    if (filters.endDate) {
      result = result.filter(l => l.createdAt <= filters.endDate!);
    }
    
    return result;
  }

  async createLead(insertLead: InsertLead): Promise<Lead> {
    const [lead] = await db.insert(leads).values(insertLead).returning();
    return lead;
  }

  async updateLead(id: string, updates: Partial<InsertLead>): Promise<Lead | undefined> {
    const [updated] = await db
      .update(leads)
      .set({ ...updates, updatedAt: new Date() })
      .where(eq(leads.id, id))
      .returning();
    return updated || undefined;
  }

  // Activity operations
  async getActivitiesByBroker(brokerId: string): Promise<Activity[]> {
    return await db
      .select()
      .from(activities)
      .where(eq(activities.brokerId, brokerId))
      .orderBy(desc(activities.createdAt));
  }

  async getAllActivities(limit?: number): Promise<Activity[]> {
    const query = db.select().from(activities).orderBy(desc(activities.createdAt));
    if (limit) {
      return await query.limit(limit);
    }
    return await query;
  }

  async createActivity(insertActivity: InsertActivity): Promise<Activity> {
    const [activity] = await db.insert(activities).values(insertActivity).returning();
    return activity;
  }

  // User operations
  async getUserByEmail(email: string): Promise<User | undefined> {
    const [user] = await db.select().from(users).where(eq(users.email, email));
    return user || undefined;
  }

  async createUser(insertUser: InsertUser): Promise<User> {
    const [user] = await db.insert(users).values(insertUser).returning();
    return user;
  }
  
  // Discrepancy Alert operations
  async getOpenAlerts(): Promise<DiscrepancyAlert[]> {
    return await db
      .select()
      .from(discrepancyAlerts)
      .where(eq(discrepancyAlerts.resolved, 0))
      .orderBy(desc(discrepancyAlerts.createdAt));
  }
  
  async getAllAlerts(limit?: number): Promise<DiscrepancyAlert[]> {
    const query = db.select().from(discrepancyAlerts).orderBy(desc(discrepancyAlerts.createdAt));
    if (limit) {
      return await query.limit(limit);
    }
    return await query;
  }
  
  async createAlert(alert: InsertDiscrepancyAlert): Promise<DiscrepancyAlert> {
    const [created] = await db.insert(discrepancyAlerts).values(alert).returning();
    return created;
  }
  
  async resolveAlert(id: string, resolvedBy: string): Promise<DiscrepancyAlert | undefined> {
    const [updated] = await db
      .update(discrepancyAlerts)
      .set({ resolved: 1, resolvedBy, resolvedAt: new Date() })
      .where(eq(discrepancyAlerts.id, id))
      .returning();
    return updated || undefined;
  }
  
  // Sync Log operations
  async createSyncLog(log: InsertSyncLog): Promise<SyncLog> {
    const [created] = await db.insert(syncLogs).values(log).returning();
    return created;
  }
  
  async updateSyncLog(id: string, updates: Partial<SyncLog>): Promise<SyncLog | undefined> {
    const [updated] = await db
      .update(syncLogs)
      .set(updates)
      .where(eq(syncLogs.id, id))
      .returning();
    return updated || undefined;
  }
  
  async getRecentSyncLogs(limit: number = 20): Promise<SyncLog[]> {
    return await db
      .select()
      .from(syncLogs)
      .orderBy(desc(syncLogs.startedAt))
      .limit(limit);
  }

  // Saved Scripts operations
  async getAllScripts(): Promise<SavedScript[]> {
    return await db
      .select()
      .from(savedScripts)
      .orderBy(desc(savedScripts.createdAt));
  }

  async getScriptsByLead(leadId: string): Promise<SavedScript[]> {
    return await db
      .select()
      .from(savedScripts)
      .where(eq(savedScripts.leadId, leadId))
      .orderBy(desc(savedScripts.createdAt));
  }

  async createScript(script: InsertSavedScript): Promise<SavedScript> {
    const [created] = await db.insert(savedScripts).values(script).returning();
    return created;
  }

  async deleteScript(id: string): Promise<boolean> {
    const result = await db.delete(savedScripts).where(eq(savedScripts.id, id));
    return true;
  }

  // Call History operations
  async getAllCalls(limit: number = 50): Promise<CallHistory[]> {
    return await db
      .select()
      .from(callHistory)
      .orderBy(desc(callHistory.createdAt))
      .limit(limit);
  }

  async getCallsByBroker(brokerId: string): Promise<CallHistory[]> {
    return await db
      .select()
      .from(callHistory)
      .where(eq(callHistory.brokerId, brokerId))
      .orderBy(desc(callHistory.createdAt));
  }

  async createCall(call: InsertCallHistory): Promise<CallHistory> {
    const [created] = await db.insert(callHistory).values(call).returning();
    return created;
  }
}

export const storage = new DatabaseStorage();
