// Real GoHighLevel MCP Client using HTTP Protocol
// Documentation: https://help.gohighlevel.com/support/solutions/articles/155000005741

const MCP_ENDPOINT = "https://services.leadconnectorhq.com/mcp/";

interface MCPToolCall {
  tool: string;
  input: Record<string, any>;
}

interface MCPResponse {
  success: boolean;
  data?: any;
  error?: string;
}

export interface GHLContact {
  id: string;
  name?: string;
  email?: string;
  phone?: string;
  tags?: string[];
  customFields?: Record<string, any>;
  dateAdded?: string;
}

export interface GHLOpportunity {
  id: string;
  name: string;
  pipelineId: string;
  pipelineStageId: string;
  status: string;
  monetaryValue?: number;
  contactId?: string;
}

export interface GHLConversation {
  id: string;
  contactId: string;
  lastMessageBody?: string;
  lastMessageType?: string;
  unreadCount?: number;
}

export interface GHLCalendarEvent {
  id: string;
  title?: string;
  startTime?: string;
  endTime?: string;
  calendarId?: string;
  contactId?: string;
}

export class GHLMCPClient {
  private token: string;
  private locationId: string;
  private connected: boolean = false;

  constructor(token: string, locationId: string) {
    this.token = token;
    this.locationId = locationId;
  }

  async connect(): Promise<void> {
    try {
      console.log("[GHL MCP] Testing connection...");
      // Test connection by fetching location details
      const result = await this.callTool("locations_get-location", {
        locationId: this.locationId,
      });
      this.connected = result.success;
      if (this.connected) {
        console.log("[GHL MCP] Connected successfully");
      } else {
        console.error("[GHL MCP] Connection test failed:", result.error);
      }
    } catch (error) {
      console.error("[GHL MCP] Connection error:", error);
      this.connected = false;
    }
  }

  get isConnected(): boolean {
    return this.connected;
  }

  private async parseSSEResponse(response: Response): Promise<any> {
    const reader = response.body?.getReader();
    if (!reader) throw new Error("Response body is not readable");

    const decoder = new TextDecoder();
    let buffer = "";
    let result: any = null;
    let rawData = "";

    try {
      while (true) {
        const { done, value } = await reader.read();
        if (done) break;

        buffer += decoder.decode(value, { stream: true });
        const lines = buffer.split("\n");

        // Keep the last incomplete line in the buffer
        buffer = lines[lines.length - 1];

        for (let i = 0; i < lines.length - 1; i++) {
          const line = lines[i].trim();

          // Skip empty lines and event declarations
          if (!line || line.startsWith("event:")) {
            continue;
          }

          // Parse data lines
          if (line.startsWith("data:")) {
            const jsonStr = line.substring(5).trim();
            rawData += jsonStr + "\n";
            try {
              const parsed = JSON.parse(jsonStr);
              console.log("[GHL MCP] Parsed SSE response:", JSON.stringify(parsed).substring(0, 500));
              // Return the first successful response
              if (parsed.result || parsed.error) {
                result = parsed;
                reader.cancel();
                return result;
              }
            } catch (e) {
              console.error("[GHL MCP] Failed to parse SSE data:", jsonStr, e);
            }
          }
        }
      }

      // Process any remaining data in buffer
      if (buffer.startsWith("data:")) {
        const jsonStr = buffer.substring(5).trim();
        rawData += jsonStr + "\n";
        try {
          const parsed = JSON.parse(jsonStr);
          console.log("[GHL MCP] Parsed final SSE response:", JSON.stringify(parsed).substring(0, 500));
          if (parsed.result || parsed.error) {
            result = parsed;
          }
        } catch (e) {
          console.error("[GHL MCP] Failed to parse final SSE data:", jsonStr, e);
        }
      }

      if (!result) {
        console.warn("[GHL MCP] No valid response found in SSE. Raw data:", rawData.substring(0, 1000));
      }

      return result;
    } finally {
      reader.releaseLock();
    }
  }

  private async callTool(tool: string, input: Record<string, any>): Promise<MCPResponse> {
    try {
      console.log(`[GHL MCP] Calling tool: ${tool}`, input);
      
      // JSON-RPC 2.0 format
      const jsonRpcRequest = {
        jsonrpc: "2.0",
        id: Date.now(),
        method: `tools/call`,
        params: {
          name: tool,
          arguments: input,
        },
      };

      console.log("[GHL MCP] JSON-RPC Request:", JSON.stringify(jsonRpcRequest).substring(0, 300));

      const response = await fetch(MCP_ENDPOINT, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "Accept": "application/json, text/event-stream",
          "Authorization": `Bearer ${this.token}`,
          "locationId": this.locationId,
        },
        body: JSON.stringify(jsonRpcRequest),
      });

      console.log(`[GHL MCP] HTTP Response Status: ${response.status}`);
      console.log(`[GHL MCP] Response Headers:`, response.headers.get("content-type"));

      if (!response.ok) {
        const errorText = await response.text();
        console.error(`[GHL MCP] HTTP Error: ${response.status} - ${errorText}`);
        return {
          success: false,
          error: `HTTP ${response.status}: ${errorText}`,
        };
      }

      // Parse SSE response
      const jsonRpcResponse = await this.parseSSEResponse(response);

      if (!jsonRpcResponse) {
        console.error("[GHL MCP] No valid JSON-RPC response received");
        return {
          success: false,
          error: "No valid SSE response received",
        };
      }

      // Check for JSON-RPC error
      if (jsonRpcResponse.error) {
        console.error("[GHL MCP] JSON-RPC Error:", jsonRpcResponse.error);
        return {
          success: false,
          error: jsonRpcResponse.error.message || "Unknown JSON-RPC error",
        };
      }

      console.log(`[GHL MCP] Tool call successful. Result keys:`, Object.keys(jsonRpcResponse.result || {}).join(', '));
      // Return the result from JSON-RPC response
      return { success: true, data: jsonRpcResponse.result };
    } catch (error) {
      console.error("[GHL MCP] Fatal error in callTool:", error);
      return {
        success: false,
        error: error instanceof Error ? error.message : "Unknown error",
      };
    }
  }

  // Contact Operations
  async getContacts(limit: number = 100): Promise<GHLContact[]> {
    const result = await this.callTool("contacts_get-contacts", {
      locationId: this.locationId,
      limit,
    });
    
    if (!result.success) {
      console.warn("[GHL MCP] getContacts failed:", result.error);
      return [];
    }

    // Extract contacts from nested SSE response (3 levels of nesting)
    let contacts: GHLContact[] = [];
    try {
      const data = result.data;
      
      // Level 1: SSE has content array
      if (data?.content && Array.isArray(data.content)) {
        for (const item of data.content) {
          if (item.type === "text" && typeof item.text === "string") {
            try {
              // Level 2: Parse the text which contains JSON
              const level2 = JSON.parse(item.text);
              
              // Level 3: Check if level2 also has content with another text layer
              if (level2?.content && Array.isArray(level2.content)) {
                for (const level2Item of level2.content) {
                  if (level2Item.type === "text" && typeof level2Item.text === "string") {
                    try {
                      // Level 3: Parse the innermost text
                      const level3 = JSON.parse(level2Item.text);
                      if (level3?.data?.contacts && Array.isArray(level3.data.contacts)) {
                        contacts = level3.data.contacts;
                        console.log(`[GHL MCP] Extracted ${contacts.length} contacts from SSE (3-level nesting)`);
                        break;
                      }
                    } catch (e3) {}
                  }
                }
                if (contacts.length > 0) break;
              } else if (level2?.data?.contacts && Array.isArray(level2.data.contacts)) {
                // Direct data at level 2
                contacts = level2.data.contacts;
                console.log(`[GHL MCP] Extracted ${contacts.length} contacts from SSE (2-level nesting)`);
                break;
              }
            } catch (e) {
              console.warn("[GHL MCP] Failed to parse SSE text field:", e);
            }
          }
        }
      } else if (data?.contacts && Array.isArray(data.contacts)) {
        // Direct format at level 1
        contacts = data.contacts;
      }
    } catch (e) {
      console.error("[GHL MCP] Error extracting contacts:", e);
    }

    if (contacts.length === 0) {
      console.warn("[GHL MCP] No contacts found after parsing all nesting levels");
    }
    return contacts;
  }

  async getContact(contactId: string): Promise<GHLContact | null> {
    const result = await this.callTool("contacts_get-contact", { contactId });
    return result.success ? result.data : null;
  }

  async createContact(contact: {
    firstName?: string;
    lastName?: string;
    name?: string;
    email?: string;
    phone?: string;
    tags?: string[];
  }): Promise<GHLContact | null> {
    const result = await this.callTool("contacts_create-contact", {
      locationId: this.locationId,
      ...contact,
    });
    return result.success ? result.data : null;
  }

  async updateContact(contactId: string, updates: Partial<GHLContact>): Promise<GHLContact | null> {
    const result = await this.callTool("contacts_update-contact", {
      contactId,
      ...updates,
    });
    return result.success ? result.data : null;
  }

  async upsertContact(contact: any): Promise<GHLContact | null> {
    const result = await this.callTool("contacts_upsert-contact", {
      locationId: this.locationId,
      ...contact,
    });
    return result.success ? result.data : null;
  }

  async addTags(contactId: string, tags: string[]): Promise<boolean> {
    const result = await this.callTool("contacts_add-tags", { contactId, tags });
    return result.success;
  }

  async removeTags(contactId: string, tags: string[]): Promise<boolean> {
    const result = await this.callTool("contacts_remove-tags", { contactId, tags });
    return result.success;
  }

  // Opportunity Operations
  async searchOpportunities(criteria: {
    pipelineId?: string;
    status?: string;
    contactId?: string;
  }): Promise<GHLOpportunity[]> {
    const result = await this.callTool("opportunities_search-opportunity", {
      locationId: this.locationId,
      ...criteria,
    });

    if (!result.success) {
      console.warn("[GHL MCP] searchOpportunities failed:", result.error);
      return [];
    }

    // Extract opportunities from nested SSE response (3 levels of nesting)
    let opportunities: GHLOpportunity[] = [];
    try {
      const data = result.data;

      if (data?.content && Array.isArray(data.content)) {
        for (const item of data.content) {
          if (item.type === "text" && typeof item.text === "string") {
            try {
              const level2 = JSON.parse(item.text);
              
              if (level2?.content && Array.isArray(level2.content)) {
                for (const level2Item of level2.content) {
                  if (level2Item.type === "text" && typeof level2Item.text === "string") {
                    try {
                      const level3 = JSON.parse(level2Item.text);
                      if (level3?.data?.opportunities && Array.isArray(level3.data.opportunities)) {
                        opportunities = level3.data.opportunities;
                        console.log(`[GHL MCP] Extracted ${opportunities.length} opportunities from SSE (3-level nesting)`);
                        break;
                      }
                    } catch (e3) {}
                  }
                }
                if (opportunities.length > 0) break;
              } else if (level2?.data?.opportunities && Array.isArray(level2.data.opportunities)) {
                opportunities = level2.data.opportunities;
                console.log(`[GHL MCP] Extracted ${opportunities.length} opportunities from SSE (2-level nesting)`);
                break;
              }
            } catch (e) {
              console.warn("[GHL MCP] Failed to parse SSE text field:", e);
            }
          }
        }
      } else if (data?.opportunities && Array.isArray(data.opportunities)) {
        opportunities = data.opportunities;
      }
    } catch (e) {
      console.error("[GHL MCP] Error extracting opportunities:", e);
    }

    return opportunities;
  }

  async getOpportunity(opportunityId: string): Promise<GHLOpportunity | null> {
    const result = await this.callTool("opportunities_get-opportunity", { opportunityId });
    return result.success ? result.data : null;
  }

  async updateOpportunity(opportunityId: string, updates: Partial<GHLOpportunity>): Promise<GHLOpportunity | null> {
    const result = await this.callTool("opportunities_update-opportunity", {
      opportunityId,
      ...updates,
    });
    return result.success ? result.data : null;
  }

  async getPipelines(): Promise<any[]> {
    const result = await this.callTool("opportunities_get-pipelines", {
      locationId: this.locationId,
    });

    if (!result.success) return [];

    // Extract pipelines from nested SSE response
    let pipelines: any[] = [];
    try {
      const data = result.data;
      if (data?.content && Array.isArray(data.content)) {
        for (const item of data.content) {
          if (item.type === "text" && typeof item.text === "string") {
            try {
              const parsed = JSON.parse(item.text);
              if (parsed.data?.pipelines && Array.isArray(parsed.data.pipelines)) {
                pipelines = parsed.data.pipelines;
                break;
              }
            } catch (e) {}
          }
        }
      } else if (data?.pipelines && Array.isArray(data.pipelines)) {
        pipelines = data.pipelines;
      }
    } catch (e) {}
    return pipelines;
  }

  // Conversation Operations
  async searchConversations(filters: {
    contactId?: string;
    limit?: number;
  }): Promise<GHLConversation[]> {
    const result = await this.callTool("conversations_search-conversation", {
      locationId: this.locationId,
      ...filters,
    });

    if (!result.success) return [];

    // Extract conversations from nested SSE response
    let conversations: GHLConversation[] = [];
    try {
      const data = result.data;
      if (data?.content && Array.isArray(data.content)) {
        for (const item of data.content) {
          if (item.type === "text" && typeof item.text === "string") {
            try {
              const parsed = JSON.parse(item.text);
              if (parsed.data?.conversations && Array.isArray(parsed.data.conversations)) {
                conversations = parsed.data.conversations;
                break;
              }
            } catch (e) {}
          }
        }
      } else if (data?.conversations && Array.isArray(data.conversations)) {
        conversations = data.conversations;
      }
    } catch (e) {}
    return conversations;
  }

  async getMessages(conversationId: string): Promise<any[]> {
    const result = await this.callTool("conversations_get-messages", { conversationId });
    return result.success ? (result.data?.messages || []) : [];
  }

  async sendMessage(conversationId: string, message: {
    type: string;
    message: string;
  }): Promise<boolean> {
    const result = await this.callTool("conversations_send-a-new-message", {
      conversationId,
      ...message,
    });
    return result.success;
  }

  // Calendar Operations
  async getCalendarEvents(params: {
    userId?: string;
    calendarId?: string;
    startTime?: string;
    endTime?: string;
  }): Promise<GHLCalendarEvent[]> {
    const result = await this.callTool("calendars_get-calendar-events", {
      locationId: this.locationId,
      ...params,
    });
    return result.success ? (result.data?.events || []) : [];
  }

  async getAppointmentNotes(appointmentId: string): Promise<any> {
    const result = await this.callTool("calendars_get-appointment-notes", { appointmentId });
    return result.success ? result.data : null;
  }

  // Payment Operations
  async listTransactions(params: {
    limit?: number;
    offset?: number;
  }): Promise<any[]> {
    const result = await this.callTool("payments_list-transactions", {
      locationId: this.locationId,
      ...params,
    });
    return result.success ? (result.data?.transactions || []) : [];
  }

  async getOrder(orderId: string): Promise<any> {
    const result = await this.callTool("payments_get-order-by-id", { orderId });
    return result.success ? result.data : null;
  }

  // Location Operations
  async getCustomFields(): Promise<any[]> {
    const result = await this.callTool("locations_get-custom-fields", {
      locationId: this.locationId,
    });
    return result.success ? (result.data?.customFields || []) : [];
  }

  // Task Operations
  async getAllTasks(contactId: string): Promise<any[]> {
    const result = await this.callTool("contacts_get-all-tasks", { contactId });
    return result.success ? (result.data?.tasks || []) : [];
  }

  // Public method for AI orchestrator to call any tool
  async executeTool(toolName: string, params: Record<string, any>): Promise<MCPResponse> {
    return this.callTool(toolName, params);
  }
}

// Initialize GHL client with environment variables
export function createGHLClient(): GHLMCPClient | null {
  const token = process.env.GHL_PRIVATE_TOKEN;
  const locationId = process.env.GHL_LOCATION_ID;

  if (!token || !locationId) {
    console.warn("[GHL MCP] Missing credentials - GHL_PRIVATE_TOKEN or GHL_LOCATION_ID");
    return null;
  }

  return new GHLMCPClient(token, locationId);
}

export const ghlClient = createGHLClient();
