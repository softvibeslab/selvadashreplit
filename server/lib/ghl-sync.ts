// GoHighLevel Synchronization Service
// Maps GHL data to database schema

import { ghlClient, type GHLContact, type GHLOpportunity } from "./mcp-client";
import { storage } from "../storage";
import { analyzeLeadIntent } from "./openai";

export interface SyncResult {
  success: boolean;
  contactsSynced: number;
  opportunitiesSynced: number;
  errors: string[];
  lastSyncTime: Date;
}

export class GHLSyncService {
  private syncing: boolean = false;
  private lastSyncTime: Date | null = null;

  async syncAll(): Promise<SyncResult> {
    if (this.syncing) {
      return {
        success: false,
        contactsSynced: 0,
        opportunitiesSynced: 0,
        errors: ["Sync already in progress"],
        lastSyncTime: this.lastSyncTime || new Date(),
      };
    }

    this.syncing = true;
    const errors: string[] = [];
    let contactsSynced = 0;
    let opportunitiesSynced = 0;

    try {
      console.log("[GHL Sync] Starting synchronization...");

      if (!ghlClient) {
        throw new Error("GHL client not initialized - check credentials");
      }

      // Connect if not already connected
      if (!ghlClient.isConnected) {
        await ghlClient.connect();
      }

      // Sync contacts to leads
      try {
        const contacts = await ghlClient.getContacts(100);
        console.log(`[GHL Sync] Found ${contacts.length} contacts in GHL`);
        
        for (const contact of contacts) {
          try {
            await this.syncContactToLead(contact);
            contactsSynced++;
          } catch (error) {
            const msg = `Failed to sync contact ${contact.id}: ${error instanceof Error ? error.message : 'Unknown error'}`;
            console.error(`[GHL Sync] ${msg}`);
            errors.push(msg);
          }
        }
      } catch (error) {
        const msg = `Failed to fetch contacts: ${error instanceof Error ? error.message : 'Unknown error'}`;
        console.error(`[GHL Sync] ${msg}`);
        errors.push(msg);
      }

      // Sync opportunities to activities
      try {
        const opportunities = await ghlClient.searchOpportunities({});
        console.log(`[GHL Sync] Found ${opportunities.length} opportunities in GHL`);
        
        for (const opp of opportunities) {
          try {
            await this.syncOpportunityToActivity(opp);
            opportunitiesSynced++;
          } catch (error) {
            const msg = `Failed to sync opportunity ${opp.id}: ${error instanceof Error ? error.message : 'Unknown error'}`;
            console.error(`[GHL Sync] ${msg}`);
            errors.push(msg);
          }
        }
      } catch (error) {
        const msg = `Failed to fetch opportunities: ${error instanceof Error ? error.message : 'Unknown error'}`;
        console.error(`[GHL Sync] ${msg}`);
        errors.push(msg);
      }

      this.lastSyncTime = new Date();
      console.log(`[GHL Sync] Completed: ${contactsSynced} contacts, ${opportunitiesSynced} opportunities`);

      return {
        success: errors.length === 0,
        contactsSynced,
        opportunitiesSynced,
        errors,
        lastSyncTime: this.lastSyncTime,
      };
    } catch (error) {
      const msg = error instanceof Error ? error.message : "Unknown error";
      console.error("[GHL Sync] Fatal error:", msg);
      return {
        success: false,
        contactsSynced,
        opportunitiesSynced,
        errors: [...errors, msg],
        lastSyncTime: this.lastSyncTime || new Date(),
      };
    } finally {
      this.syncing = false;
    }
  }

  private async syncContactToLead(contact: GHLContact): Promise<void> {
    // Check if lead already exists by GHL contact ID or email/phone
    const existingLeads = await storage.getAllLeads();
    const existing = existingLeads.find(l => 
      l.ghlContactId === contact.id || // Match by GHL ID first
      l.email === contact.email || 
      l.phone === contact.phone
    );

    // Extract name parts
    const name = contact.name || `${contact.email?.split('@')[0] || 'Unknown'}`;

    // Analyze intent using AI
    let aiIntent = 50;
    let aiSentiment = "neutral";
    
    try {
      const analysis = await analyzeLeadIntent({
        name,
        source: "GoHighLevel",
        status: "new",
      });
      aiIntent = analysis.intent;
      aiSentiment = analysis.sentiment;
    } catch (error) {
      console.warn("[GHL Sync] AI analysis failed for contact:", contact.id);
    }

    const leadData = {
      name,
      email: contact.email || null,
      phone: contact.phone || null,
      source: "GoHighLevel",
      status: "new",
      budget: null,
      aiIntent,
      aiSentiment,
      assignedTo: existing?.assignedTo || null, // Preserve existing assignment
      ghlContactId: contact.id, // Store GHL contact ID for opportunity mapping
    };

    if (existing) {
      // Update existing lead, preserve broker assignment
      await storage.updateLead(existing.id, leadData);
      console.log(`[GHL Sync] Updated lead ${name} (GHL: ${contact.id})`);
    } else {
      // Create new lead with GHL contact ID
      await storage.createLead(leadData);
      console.log(`[GHL Sync] Created lead ${name} (GHL: ${contact.id})`);
    }
  }

  private async syncOpportunityToActivity(opp: GHLOpportunity): Promise<void> {
    // Find the broker to assign this activity to
    let brokerId: string | null = null;
    let brokerName = "Sin asignar";

    // Strategy 1: Find the lead by GHL contactId and use its assigned broker
    if (opp.contactId) {
      const leads = await storage.getAllLeads();
      // Match by ghlContactId (the GHL contact ID stored in our leads table)
      const associatedLead = leads.find(l => l.ghlContactId === opp.contactId);
      
      if (associatedLead?.assignedTo) {
        brokerId = associatedLead.assignedTo;
        const broker = await storage.getBroker(brokerId);
        brokerName = broker?.name || "Broker";
        console.log(`[GHL Sync] Found lead ${associatedLead.name} (GHL: ${opp.contactId}) assigned to broker ${brokerName}`);
      } else if (associatedLead) {
        console.warn(`[GHL Sync] Lead ${associatedLead.name} (GHL: ${opp.contactId}) has no assigned broker`);
      } else {
        console.warn(`[GHL Sync] No lead found with GHL contactId: ${opp.contactId}`);
      }
    }

    // Strategy 2: Try to find a broker by GHL user ID if opportunity has assignedTo
    if (!brokerId && (opp as any).assignedTo) {
      const ghlUserId = (opp as any).assignedTo;
      const brokers = await storage.getAllBrokers();
      const mappedBroker = brokers.find(b => b.ghlId === ghlUserId);
      
      if (mappedBroker) {
        brokerId = mappedBroker.id;
        brokerName = mappedBroker.name;
        console.log(`[GHL Sync] Mapped GHL user ${ghlUserId} to broker ${brokerName}`);
      }
    }

    // If no broker found, skip this activity (don't assign randomly!)
    if (!brokerId) {
      console.warn(`[GHL Sync] Skipping opportunity "${opp.name}" - no broker assignment found. Lead not assigned or GHL user not mapped.`);
      return;
    }

    // Determine activity type based on opportunity status
    let activityType = "presentacion_virtual";
    let pointsAwarded = 3; // Default for virtual presentations

    if (opp.status === "won" || opp.status === "closed_won") {
      activityType = "venta_propia";
      pointsAwarded = 10;
    } else if (opp.status === "open" && opp.monetaryValue) {
      activityType = "apartado";
      pointsAwarded = 10;
    }

    // Find the local lead ID for proper linking
    let localLeadId: string | null = null;
    if (opp.contactId) {
      const leads = await storage.getAllLeads();
      const lead = leads.find(l => l.ghlContactId === opp.contactId);
      if (lead) {
        localLeadId = lead.id;
      }
    }

    // Check if this specific activity type already exists for this opportunity (allow stage transitions)
    const existingActivities = await storage.getAllActivities();
    const exists = existingActivities.some(a => 
      a.description.includes(`(de GHL)`) && 
      a.description.includes(opp.name) &&
      a.brokerId === brokerId &&
      a.activityType === activityType // Only skip if same activity type exists
    );

    if (exists) {
      console.log(`[GHL Sync] Activity "${activityType}" for "${opp.name}" already exists for broker ${brokerName}, skipping`);
      return;
    }

    // Create activity with the correct broker and local lead ID
    await storage.createActivity({
      brokerId,
      activityType,
      pointsAwarded,
      leadId: localLeadId, // Use local lead UUID, not GHL contact ID
      description: `${activityType === 'presentacion_virtual' ? 'Presentación Virtual' : activityType === 'apartado' ? 'Apartado' : 'Venta Propia'} - ${opp.name} (de GHL)`,
    });

    console.log(`[GHL Sync] Created activity "${activityType}" for "${opp.name}" assigned to ${brokerName}`);
  }

  getLastSyncTime(): Date | null {
    return this.lastSyncTime;
  }

  isSyncing(): boolean {
    return this.syncing;
  }
}

export const ghlSyncService = new GHLSyncService();
