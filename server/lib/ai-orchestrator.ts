/**
 * AI Orchestrator using Claude via Replit AI Integrations
 * Analyzes natural language queries and orchestrates GHL MCP tool calls
 */

import Anthropic from "@anthropic-ai/sdk";
import { createHash } from "crypto";
import { db } from "../db";
import { aiCache } from "@shared/schema";
import { eq, and, gte, sql as drizzleSql } from "drizzle-orm";
import { ghlClient } from "./mcp-client";
import { formatToolsForClaude, findToolByName, GHL_TOOLS_REGISTRY } from "./ghl-tools-registry";

// Initialize Anthropic client with Replit AI Integrations
// No API key needed - automatically managed by Replit
const anthropic = new Anthropic({
  apiKey: process.env.AI_INTEGRATIONS_ANTHROPIC_API_KEY || "",
});

const CACHE_TTL_HOURS = 24; // Cache expires after 24 hours
const CLAUDE_MODEL = "claude-sonnet-4-20250514";

interface AIQueryOptions {
  query: string;
  userId?: string;
  cacheType?: "script" | "analytics" | "report" | "general";
  conversationContext?: string;
  bypassCache?: boolean;
}

interface AIQueryResult {
  answer: string;
  toolsUsed: string[];
  rawData: any[];
  fromCache: boolean;
  relatedContactIds?: string[];
  relatedOpportunityIds?: string[];
}

/**
 * Normalize query for consistent cache hashing
 */
function normalizeQuery(query: string): string {
  return query
    .toLowerCase()
    .trim()
    .replace(/\s+/g, " ")
    .replace(/[¿?¡!]/g, "");
}

/**
 * Generate hash for cache key
 */
function hashQuery(normalizedQuery: string, cacheType: string): string {
  const input = `${cacheType}:${normalizedQuery}`;
  return createHash("sha256").update(input).digest("hex");
}

/**
 * Check if cache entry exists and is valid
 */
async function getCachedResult(queryHash: string): Promise<AIQueryResult | null> {
  try {
    const cacheEntry = await db
      .select()
      .from(aiCache)
      .where(
        and(
          eq(aiCache.queryHash, queryHash),
          gte(aiCache.expiresAt, new Date())
        )
      )
      .limit(1);

    if (cacheEntry.length === 0) {
      return null;
    }

    const entry = cacheEntry[0];

    // Update access metrics
    await db
      .update(aiCache)
      .set({
        lastAccessedAt: new Date(),
        accessCount: drizzleSql`${aiCache.accessCount} + 1`,
      })
      .where(eq(aiCache.id, entry.id));

    console.log(`[AI Orchestrator] Cache HIT for query: ${entry.originalQuery}`);

    return {
      answer: entry.aiSummary,
      toolsUsed: Array.isArray(entry.toolsCalled) ? entry.toolsCalled : [],
      rawData: Array.isArray(entry.rawData) ? entry.rawData : [],
      fromCache: true,
      relatedContactIds: Array.isArray(entry.relatedContactIds) ? entry.relatedContactIds : undefined,
      relatedOpportunityIds: Array.isArray(entry.relatedOpportunityIds) ? entry.relatedOpportunityIds : undefined,
    };
  } catch (error) {
    console.error("[AI Orchestrator] Error checking cache:", error);
    return null;
  }
}

/**
 * Extract entity IDs from tool results for cache invalidation
 */
function extractEntityIds(toolResults: any[]): {
  contactIds: string[];
  opportunityIds: string[];
} {
  const contactIds = new Set<string>();
  const opportunityIds = new Set<string>();

  toolResults.forEach(result => {
    if (result.contacts) {
      result.contacts.forEach((c: any) => c.id && contactIds.add(c.id));
    }
    if (result.opportunities) {
      result.opportunities.forEach((o: any) => o.id && opportunityIds.add(o.id));
    }
    if (result.contact?.id) {
      contactIds.add(result.contact.id);
    }
    if (result.opportunity?.id) {
      opportunityIds.add(result.opportunity.id);
    }
  });

  return {
    contactIds: Array.from(contactIds),
    opportunityIds: Array.from(opportunityIds),
  };
}

/**
 * Main AI Orchestrator - processes natural language queries
 */
export async function processAIQuery(options: AIQueryOptions): Promise<AIQueryResult> {
  const { query, cacheType = "general", conversationContext, bypassCache = false } = options;

  // Step 0: Validate GHL client availability
  if (!ghlClient || !ghlClient.isConnected) {
    console.error("[AI Orchestrator] GHL client not available or not connected");
    throw new Error("GHL integration not available - please check system configuration");
  }

  // Step 1: Check cache
  const normalizedQuery = normalizeQuery(query);
  const queryHash = hashQuery(normalizedQuery, cacheType);

  if (!bypassCache) {
    const cachedResult = await getCachedResult(queryHash);
    if (cachedResult) {
      return cachedResult;
    }
  }

  // Redacted query for logging (hide sensitive info)
  const redactedQuery = query.length > 100 ? query.substring(0, 100) + "..." : query;
  console.log(`[AI Orchestrator] Processing new query (type: ${cacheType})`);

  // Step 2: Build Claude prompt with tool registry
  const toolsDescription = formatToolsForClaude();
  const systemPrompt = `You are an AI assistant for Selva Dentro, a luxury sustainable real estate development in Tulum, Mexico.

You have access to GoHighLevel CRM data through 21 specialized tools. Your job is to:
1. Understand the user's question
2. Decide which GHL tools to call (if any)
3. Execute the tools in the right order
4. Analyze the results
5. Provide a clear, concise answer in Spanish

${toolsDescription}

IMPORTANT GUIDELINES:
- Always respond in Spanish (the user's question might be in Spanish)
- Use the locationId: "crN2IhAuOBAl7D8324yI" for Selvadentro Tulum
- Call tools sequentially if one depends on another
- Provide specific, actionable insights
- If no tools are needed, just answer directly
- Format numbers as currency when relevant (MXN or USD)
- Be concise but helpful

When you need to call a tool, respond with:
TOOL_CALL: tool_name
PARAMS: {"param1": "value1", "param2": "value2"}

You can call multiple tools by repeating this pattern.
After all tool calls, provide your final answer starting with:
ANSWER: [your response in Spanish]`;

  // Step 3: Call Claude to analyze and decide which tools to use
  let claudeResponse: Anthropic.Messages.Message;
  try {
    claudeResponse = await anthropic.messages.create({
      model: CLAUDE_MODEL,
      max_tokens: 4096,
      system: systemPrompt,
      messages: [
        {
          role: "user",
          content: conversationContext
            ? `Contexto previo:\n${conversationContext}\n\nPregunta actual: ${query}`
            : query,
        },
      ],
    });
  } catch (error) {
    console.error("[AI Orchestrator] Claude API error:", error);
    throw new Error("Failed to process query with Claude");
  }

  // Step 4: Parse Claude's response to extract tool calls
  const responseText =
    claudeResponse.content[0].type === "text" ? claudeResponse.content[0].text : "";

  const toolCalls: Array<{ name: string; params: any }> = [];
  const toolCallRegex = /TOOL_CALL:\s*(\S+)\s*PARAMS:\s*(\{[^}]+\})/g;
  const toolCallMatches = responseText.matchAll(toolCallRegex);

  for (const match of toolCallMatches) {
    const toolName = match[1]?.trim();
    if (!toolName) {
      console.warn("[AI Orchestrator] Empty tool name in Claude response");
      continue;
    }
    
    let params: any = {};
    try {
      params = JSON.parse(match[2]);
    } catch (e) {
      console.warn(`[AI Orchestrator] Failed to parse params for ${toolName}, skipping tool call`);
      continue;
    }
    toolCalls.push({ name: toolName, params });
  }

  // Step 5: Execute tool calls via GHL MCP
  const toolResults: any[] = [];
  const toolsUsed: string[] = [];

  for (const toolCall of toolCalls) {
    const tool = findToolByName(toolCall.name);
    if (!tool) {
      console.warn(`[AI Orchestrator] Unknown tool: ${toolCall.name}`);
      continue;
    }

    console.log(`[AI Orchestrator] Calling tool: ${toolCall.name.substring(0, 50)}`);
    try {
      const result = await ghlClient.executeTool(toolCall.name, toolCall.params);
      if (result.success) {
        toolResults.push(result.data || {});
        toolsUsed.push(toolCall.name);
      } else {
        console.warn(`[AI Orchestrator] Tool returned error: ${result.error}`);
        toolResults.push({ error: result.error || "Unknown error" });
      }
    } catch (error) {
      console.error(`[AI Orchestrator] Tool call exception: ${toolCall.name}`, error);
      toolResults.push({ error: `Failed to execute tool` });
    }
  }

  // Step 6: If tools were called, ask Claude to synthesize the results
  let finalAnswer = responseText;

  if (toolResults.length > 0) {
    const synthesisPrompt = `Based on the following tool results, provide a clear, concise answer in Spanish to the user's question: "${query}"

Tool Results:
${toolResults.map((r, i) => `${toolsUsed[i]}: ${JSON.stringify(r, null, 2)}`).join("\n\n")}

Provide ONLY the final answer in Spanish, no tool calls needed.`;

    try {
      const synthesisResponse = await anthropic.messages.create({
        model: CLAUDE_MODEL,
        max_tokens: 2048,
        messages: [
          {
            role: "user",
            content: synthesisPrompt,
          },
        ],
      });

      finalAnswer =
        synthesisResponse.content[0].type === "text" ? synthesisResponse.content[0].text : "";
    } catch (error) {
      console.error("[AI Orchestrator] Synthesis error:", error);
      // Fall back to original response
    }
  } else {
    // Extract just the ANSWER part if no tools were called
    const answerMatch = responseText.match(/ANSWER:\s*(.+)/s);
    if (answerMatch) {
      finalAnswer = answerMatch[1].trim();
    }
  }

  // Step 7: Extract entity IDs for smart cache invalidation
  const { contactIds, opportunityIds } = extractEntityIds(toolResults);

  // Step 8: Cache the result
  const now = new Date();
  const expiresAt = new Date(now.getTime() + CACHE_TTL_HOURS * 60 * 60 * 1000);

  try {
    await db.insert(aiCache).values({
      queryHash,
      originalQuery: query,
      cacheType,
      toolsCalled: toolsUsed as any, // JSONB array of tool names
      rawData: toolResults as any, // JSONB array of tool responses
      aiSummary: finalAnswer,
      relatedContactIds: contactIds.length > 0 ? (contactIds as any) : null,
      relatedOpportunityIds: opportunityIds.length > 0 ? (opportunityIds as any) : null,
      conversationContext: conversationContext || null,
      expiresAt,
      lastAccessedAt: now,
      accessCount: 1,
    });

    console.log(`[AI Orchestrator] Cached result (TTL: ${CACHE_TTL_HOURS}h)`);
  } catch (error) {
    console.error("[AI Orchestrator] Failed to cache result:", error);
  }

  return {
    answer: finalAnswer,
    toolsUsed,
    rawData: toolResults,
    fromCache: false,
    relatedContactIds: contactIds.length > 0 ? contactIds : undefined,
    relatedOpportunityIds: opportunityIds.length > 0 ? opportunityIds : undefined,
  };
}

/**
 * Invalidate cache entries related to specific entities
 * Called after GHL sync to purge stale data
 */
export async function invalidateCacheForEntities(options: {
  contactIds?: string[];
  opportunityIds?: string[];
  invalidateAll?: boolean;
}) {
  const { contactIds, opportunityIds, invalidateAll } = options;

  try {
    if (invalidateAll) {
      // Invalidate all cache entries
      await db.update(aiCache).set({
        expiresAt: new Date(0), // Set to epoch = expired
      });
      console.log("[AI Orchestrator] Invalidated ALL cache entries");
      return;
    }

    // Invalidate entries related to specific entities
    let invalidatedCount = 0;

    if (contactIds && contactIds.length > 0) {
      // This is a simplified approach - in production you'd use proper JSONB queries
      const entries = await db.select().from(aiCache);
      const entriesToInvalidate = entries.filter(entry => {
        const related = Array.isArray(entry.relatedContactIds) ? entry.relatedContactIds : [];
        return contactIds.some(id => related.includes(id));
      });

      for (const entry of entriesToInvalidate) {
        await db
          .update(aiCache)
          .set({ expiresAt: new Date(0) })
          .where(eq(aiCache.id, entry.id));
        invalidatedCount++;
      }
    }

    if (opportunityIds && opportunityIds.length > 0) {
      const entries = await db.select().from(aiCache);
      const entriesToInvalidate = entries.filter(entry => {
        const related = Array.isArray(entry.relatedOpportunityIds) ? entry.relatedOpportunityIds : [];
        return opportunityIds.some(id => related.includes(id));
      });

      for (const entry of entriesToInvalidate) {
        await db
          .update(aiCache)
          .set({ expiresAt: new Date(0) })
          .where(eq(aiCache.id, entry.id));
        invalidatedCount++;
      }
    }

    console.log(`[AI Orchestrator] Invalidated ${invalidatedCount} cache entries`);
  } catch (error) {
    console.error("[AI Orchestrator] Cache invalidation error:", error);
  }
}
