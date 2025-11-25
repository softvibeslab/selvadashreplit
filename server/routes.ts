import type { Express } from "express";
import { createServer, type Server } from "http";
import { WebSocketServer, WebSocket } from "ws";
import { storage } from "./storage";
import { generateSalesScript } from "./lib/openai";
import { ghlClient } from "./lib/mcp-client";
import { ghlSyncService } from "./lib/ghl-sync";
import { seedDatabase } from "./lib/seed";
import { authMiddleware, requireAuth, createSession, destroySession, getSession } from "./lib/auth";
import { processAIQuery, invalidateCacheForEntities } from "./lib/ai-orchestrator";
import type { DashboardStats, LeaderboardEntry, PointsBreakdown, SystemHealth, Broker } from "@shared/schema";

export async function registerRoutes(app: Express): Promise<Server> {
  const httpServer = createServer(app);

  // Apply auth middleware
  app.use(authMiddleware);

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

  // Auth Routes
  app.post("/api/auth/login", async (req, res) => {
    try {
      const { email, password } = req.body;
      
      if (!email) {
        return res.status(400).json({ error: "Email is required" });
      }

      // Demo authentication: password for admin/broker
      const isAdmin = email === "admin@selvadentrotulum.com" && password === "admin123";
      const isBroker = email === "mmolina@selvadentrotulum.com" && password === "broker123";

      if (!isAdmin && !isBroker) {
        return res.status(401).json({ error: "Invalid credentials" });
      }

      const user = await storage.getUserByEmail(email);
      if (!user) {
        return res.status(401).json({ error: "User not found" });
      }

      const sessionId = createSession({
        id: user.id,
        email: user.email,
        name: user.name,
        role: user.role as "admin" | "broker",
        brokerId: user.brokerId || undefined,
      });

      // Set cookie - use SameSite=None + Secure for HTTPS proxies like Replit
      res.cookie("sessionId", sessionId, {
        httpOnly: true,
        secure: true, // HTTPS required for SameSite=None
        sameSite: "none", // Required for cross-origin requests through Replit proxy
        maxAge: 604800000, // 7 days in milliseconds
        path: "/",
      });
      console.log(`[Auth] Login successful for ${email}, sessionId: ${sessionId.substring(0, 10)}...`);
      res.json({ success: true, user });
    } catch (error) {
      console.error("Error logging in:", error);
      res.status(500).json({ error: "Failed to login" });
    }
  });

  app.post("/api/auth/logout", (req, res) => {
    try {
      const cookie = req.headers.cookie || "";
      const sessionMatch = cookie.match(/sessionId=([^;]+)/);
      const sessionId = sessionMatch ? sessionMatch[1] : null;

      if (sessionId) {
        destroySession(sessionId);
      }

      res.cookie("sessionId", "", {
        httpOnly: true,
        secure: true,
        sameSite: "none",
        maxAge: 0,
        path: "/",
      });
      res.json({ success: true });
    } catch (error) {
      console.error("Error logging out:", error);
      res.status(500).json({ error: "Failed to logout" });
    }
  });

  app.get("/api/auth/me", requireAuth, (req, res) => {
    console.log(`[Auth] /api/auth/me - User: ${req.sessionUser?.email}`);
    res.json(req.sessionUser || null);
  });

  // Dashboard Stats Endpoint
  app.get("/api/dashboard/stats", requireAuth, async (req, res) => {
    try {
      const brokers = await storage.getAllBrokers();
      let activities = await storage.getAllActivities();

      // Filter activities based on user role
      if (req.sessionUser?.role === "broker" && req.sessionUser?.brokerId) {
        activities = activities.filter(a => a.brokerId === req.sessionUser?.brokerId);
      }
      
      const totalPoints = activities.reduce((sum, act) => sum + act.pointsAwarded, 0);
      const pointsGoal = req.sessionUser?.role === "broker" 
        ? (brokers.find(b => b.id === req.sessionUser?.brokerId)?.monthlyGoalPoints || 270)
        : brokers.reduce((sum, broker) => sum + broker.monthlyGoalPoints, 0);
      
      // Count sales and apartados
      const salesCount = activities.filter(a => 
        a.activityType === "venta_propia" || a.activityType === "venta_compartida"
      ).length;
      
      const activeAgents = req.sessionUser?.role === "broker" ? 1 : brokers.filter(b => b.status === "active").length;

      const stats: DashboardStats = {
        totalPoints,
        pointsGoal,
        totalSales: salesCount,
        salesGoal: req.sessionUser?.role === "broker" ? 1 : 6,
        activeAgents,
        agentsGoal: req.sessionUser?.role === "broker" ? 1 : brokers.length,
      };

      res.json(stats);
    } catch (error) {
      console.error("Error getting dashboard stats:", error);
      res.status(500).json({ error: "Failed to get dashboard stats" });
    }
  });

  // Leaderboard Endpoint
  app.get("/api/dashboard/leaderboard", requireAuth, async (req, res) => {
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
  app.get("/api/dashboard/breakdown", requireAuth, async (req, res) => {
    try {
      let activities = await storage.getAllActivities();

      // Filter activities based on user role
      if (req.sessionUser?.role === "broker" && req.sessionUser?.brokerId) {
        activities = activities.filter(a => a.brokerId === req.sessionUser?.brokerId);
      }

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
  app.get("/api/dashboard/activities", requireAuth, async (req, res) => {
    try {
      let activities = await storage.getAllActivities(20);
      
      // Filter activities based on user role
      if (req.sessionUser?.role === "broker" && req.sessionUser?.brokerId) {
        activities = activities.filter(a => a.brokerId === req.sessionUser?.brokerId);
      }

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
  app.get("/api/leads", requireAuth, async (req, res) => {
    try {
      let leads = await storage.getAllLeads();
      
      // Filter leads based on user role
      if (req.sessionUser?.role === "broker" && req.sessionUser?.brokerId) {
        leads = leads.filter(l => l.assignedTo === req.sessionUser?.brokerId);
      }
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

  // GHL Debug Endpoint - Ver estado y respuesta cruda del MCP
  app.get("/api/ghl/debug", async (req, res) => {
    try {
      if (!ghlClient) {
        return res.json({
          error: "GHL Client not initialized",
          token: "NOT CONFIGURED",
          locationId: "NOT CONFIGURED",
        });
      }

      const tokenMasked = process.env.GHL_PRIVATE_TOKEN 
        ? process.env.GHL_PRIVATE_TOKEN.substring(0, 10) + "..." + process.env.GHL_PRIVATE_TOKEN.substring(process.env.GHL_PRIVATE_TOKEN.length - 4)
        : "NOT SET";

      res.json({
        ghlConnected: ghlClient.isConnected,
        tokenMasked,
        locationId: process.env.GHL_LOCATION_ID || "NOT SET",
        endpoint: "https://services.leadconnectorhq.com/mcp/",
        message: "GHL Debug Info - Check server logs for [GHL MCP] messages",
      });
    } catch (error) {
      res.status(500).json({ error: error instanceof Error ? error.message : "Unknown error" });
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
  app.post("/api/ghl/sync", requireAuth, async (req, res) => {
    try {
      if (!ghlClient) {
        return res.status(503).json({ error: "GHL client not available - check credentials" });
      }

      console.log(`[GHL Sync] Manual sync triggered by ${req.sessionUser?.email}`);
      const result = await ghlSyncService.syncAll();
      console.log(`[GHL Sync] Manual sync completed: ${result.contactsSynced} contacts, ${result.opportunitiesSynced} opportunities`);
      
      // Invalidate AI cache after sync
      await invalidateCacheForEntities({ invalidateAll: true });
      
      res.json(result);
    } catch (error) {
      console.error("Error syncing with GHL:", error);
      res.status(500).json({ error: "Failed to sync with GHL" });
    }
  });

  // AI Query Endpoint - Natural language queries orchestrated by Claude
  app.post("/api/ai/query", requireAuth, async (req, res) => {
    try {
      const { query, cacheType, conversationContext, bypassCache } = req.body;

      if (!query || typeof query !== "string") {
        return res.status(400).json({ error: "Query is required and must be a string" });
      }

      console.log(`[AI Query] Processing query from ${req.sessionUser?.email}: ${query}`);

      const result = await processAIQuery({
        query,
        userId: req.sessionUser?.id,
        cacheType: cacheType || "general",
        conversationContext,
        bypassCache: bypassCache || false,
      });

      res.json(result);
    } catch (error) {
      console.error("Error processing AI query:", error);
      res.status(500).json({ 
        error: "Failed to process AI query",
        details: error instanceof Error ? error.message : "Unknown error",
      });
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
