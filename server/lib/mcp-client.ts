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
            try {
              const parsed = JSON.parse(jsonStr);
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
        try {
          const parsed = JSON.parse(jsonStr);
          if (parsed.result || parsed.error) {
            result = parsed;
          }
        } catch (e) {
          console.error("[GHL MCP] Failed to parse final SSE data:", jsonStr, e);
        }
      }

      return result;
    } finally {
      reader.releaseLock();
    }
  }

  private async callTool(tool: string, input: Record<string, any>): Promise<MCPResponse> {
    try {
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

      if (!response.ok) {
        const errorText = await response.text();
        return {
          success: false,
          error: `HTTP ${response.status}: ${errorText}`,
        };
      }

      // Parse SSE response
      const jsonRpcResponse = await this.parseSSEResponse(response);

      if (!jsonRpcResponse) {
        return {
          success: false,
          error: "No valid SSE response received",
        };
      }

      // Check for JSON-RPC error
      if (jsonRpcResponse.error) {
        return {
          success: false,
          error: jsonRpcResponse.error.message || "Unknown JSON-RPC error",
        };
      }

      // Return the result from JSON-RPC response
      return { success: true, data: jsonRpcResponse.result };
    } catch (error) {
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
    return result.success ? (result.data?.contacts || []) : [];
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
    return result.success ? (result.data?.opportunities || []) : [];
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
    return result.success ? (result.data?.pipelines || []) : [];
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
    return result.success ? (result.data?.conversations || []) : [];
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
