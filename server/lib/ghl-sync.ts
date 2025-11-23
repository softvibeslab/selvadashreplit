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
    // Check if lead already exists by GHL contact ID
    const existingLeads = await storage.getAllLeads();
    const existing = existingLeads.find(l => 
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
      assignedTo: null,
    };

    if (existing) {
      // Update existing lead
      await storage.updateLead(existing.id, leadData);
    } else {
      // Create new lead
      await storage.createLead(leadData);
    }
  }

  private async syncOpportunityToActivity(opp: GHLOpportunity): Promise<void> {
    // Map opportunity to broker activity
    const brokers = await storage.getAllBrokers();
    
    // For now, assign to random broker (in production, map by GHL user)
    const randomBroker = brokers[Math.floor(Math.random() * brokers.length)];
    if (!randomBroker) {
      console.warn("[GHL Sync] No brokers available to assign opportunity");
      return;
    }

    // Determine activity type based on opportunity status
    let activityType = "Presentación Virtual";
    let pointsAwarded = 10;

    if (opp.status === "won" || opp.status === "closed_won") {
      activityType = "Venta Propia";
      pointsAwarded = 10;
    } else if (opp.status === "open" && opp.monetaryValue) {
      activityType = "Apartado";
      pointsAwarded = 10;
    }

    // Create activity
    await storage.createActivity({
      brokerId: randomBroker.id,
      activityType,
      pointsAwarded,
      leadId: opp.contactId || null,
      description: `${activityType} - ${opp.name} (de GHL)`,
    });
  }

  getLastSyncTime(): Date | null {
    return this.lastSyncTime;
  }

  isSyncing(): boolean {
    return this.syncing;
  }
}

export const ghlSyncService = new GHLSyncService();
