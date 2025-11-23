import type { Express } from "express";
import { createServer, type Server } from "http";
import { WebSocketServer, WebSocket } from "ws";
import { storage } from "./storage";
import { generateSalesScript } from "./lib/openai";
import { ghlClient } from "./lib/mcp-client";
import { ghlSyncService } from "./lib/ghl-sync";
import { seedDatabase } from "./lib/seed";
import type { DashboardStats, LeaderboardEntry, PointsBreakdown, SystemHealth, Broker } from "@shared/schema";

export async function registerRoutes(app: Express): Promise<Server> {
  const httpServer = createServer(app);

  // Seed database with initial data
  seedDatabase().catch(console.error);

  // Initialize GHL client and perform initial sync
  if (ghlClient) {
    ghlClient.connect()
      .then(() => {
        console.log("[Server] Performing initial GHL sync...");
        return ghlSyncService.syncAll();
      })
      .then(result => {
        console.log(`[Server] Initial sync complete: ${result.contactsSynced} contacts, ${result.opportunitiesSynced} opportunities`);
      })
      .catch(console.error);
  }

  // Dashboard Stats Endpoint
  app.get("/api/dashboard/stats", async (req, res) => {
    try {
      const brokers = await storage.getAllBrokers();
      const activities = await storage.getAllActivities();
      
      const totalPoints = activities.reduce((sum, act) => sum + act.pointsAwarded, 0);
      const pointsGoal = brokers.reduce((sum, broker) => sum + broker.monthlyGoalPoints, 0);
      
      // Count sales and apartados
      const salesCount = activities.filter(a => 
        a.activityType === "venta_propia" || a.activityType === "venta_compartida"
      ).length;
      
      const activeAgents = brokers.filter(b => b.status === "active").length;

      const stats: DashboardStats = {
        totalPoints,
        pointsGoal,
        totalSales: salesCount,
        salesGoal: 6,
        activeAgents,
        agentsGoal: brokers.length,
      };

      res.json(stats);
    } catch (error) {
      console.error("Error getting dashboard stats:", error);
      res.status(500).json({ error: "Failed to get dashboard stats" });
    }
  });

  // Leaderboard Endpoint
  app.get("/api/dashboard/leaderboard", async (req, res) => {
    try {
      const brokers = await storage.getAllBrokers();
      const activities = await storage.getAllActivities();

      // Calculate points for each broker
      const brokerPoints = new Map<string, number>();
      activities.forEach(activity => {
        const current = brokerPoints.get(activity.brokerId) || 0;
        brokerPoints.set(activity.brokerId, current + activity.pointsAwarded);
      });

      // Create leaderboard entries
      const entries: LeaderboardEntry[] = brokers
        .map(broker => ({
          broker,
          totalPoints: brokerPoints.get(broker.id) || 0,
          rank: 0,
        }))
        .sort((a, b) => b.totalPoints - a.totalPoints)
        .map((entry, index) => ({
          ...entry,
          rank: index + 1,
        }));

      res.json(entries);
    } catch (error) {
      console.error("Error getting leaderboard:", error);
      res.status(500).json({ error: "Failed to get leaderboard" });
    }
  });

  // Points Breakdown Endpoint
  app.get("/api/dashboard/breakdown", async (req, res) => {
    try {
      const activities = await storage.getAllActivities();

      const breakdown: PointsBreakdown = {
        presentations: activities.filter(a => a.activityType === "presentacion_virtual").length,
        apartados: activities.filter(a => a.activityType === "apartado").length,
        ventas: activities.filter(a => 
          a.activityType === "venta_propia" || a.activityType === "venta_compartida"
        ).length,
      };

      res.json(breakdown);
    } catch (error) {
      console.error("Error getting points breakdown:", error);
      res.status(500).json({ error: "Failed to get points breakdown" });
    }
  });

  // Recent Activities Endpoint
  app.get("/api/dashboard/activities", async (req, res) => {
    try {
      const activities = await storage.getAllActivities(20);
      const brokers = await storage.getAllBrokers();
      const brokerMap = new Map(brokers.map(b => [b.id, b]));

      const enrichedActivities = activities.map(activity => ({
        ...activity,
        broker: brokerMap.get(activity.brokerId),
      }));

      res.json(enrichedActivities);
    } catch (error) {
      console.error("Error getting activities:", error);
      res.status(500).json({ error: "Failed to get activities" });
    }
  });

  // Leads Endpoint
  app.get("/api/leads", async (req, res) => {
    try {
      const leads = await storage.getAllLeads();
      res.json(leads);
    } catch (error) {
      console.error("Error getting leads:", error);
      res.status(500).json({ error: "Failed to get leads" });
    }
  });

  // Generate AI Script Endpoint
  app.post("/api/leads/generate-script", async (req, res) => {
    try {
      const { leadId } = req.body;
      
      if (!leadId) {
        return res.status(400).json({ error: "Lead ID is required" });
      }

      const lead = await storage.getLead(leadId);
      if (!lead) {
        return res.status(404).json({ error: "Lead not found" });
      }

      const script = await generateSalesScript({
        name: lead.name,
        source: lead.source,
        budget: lead.budget || undefined,
        aiIntent: lead.aiIntent || undefined,
        aiSentiment: lead.aiSentiment || undefined,
      });

      res.json({ script });
    } catch (error) {
      console.error("Error generating script:", error);
      res.status(500).json({ error: "Failed to generate script" });
    }
  });

  // GHL Sync Status Endpoint
  app.get("/api/ghl/sync/status", async (req, res) => {
    try {
      res.json({
        isSyncing: ghlSyncService.isSyncing(),
        lastSyncTime: ghlSyncService.getLastSyncTime(),
        isConnected: ghlClient?.isConnected || false,
      });
    } catch (error) {
      console.error("Error getting sync status:", error);
      res.status(500).json({ error: "Failed to get sync status" });
    }
  });

  // Manual GHL Sync Endpoint
  app.post("/api/ghl/sync", async (req, res) => {
    try {
      if (!ghlClient) {
        return res.status(503).json({ error: "GHL client not available - check credentials" });
      }

      const result = await ghlSyncService.syncAll();
      res.json(result);
    } catch (error) {
      console.error("Error syncing with GHL:", error);
      res.status(500).json({ error: "Failed to sync with GHL" });
    }
  });

  // System Health Endpoint
  app.get("/api/system/health", async (req, res) => {
    try {
      const health: SystemHealth = {
        ghl: ghlClient?.isConnected || false,
        n8n: false, // Placeholder - would ping n8n in production
        vapi: false, // Placeholder - would ping Vapi in production
        localDb: true,
        lastUpdate: new Date(),
      };

      res.json(health);
    } catch (error) {
      console.error("Error checking system health:", error);
      res.status(500).json({ error: "Failed to check system health" });
    }
  });

  // WebSocket Server for Real-time Activity Feed
  const wss = new WebSocketServer({ server: httpServer, path: '/ws' });

  wss.on('connection', (ws: WebSocket) => {
    console.log('[WebSocket] Client connected');

    ws.on('message', (message: Buffer) => {
      try {
        const data = JSON.parse(message.toString());
        console.log('[WebSocket] Received:', data);

        // Handle different message types
        if (data.type === 'ping') {
          ws.send(JSON.stringify({ type: 'pong', timestamp: Date.now() }));
        }
      } catch (error) {
        console.error('[WebSocket] Error processing message:', error);
      }
    });

    ws.on('close', () => {
      console.log('[WebSocket] Client disconnected');
    });

    ws.on('error', (error) => {
      console.error('[WebSocket] Error:', error);
    });

    // Send initial connection confirmation
    if (ws.readyState === WebSocket.OPEN) {
      ws.send(JSON.stringify({ 
        type: 'connected', 
        message: 'Connected to Selva Dentro Dashboard',
        timestamp: Date.now(),
      }));
    }
  });

  // Broadcast function for sending activity updates to all clients
  const broadcastActivity = (activity: any) => {
    const message = JSON.stringify({ type: 'activity', data: activity });
    wss.clients.forEach(client => {
      if (client.readyState === WebSocket.OPEN) {
        client.send(message);
      }
    });
  };

  // Make broadcast function available globally
  (global as any).broadcastActivity = broadcastActivity;

  console.log('[Server] WebSocket server initialized on path /ws');

  return httpServer;
}
