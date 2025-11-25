import type { Express } from "express";
import { createServer, type Server } from "http";
import { WebSocketServer, WebSocket } from "ws";
import { storage } from "./storage";
import { generateSalesScript } from "./lib/openai";
import { ghlClient } from "./lib/mcp-client";
import { ghlSyncService } from "./lib/ghl-sync";
import { seedDatabase } from "./lib/seed";
import { authMiddleware, requireAuth, requireAdmin, createSession, destroySession, getSession } from "./lib/auth";
import { processAIQuery, invalidateCacheForEntities } from "./lib/ai-orchestrator";
import type { DashboardStats, LeaderboardEntry, PointsBreakdown, SystemHealth, Broker, BrokerStats, Activity } from "@shared/schema";
import { calculatePointsBreakdown, calculateDetailedBreakdown, ACTIVITY_TYPES, getPointsForActivity } from "../shared/points-config";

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

  // Helper function to parse date range from query params
  function parseDateRange(req: any): { startDate: Date | null; endDate: Date | null } {
    const { startDate, endDate } = req.query;
    return {
      startDate: startDate ? new Date(startDate as string) : null,
      endDate: endDate ? new Date(endDate as string) : null,
    };
  }
  
  // Helper function to filter activities by date range
  function filterActivitiesByDateRange(activities: Activity[], startDate: Date | null, endDate: Date | null): Activity[] {
    if (!startDate && !endDate) return activities;
    
    return activities.filter(activity => {
      const activityDate = new Date(activity.createdAt);
      if (startDate && activityDate < startDate) return false;
      if (endDate && activityDate > endDate) return false;
      return true;
    });
  }

  // Dashboard Stats Endpoint
  app.get("/api/dashboard/stats", requireAuth, async (req, res) => {
    try {
      const { startDate, endDate } = parseDateRange(req);
      const brokers = await storage.getAllBrokers();
      let activities = await storage.getAllActivities();

      // Filter by date range
      activities = filterActivitiesByDateRange(activities, startDate, endDate);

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
      const { startDate, endDate } = parseDateRange(req);
      const brokers = await storage.getAllBrokers();
      let activities = await storage.getAllActivities();
      
      // Filter by date range
      activities = filterActivitiesByDateRange(activities, startDate, endDate);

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
      const { startDate, endDate } = parseDateRange(req);
      let activities = await storage.getAllActivities();
      
      // Filter by date range
      activities = filterActivitiesByDateRange(activities, startDate, endDate);

      // Filter activities based on user role
      if (req.sessionUser?.role === "broker" && req.sessionUser?.brokerId) {
        activities = activities.filter(a => a.brokerId === req.sessionUser?.brokerId);
      }

      // presentations = all client-facing remote/physical activities (not counting apartados or sales)
      const presentationTypes = [
        "zoom_broker", "eventos_broker", "zoom_inmobiliarias", "zoom_cliente",
        "fisica_broker", "fisica_inmobiliarias", "fisica_cliente"
      ];
      const breakdown: PointsBreakdown = {
        presentations: activities.filter(a => presentationTypes.includes(a.activityType)).length,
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
      const { startDate, endDate } = parseDateRange(req);
      let activities = await storage.getAllActivities();
      
      // Filter by date range first
      activities = filterActivitiesByDateRange(activities, startDate, endDate);
      
      // Limit to 20 most recent within the range
      activities = activities.slice(0, 20);
      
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

  // Leads Endpoint with Filters
  app.get("/api/leads", requireAuth, async (req, res) => {
    try {
      const { startDate, endDate } = parseDateRange(req);
      const { brokerId, pipelineStage, status } = req.query;
      
      // Build filters
      const filters: { 
        startDate?: Date; 
        endDate?: Date; 
        brokerId?: string; 
        pipelineStage?: string;
        status?: string;
      } = {};
      
      if (startDate) filters.startDate = startDate;
      if (endDate) filters.endDate = endDate;
      if (pipelineStage) filters.pipelineStage = pipelineStage as string;
      if (status) filters.status = status as string;
      
      // For brokers, always filter by their own ID
      if (req.sessionUser?.role === "broker" && req.sessionUser?.brokerId) {
        filters.brokerId = req.sessionUser.brokerId;
      } else if (brokerId) {
        // Admins can filter by broker
        filters.brokerId = brokerId as string;
      }
      
      const leads = await storage.getLeadsWithFilters(filters);
      
      // Enrich with broker data
      const brokers = await storage.getAllBrokers();
      const brokerMap = new Map(brokers.map(b => [b.id, b]));
      
      const enrichedLeads = leads.map(lead => ({
        ...lead,
        broker: lead.assignedTo ? brokerMap.get(lead.assignedTo) : null,
      }));
      
      res.json(enrichedLeads);
    } catch (error) {
      console.error("Error getting leads:", error);
      res.status(500).json({ error: "Failed to get leads" });
    }
  });

  // Get Single Lead with Details
  app.get("/api/leads/:id", requireAuth, async (req, res) => {
    try {
      const { id } = req.params;
      const lead = await storage.getLead(id);
      
      if (!lead) {
        return res.status(404).json({ error: "Lead not found" });
      }
      
      // Check access for brokers
      if (req.sessionUser?.role === "broker" && 
          req.sessionUser?.brokerId && 
          lead.assignedTo !== req.sessionUser.brokerId) {
        return res.status(403).json({ error: "Access denied" });
      }
      
      // Get broker info
      const broker = lead.assignedTo ? await storage.getBroker(lead.assignedTo) : null;
      
      // Get related activities
      const activities = lead.assignedTo ? await storage.getActivitiesByBroker(lead.assignedTo) : [];
      const leadActivities = activities.filter(a => a.leadId === lead.id).slice(0, 10);
      
      res.json({
        ...lead,
        broker,
        recentActivities: leadActivities,
      });
    } catch (error) {
      console.error("Error getting lead:", error);
      res.status(500).json({ error: "Failed to get lead" });
    }
  });

  // Lead AI Analysis Endpoint
  app.get("/api/leads/:id/analysis", requireAuth, async (req, res) => {
    try {
      const { id } = req.params;
      const lead = await storage.getLead(id);
      
      if (!lead) {
        return res.status(404).json({ error: "Lead not found" });
      }
      
      // Check access for brokers
      if (req.sessionUser?.role === "broker" && 
          req.sessionUser?.brokerId && 
          lead.assignedTo !== req.sessionUser.brokerId) {
        return res.status(403).json({ error: "Access denied" });
      }
      
      // Use AI orchestrator to analyze the lead
      const analysisQuery = `Analiza el lead "${lead.name}" con los siguientes datos:
- Fuente: ${lead.source}
- Presupuesto: $${lead.budget?.toLocaleString() || 'No especificado'}
- Intención de compra: ${lead.aiIntent || 'No calculada'}%
- Sentimiento: ${lead.aiSentiment || 'Desconocido'}
- Intereses: ${Array.isArray(lead.interests) ? (lead.interests as string[]).join(', ') : 'No especificados'}
- Notas: ${lead.notes || 'Sin notas'}

Proporciona:
1. Un análisis del sentimiento y nivel de interés
2. Puntos clave para la conversación de ventas
3. Recomendación de próxima acción
4. Urgencia (alta/media/baja)`;

      const aiResult = await processAIQuery({ query: analysisQuery, cacheType: "analytics" });
      
      // Parse AI response into structured format
      const analysis = {
        sentiment: lead.aiSentiment || "neutral",
        intentScore: lead.aiIntent || 50,
        keyPoints: Array.isArray(lead.aiKeyPoints) ? (lead.aiKeyPoints as string[]) : [
          "Cliente interesado en propiedades de inversión",
          "Presupuesto alineado con oferta",
          "Buena disposición para agendar visita"
        ],
        recommendation: lead.aiRecommendation || aiResult.answer?.split('\n')[0] || "Contactar al cliente para agendar presentación",
        conversationSummary: lead.conversationSummary || aiResult.answer,
        suggestedNextAction: {
          type: lead.nextActionType || "call",
          description: lead.nextActionDescription || "Llamar para dar seguimiento",
          urgency: (lead.aiIntent || 0) > 70 ? "high" as const : (lead.aiIntent || 0) > 40 ? "medium" as const : "low" as const,
        },
      };
      
      res.json(analysis);
    } catch (error) {
      console.error("Error analyzing lead:", error);
      res.status(500).json({ error: "Failed to analyze lead" });
    }
  });

  // Update Lead Notes
  app.patch("/api/leads/:id/notes", requireAuth, async (req, res) => {
    try {
      const { id } = req.params;
      const { notes } = req.body;
      
      const lead = await storage.getLead(id);
      if (!lead) {
        return res.status(404).json({ error: "Lead not found" });
      }
      
      // Check access for brokers
      if (req.sessionUser?.role === "broker" && 
          req.sessionUser?.brokerId && 
          lead.assignedTo !== req.sessionUser.brokerId) {
        return res.status(403).json({ error: "Access denied" });
      }
      
      const updated = await storage.updateLead(id, { notes });
      res.json(updated);
    } catch (error) {
      console.error("Error updating lead notes:", error);
      res.status(500).json({ error: "Failed to update notes" });
    }
  });

  // Generate AI Script Endpoint
  app.post("/api/leads/generate-script", requireAuth, async (req, res) => {
    try {
      const { leadId, save } = req.body;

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

      // Save script to database if requested
      if (save) {
        await storage.createScript({
          leadId: lead.id,
          leadName: lead.name,
          content: script,
          generatedBy: req.sessionUser?.id || null,
        });
      }

      res.json({ script });
    } catch (error) {
      console.error("Error generating script:", error);
      res.status(500).json({ error: "Failed to generate script" });
    }
  });

  // === SAVED SCRIPTS ENDPOINTS ===

  // Get all saved scripts
  app.get("/api/scripts", requireAuth, async (req, res) => {
    try {
      const scripts = await storage.getAllScripts();

      // Enrich with lead data
      const enrichedScripts = await Promise.all(
        scripts.map(async (script) => {
          const lead = await storage.getLead(script.leadId);
          return {
            ...script,
            lead: lead || null,
          };
        })
      );

      res.json(enrichedScripts);
    } catch (error) {
      console.error("Error getting scripts:", error);
      res.status(500).json({ error: "Failed to get scripts" });
    }
  });

  // Save a new script
  app.post("/api/scripts", requireAuth, async (req, res) => {
    try {
      const { leadId, leadName, content } = req.body;

      if (!leadId || !content) {
        return res.status(400).json({ error: "leadId and content are required" });
      }

      const script = await storage.createScript({
        leadId,
        leadName: leadName || "Lead",
        content,
        generatedBy: req.sessionUser?.id || null,
      });

      res.status(201).json(script);
    } catch (error) {
      console.error("Error saving script:", error);
      res.status(500).json({ error: "Failed to save script" });
    }
  });

  // Delete a script
  app.delete("/api/scripts/:id", requireAuth, async (req, res) => {
    try {
      const { id } = req.params;
      await storage.deleteScript(id);
      res.json({ success: true });
    } catch (error) {
      console.error("Error deleting script:", error);
      res.status(500).json({ error: "Failed to delete script" });
    }
  });

  // === CALL HISTORY ENDPOINTS ===

  // Get all calls
  app.get("/api/calls", requireAuth, async (req, res) => {
    try {
      const limit = parseInt(req.query.limit as string) || 50;

      // Filter by broker for non-admin users
      let calls;
      if (req.sessionUser?.role === "broker" && req.sessionUser?.brokerId) {
        calls = await storage.getCallsByBroker(req.sessionUser.brokerId);
      } else {
        calls = await storage.getAllCalls(limit);
      }

      // Enrich with broker data
      const brokers = await storage.getAllBrokers();
      const brokerMap = new Map(brokers.map((b) => [b.id, b]));

      const enrichedCalls = calls.map((call) => ({
        ...call,
        broker: brokerMap.get(call.brokerId) || null,
      }));

      res.json(enrichedCalls);
    } catch (error) {
      console.error("Error getting calls:", error);
      res.status(500).json({ error: "Failed to get calls" });
    }
  });

  // Get call statistics
  app.get("/api/calls/stats", requireAuth, async (req, res) => {
    try {
      let calls;
      if (req.sessionUser?.role === "broker" && req.sessionUser?.brokerId) {
        calls = await storage.getCallsByBroker(req.sessionUser.brokerId);
      } else {
        calls = await storage.getAllCalls(1000);
      }

      // Calculate stats
      const today = new Date();
      today.setHours(0, 0, 0, 0);

      const callsToday = calls.filter((c) => new Date(c.createdAt) >= today);
      const completedCalls = calls.filter((c) => c.status === "completed");
      const totalDuration = completedCalls.reduce((sum, c) => sum + (c.duration || 0), 0);
      const avgDuration = completedCalls.length > 0 ? Math.round(totalDuration / completedCalls.length) : 0;

      res.json({
        totalCalls: calls.length,
        callsToday: callsToday.length,
        completedCalls: completedCalls.length,
        missedCalls: calls.filter((c) => c.status === "missed").length,
        scheduledCalls: calls.filter((c) => c.status === "scheduled").length,
        averageDuration: avgDuration,
        totalDuration,
      });
    } catch (error) {
      console.error("Error getting call stats:", error);
      res.status(500).json({ error: "Failed to get call stats" });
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

  // Broker Stats Endpoint - Detailed statistics for a single broker
  app.get("/api/brokers/:id/stats", requireAuth, async (req, res) => {
    try {
      const { id } = req.params;
      
      // Get the broker
      const broker = await storage.getBroker(id);
      if (!broker) {
        return res.status(404).json({ error: "Broker not found" });
      }

      // Get all brokers for comparison
      const allBrokers = await storage.getAllBrokers();
      const allActivities = await storage.getAllActivities();

      // Get activities for this broker, sorted by date (most recent first)
      const brokerActivities = allActivities
        .filter(a => a.brokerId === id)
        .sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());
      
      // Calculate points using the centralized config (recalculate to ensure consistency)
      const totalPoints = brokerActivities.reduce((sum, a) => {
        // Use stored points if available and valid, otherwise recalculate from config
        const configPoints = getPointsForActivity(a.activityType);
        return sum + (a.pointsAwarded > 0 ? a.pointsAwarded : configPoints);
      }, 0);
      
      // Calculate breakdown by category and type
      const breakdownByCategory = calculatePointsBreakdown(brokerActivities);
      const breakdownByType = calculateDetailedBreakdown(brokerActivities);

      // Calculate rank among all brokers
      const brokerPointsMap = new Map<string, number>();
      allActivities.forEach(activity => {
        const configPoints = getPointsForActivity(activity.activityType);
        const points = activity.pointsAwarded > 0 ? activity.pointsAwarded : configPoints;
        const current = brokerPointsMap.get(activity.brokerId) || 0;
        brokerPointsMap.set(activity.brokerId, current + points);
      });

      const sortedPoints = Array.from(brokerPointsMap.entries())
        .sort((a, b) => b[1] - a[1]);
      const rank = sortedPoints.findIndex(([brokerId]) => brokerId === id) + 1;

      // Calculate team comparison
      const allPoints = Array.from(brokerPointsMap.values());
      const averagePoints = allPoints.length > 0 
        ? allPoints.reduce((a, b) => a + b, 0) / allPoints.length 
        : 0;
      const percentile = allPoints.length > 0
        ? (allPoints.filter(p => p < totalPoints).length / allPoints.length) * 100
        : 50;

      // Get recent activities (last 10, already sorted by date)
      const recentActivities = brokerActivities.slice(0, 10);

      const stats: BrokerStats = {
        broker,
        totalPoints,
        rank,
        totalActivities: brokerActivities.length,
        monthlyGoalProgress: Math.min(100, (totalPoints / broker.monthlyGoalPoints) * 100),
        breakdownByCategory,
        breakdownByType,
        recentActivities,
        comparisonToTeam: {
          averagePoints: Math.round(averagePoints),
          percentile: Math.round(percentile),
          aboveAverage: totalPoints > averagePoints,
        },
      };

      res.json(stats);
    } catch (error) {
      console.error("Error getting broker stats:", error);
      res.status(500).json({ error: "Failed to get broker stats" });
    }
  });

  // AI Suggestions for Broker Improvement
  app.get("/api/brokers/:id/ai-suggestions", requireAuth, async (req, res) => {
    try {
      const { id } = req.params;
      
      // Get broker and their activities
      const broker = await storage.getBroker(id);
      if (!broker) {
        return res.status(404).json({ error: "Broker not found" });
      }

      const brokerActivities = await storage.getActivitiesByBroker(id);
      const allActivities = await storage.getAllActivities();
      const allBrokers = await storage.getAllBrokers();

      // Prepare data for AI analysis
      const activityCounts: Record<string, number> = {};
      brokerActivities.forEach(a => {
        activityCounts[a.activityType] = (activityCounts[a.activityType] || 0) + 1;
      });

      const totalPoints = brokerActivities.reduce((sum, a) => sum + a.pointsAwarded, 0);
      const goalProgress = (totalPoints / broker.monthlyGoalPoints) * 100;

      // Calculate team averages for comparison
      const teamAverages: Record<string, number> = {};
      const brokerCounts = allBrokers.length;
      allActivities.forEach(a => {
        teamAverages[a.activityType] = (teamAverages[a.activityType] || 0) + 1;
      });
      Object.keys(teamAverages).forEach(key => {
        teamAverages[key] = teamAverages[key] / brokerCounts;
      });

      // Use AI to generate personalized suggestions
      // Safe access to ACTIVITY_TYPES with fallback for unknown types
      const getActivityLabel = (type: string): string => {
        const config = ACTIVITY_TYPES[type];
        return config?.labelEs || type.replace(/_/g, ' ');
      };
      const getActivityPoints = (type: string): number => {
        const config = ACTIVITY_TYPES[type];
        return config?.points || 0;
      };

      const query = `Analiza el desempeño de ${broker.name} y genera 3-5 sugerencias específicas y accionables para mejorar.

DATOS DEL BROKER:
- Nombre: ${broker.name}
- Puntos actuales: ${totalPoints}
- Meta mensual: ${broker.monthlyGoalPoints}
- Progreso: ${goalProgress.toFixed(1)}%
- Total actividades: ${brokerActivities.length}

DESGLOSE DE ACTIVIDADES:
${Object.entries(activityCounts).map(([type, count]) => {
  return `- ${getActivityLabel(type)}: ${count} (${getActivityPoints(type) * count} pts)`;
}).join('\n')}

COMPARACIÓN CON EQUIPO (promedios):
${Object.entries(teamAverages).map(([type, avg]) => {
  const brokerCount = activityCounts[type] || 0;
  const diff = brokerCount - avg;
  return `- ${getActivityLabel(type)}: Broker ${brokerCount} vs Promedio ${avg.toFixed(1)} (${diff > 0 ? '+' : ''}${diff.toFixed(1)})`;
}).join('\n')}

TABLA DE PUNTOS (para contexto):
- Zoom Broker: 1 pt, Eventos Broker: 1 pt
- Zoom Inmobiliarias: 2 pts, Zoom Cliente: 3 pts
- Física Broker: 3 pts, Física Inmobiliarias: 4 pts, Física Cliente: 5 pts
- Apartado: 10 pts, Venta Compartida: 5 pts, Venta Propia: 10 pts

Genera sugerencias específicas considerando:
1. Actividades de alto valor que debería hacer más
2. Si está cerca de la meta o muy lejos
3. Comparación con el equipo
4. Oportunidades de mejora realistas

Responde SOLO con un JSON array de strings con las sugerencias en español:`;

      const result = await processAIQuery({
        query,
        userId: req.sessionUser?.id,
        cacheType: "analytics",
        bypassCache: false,
      });

      // Parse suggestions from AI response
      let suggestions: string[] = [];
      try {
        // Try to extract JSON array from response
        const jsonMatch = result.answer.match(/\[[\s\S]*?\]/);
        if (jsonMatch) {
          suggestions = JSON.parse(jsonMatch[0]);
        } else {
          // Fall back to extracting bullet points
          suggestions = result.answer
            .split('\n')
            .filter(line => line.trim().startsWith('-') || line.trim().match(/^\d+\./))
            .map(line => line.replace(/^[-\d.]+\s*/, '').trim())
            .filter(s => s.length > 10);
        }
      } catch (e) {
        console.warn("[AI Suggestions] Failed to parse AI response, using fallback");
        suggestions = [
          "Incrementa las visitas físicas con clientes finales (5 pts cada una)",
          "Enfócate en actividades de alto valor como apartados (10 pts)",
          "Balancea tu tiempo entre networking y cierres",
        ];
      }

      res.json({
        brokerId: id,
        brokerName: broker.name,
        suggestions,
        fromCache: result.fromCache,
        analysisDate: new Date().toISOString(),
      });
    } catch (error) {
      console.error("Error generating AI suggestions:", error);
      res.status(500).json({ error: "Failed to generate AI suggestions" });
    }
  });

  // All Brokers Endpoint
  app.get("/api/brokers", requireAuth, async (req, res) => {
    try {
      const brokers = await storage.getAllBrokers();
      res.json(brokers);
    } catch (error) {
      console.error("Error getting brokers:", error);
      res.status(500).json({ error: "Failed to get brokers" });
    }
  });

  // Data Validation / Reconciliation Endpoint - Admin Only
  app.get("/api/validation/reconcile", requireAdmin, async (req, res) => {
    try {
      const discrepancies: Array<{
        entity: string;
        field: string;
        localValue: any;
        ghlValue: any;
        severity: "warning" | "error";
        suggestion: string;
      }> = [];

      // Get local data
      const localLeads = await storage.getAllLeads();
      const localBrokers = await storage.getAllBrokers();
      const localActivities = await storage.getAllActivities();

      // Get GHL data if connected
      let ghlContacts: any[] = [];
      let ghlOpportunities: any[] = [];

      if (ghlClient?.isConnected) {
        try {
          const contactsResult = await ghlClient.executeTool("contacts_get-contacts", {
            locationId: process.env.GHL_LOCATION_ID,
            limit: 100,
          });
          if (contactsResult.success && contactsResult.data?.contacts) {
            ghlContacts = contactsResult.data.contacts;
          }

          const oppsResult = await ghlClient.executeTool("opportunities_search-opportunity", {
            locationId: process.env.GHL_LOCATION_ID,
          });
          if (oppsResult.success && oppsResult.data?.opportunities) {
            ghlOpportunities = oppsResult.data.opportunities;
          }
        } catch (error) {
          console.error("[Validation] Error fetching GHL data:", error);
        }
      }

      // Calculate local statistics
      const localStats = {
        totalLeads: localLeads.length,
        totalBrokers: localBrokers.length,
        totalActivities: localActivities.length,
        totalPoints: localActivities.reduce((sum, a) => sum + a.pointsAwarded, 0),
        salesCount: localActivities.filter(a => 
          a.activityType === "venta_propia" || a.activityType === "venta_compartida"
        ).length,
        apartadosCount: localActivities.filter(a => a.activityType === "apartado").length,
      };

      // Calculate GHL statistics
      const ghlStats = {
        totalContacts: ghlContacts.length,
        totalOpportunities: ghlOpportunities.length,
        wonOpportunities: ghlOpportunities.filter((o: any) => 
          o.status === "won" || o.pipelineStageId?.toLowerCase().includes("won")
        ).length,
      };

      // Check for discrepancies
      
      // 1. Check lead count vs GHL contacts
      if (ghlStats.totalContacts > 0) {
        const diff = Math.abs(localStats.totalLeads - ghlStats.totalContacts);
        if (diff > 5) {
          discrepancies.push({
            entity: "leads",
            field: "count",
            localValue: localStats.totalLeads,
            ghlValue: ghlStats.totalContacts,
            severity: diff > 10 ? "error" : "warning",
            suggestion: "Sincronizar leads con GHL para asegurar datos actualizados",
          });
        }
      }

      // 2. Check sales count vs GHL won opportunities
      if (ghlStats.wonOpportunities > 0 || localStats.salesCount > 0) {
        if (localStats.salesCount !== ghlStats.wonOpportunities) {
          discrepancies.push({
            entity: "ventas",
            field: "count",
            localValue: localStats.salesCount,
            ghlValue: ghlStats.wonOpportunities,
            severity: "error",
            suggestion: "Las ventas registradas no coinciden con oportunidades ganadas en GHL. Revisar atribución de ventas.",
          });
        }
      }

      // 3. Check for leads without proper activity attribution
      const leadsWithActivities = new Set(localActivities.map(a => a.leadId).filter(Boolean));
      const leadsWithoutActivities = localLeads.filter(l => !leadsWithActivities.has(l.id));
      if (leadsWithoutActivities.length > localLeads.length * 0.3) {
        discrepancies.push({
          entity: "leads",
          field: "activities",
          localValue: leadsWithoutActivities.length,
          ghlValue: "N/A",
          severity: "warning",
          suggestion: `${leadsWithoutActivities.length} leads sin actividades registradas. Considerar sincronizar calendario de GHL.`,
        });
      }

      // 4. Check broker activity distribution
      const brokerActivityCounts = new Map<string, number>();
      localActivities.forEach(a => {
        brokerActivityCounts.set(a.brokerId, (brokerActivityCounts.get(a.brokerId) || 0) + 1);
      });

      const brokersWithZeroActivities = localBrokers.filter(b => !brokerActivityCounts.has(b.id));
      if (brokersWithZeroActivities.length > 0) {
        discrepancies.push({
          entity: "brokers",
          field: "activities",
          localValue: brokersWithZeroActivities.map(b => b.name),
          ghlValue: "N/A",
          severity: "warning",
          suggestion: `${brokersWithZeroActivities.length} brokers sin actividades. Verificar si están activos.`,
        });
      }

      // 5. Check for duplicate leads (same email)
      const emailCounts = new Map<string, number>();
      localLeads.forEach(l => {
        if (l.email) {
          emailCounts.set(l.email, (emailCounts.get(l.email) || 0) + 1);
        }
      });
      const duplicateEmails = Array.from(emailCounts.entries())
        .filter(([_, count]) => count > 1)
        .map(([email]) => email);

      if (duplicateEmails.length > 0) {
        discrepancies.push({
          entity: "leads",
          field: "duplicates",
          localValue: duplicateEmails,
          ghlValue: "N/A",
          severity: "warning",
          suggestion: `${duplicateEmails.length} emails duplicados encontrados. Considerar consolidar registros.`,
        });
      }

      // Calculate health score (0-100)
      const maxPenalty = 100;
      let penalty = 0;
      discrepancies.forEach(d => {
        penalty += d.severity === "error" ? 20 : 10;
      });
      const healthScore = Math.max(0, maxPenalty - penalty);

      // Automatically create alerts for critical discrepancies
      const createAlerts = req.query.createAlerts === "true";
      if (createAlerts && discrepancies.length > 0) {
        for (const d of discrepancies) {
          if (d.severity === "error") {
            await storage.createAlert({
              alertType: "count_mismatch",
              severity: "critical",
              entity: d.entity,
              localValue: JSON.stringify(d.localValue),
              ghlValue: JSON.stringify(d.ghlValue),
              message: d.suggestion,
            });
          }
        }
      }

      res.json({
        timestamp: new Date().toISOString(),
        ghlConnected: ghlClient?.isConnected || false,
        healthScore,
        localStats,
        ghlStats,
        discrepancies,
        summary: {
          total: discrepancies.length,
          errors: discrepancies.filter(d => d.severity === "error").length,
          warnings: discrepancies.filter(d => d.severity === "warning").length,
        },
      });
    } catch (error) {
      console.error("Error running validation:", error);
      res.status(500).json({ error: "Failed to run validation" });
    }
  });

  // === DISCREPANCY ALERTS ENDPOINTS ===
  
  // Get all open alerts (admin only)
  app.get("/api/alerts", requireAdmin, async (req, res) => {
    try {
      const alerts = await storage.getOpenAlerts();
      res.json(alerts);
    } catch (error) {
      console.error("Error getting alerts:", error);
      res.status(500).json({ error: "Failed to get alerts" });
    }
  });
  
  // Get alert history (admin only)
  app.get("/api/alerts/history", requireAdmin, async (req, res) => {
    try {
      const limit = parseInt(req.query.limit as string) || 50;
      const alerts = await storage.getAllAlerts(limit);
      res.json(alerts);
    } catch (error) {
      console.error("Error getting alert history:", error);
      res.status(500).json({ error: "Failed to get alert history" });
    }
  });
  
  // Resolve an alert (admin only)
  app.post("/api/alerts/:id/resolve", requireAdmin, async (req, res) => {
    try {
      const { id } = req.params;
      const userId = req.sessionUser?.id;
      
      if (!userId) {
        return res.status(401).json({ error: "User not found" });
      }
      
      const resolved = await storage.resolveAlert(id, userId);
      if (!resolved) {
        return res.status(404).json({ error: "Alert not found" });
      }
      
      res.json(resolved);
    } catch (error) {
      console.error("Error resolving alert:", error);
      res.status(500).json({ error: "Failed to resolve alert" });
    }
  });
  
  // Create alert manually or from validation (admin only)
  app.post("/api/alerts", requireAdmin, async (req, res) => {
    try {
      const alert = await storage.createAlert(req.body);
      res.status(201).json(alert);
    } catch (error) {
      console.error("Error creating alert:", error);
      res.status(500).json({ error: "Failed to create alert" });
    }
  });
  
  // === SYNC LOGS ENDPOINTS ===
  
  // Get recent sync logs (admin only)
  app.get("/api/sync/logs", requireAdmin, async (req, res) => {
    try {
      const limit = parseInt(req.query.limit as string) || 20;
      const logs = await storage.getRecentSyncLogs(limit);
      res.json(logs);
    } catch (error) {
      console.error("Error getting sync logs:", error);
      res.status(500).json({ error: "Failed to get sync logs" });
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
