import { 
  type Broker, 
  type InsertBroker,
  type Lead,
  type InsertLead,
  type Activity,
  type InsertActivity,
} from "@shared/schema";
import { randomUUID } from "crypto";

export interface IStorage {
  // Broker operations
  getBroker(id: string): Promise<Broker | undefined>;
  getAllBrokers(): Promise<Broker[]>;
  createBroker(broker: InsertBroker): Promise<Broker>;
  
  // Lead operations
  getLead(id: string): Promise<Lead | undefined>;
  getAllLeads(): Promise<Lead[]>;
  createLead(lead: InsertLead): Promise<Lead>;
  updateLead(id: string, lead: Partial<InsertLead>): Promise<Lead | undefined>;
  
  // Activity operations
  getActivitiesByBroker(brokerId: string): Promise<Activity[]>;
  getAllActivities(limit?: number): Promise<Activity[]>;
  createActivity(activity: InsertActivity): Promise<Activity>;
}

export class MemStorage implements IStorage {
  private brokers: Map<string, Broker>;
  private leads: Map<string, Lead>;
  private activities: Map<string, Activity>;

  constructor() {
    this.brokers = new Map();
    this.leads = new Map();
    this.activities = new Map();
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
    const broker: Broker = { ...insertBroker, id };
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

  async createLead(insertLead: InsertLead): Promise<Lead> {
    const id = randomUUID();
    const now = new Date();
    const lead: Lead = { 
      ...insertLead, 
      id,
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
      createdAt: new Date(),
    };
    this.activities.set(id, activity);
    return activity;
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
    leadNames.forEach(({ name, email, source, budget, intent, sentiment }, index) => {
      const id = randomUUID();
      this.leads.set(id, {
        id,
        name,
        email,
        phone: `+52 ${Math.floor(Math.random() * 9000000000 + 1000000000)}`,
        source,
        status: statuses[Math.floor(Math.random() * statuses.length)],
        budget,
        aiIntent: intent,
        aiSentiment: sentiment,
        assignedTo: brokerIds[index % brokerIds.length],
        createdAt: new Date(Date.now() - Math.floor(Math.random() * 7) * 86400000),
        updatedAt: new Date(Date.now() - Math.floor(Math.random() * 2) * 86400000),
      });
    });
  }
}

export const storage = new MemStorage();
