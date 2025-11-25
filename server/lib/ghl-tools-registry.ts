/**
 * GoHighLevel MCP Tools Registry
 * Complete mapping of all 21 available tools from GHL MCP server
 * Used by Claude to understand which tool to call based on user queries
 */

export interface GHLTool {
  name: string;
  endpoint: string;
  description: string;
  category: "calendar" | "contacts" | "conversations" | "locations" | "opportunities" | "payments";
  parameters: string[];
  example: string;
}

export const GHL_TOOLS_REGISTRY: GHLTool[] = [
  // CALENDAR TOOLS
  {
    name: "calendars_get-calendar-events",
    endpoint: "calendars_get-calendar-events",
    description: "Get calendar events using userId, groupId, or calendarId. Useful for checking broker schedules, upcoming appointments, and availability.",
    category: "calendar",
    parameters: ["userId", "groupId", "calendarId", "startDate", "endDate"],
    example: "Show me all calendar events for this week",
  },
  {
    name: "calendars_get-appointment-notes",
    endpoint: "calendars_get-appointment-notes",
    description: "Retrieve notes for a specific appointment. Useful for getting context about past meetings and follow-ups.",
    category: "calendar",
    parameters: ["appointmentId"],
    example: "Get notes from the appointment with Carlos Rodriguez",
  },

  // CONTACT TOOLS
  {
    name: "contacts_get-all-tasks",
    endpoint: "contacts_get-all-tasks",
    description: "Retrieve all tasks for a contact. Shows pending follow-ups, scheduled calls, and action items.",
    category: "contacts",
    parameters: ["contactId"],
    example: "What tasks are pending for this lead?",
  },
  {
    name: "contacts_add-tags",
    endpoint: "contacts_add-tags",
    description: "Add tags to a contact. Used for categorization, segmentation, and tracking lead quality.",
    category: "contacts",
    parameters: ["contactId", "tags"],
    example: "Tag this lead as high-intent",
  },
  {
    name: "contacts_remove-tags",
    endpoint: "contacts_remove-tags",
    description: "Remove tags from a contact. Used to update lead status and clean up outdated categorizations.",
    category: "contacts",
    parameters: ["contactId", "tags"],
    example: "Remove the 'cold-lead' tag",
  },
  {
    name: "contacts_get-contact",
    endpoint: "contacts_get-contact",
    description: "Fetch complete contact details including name, email, phone, custom fields, and all metadata.",
    category: "contacts",
    parameters: ["contactId"],
    example: "Get full details for contact ID xyz",
  },
  {
    name: "contacts_update-contact",
    endpoint: "contacts_update-contact",
    description: "Update a contact's information. Used to modify fields like phone, email, budget, status, etc.",
    category: "contacts",
    parameters: ["contactId", "updateData"],
    example: "Update the contact's phone number to +52 998 123 4567",
  },
  {
    name: "contacts_upsert-contact",
    endpoint: "contacts_upsert-contact",
    description: "Update or create a contact. If contact exists (by email/phone), update it; otherwise create new.",
    category: "contacts",
    parameters: ["contactData"],
    example: "Create or update contact with email ana@example.com",
  },
  {
    name: "contacts_create-contact",
    endpoint: "contacts_create-contact",
    description: "Create a new contact from scratch. Use when you know it's a brand new lead.",
    category: "contacts",
    parameters: ["contactData"],
    example: "Create new contact for Roberto Silva",
  },
  {
    name: "contacts_get-contacts",
    endpoint: "contacts_get-contacts",
    description: "Fetch all contacts with optional filters. Can paginate and filter by tags, date ranges, etc.",
    category: "contacts",
    parameters: ["locationId", "limit", "offset", "query"],
    example: "Get all contacts created this month",
  },

  // CONVERSATION TOOLS
  {
    name: "conversations_search-conversation",
    endpoint: "conversations_search-conversation",
    description: "Search, filter, and sort conversations. Find messages by keyword, contact, date, or status.",
    category: "conversations",
    parameters: ["locationId", "query", "contactId", "status"],
    example: "Find all conversations mentioning 'budget' from last week",
  },
  {
    name: "conversations_get-messages",
    endpoint: "conversations_get-messages",
    description: "Retrieve all messages by conversation ID. Get full chat history with a specific contact.",
    category: "conversations",
    parameters: ["conversationId"],
    example: "Show me the entire conversation with Carlos Rodriguez",
  },
  {
    name: "conversations_send-a-new-message",
    endpoint: "conversations_send-a-new-message",
    description: "Send a message to a conversation thread. Use for automated follow-ups or replies.",
    category: "conversations",
    parameters: ["conversationId", "message", "type"],
    example: "Send a follow-up message asking about their budget",
  },

  // LOCATION TOOLS
  {
    name: "locations_get-location",
    endpoint: "locations_get-location",
    description: "Get location details by ID. Shows company info, settings, and configuration.",
    category: "locations",
    parameters: ["locationId"],
    example: "Get details for Selvadentro Tulum location",
  },
  {
    name: "locations_get-custom-fields",
    endpoint: "locations_get-custom-fields",
    description: "Retrieve custom field definitions for a location. Understand available custom data points.",
    category: "locations",
    parameters: ["locationId"],
    example: "What custom fields are available for contacts?",
  },

  // OPPORTUNITY TOOLS
  {
    name: "opportunities_search-opportunity",
    endpoint: "opportunities_search-opportunity",
    description: "Search for opportunities by criteria. Filter by pipeline, stage, value, assigned user, etc.",
    category: "opportunities",
    parameters: ["locationId", "pipelineId", "stageId", "assignedTo", "status"],
    example: "Show me all opportunities in the 'Propuesta Enviada' stage",
  },
  {
    name: "opportunities_get-pipelines",
    endpoint: "opportunities_get-pipelines",
    description: "Fetch all opportunity pipelines. Shows sales pipeline structure and stages.",
    category: "opportunities",
    parameters: ["locationId"],
    example: "What sales pipelines do we have configured?",
  },
  {
    name: "opportunities_get-opportunity",
    endpoint: "opportunities_get-opportunity",
    description: "Fetch detailed opportunity information by ID. Shows value, status, contact, notes, etc.",
    category: "opportunities",
    parameters: ["opportunityId"],
    example: "Get full details for opportunity ID abc123",
  },
  {
    name: "opportunities_update-opportunity",
    endpoint: "opportunities_update-opportunity",
    description: "Update opportunity details like stage, value, status, assigned user, or notes.",
    category: "opportunities",
    parameters: ["opportunityId", "updateData"],
    example: "Move opportunity to 'Apartado' stage and set value to $350,000",
  },

  // PAYMENT TOOLS
  {
    name: "payments_get-order-by-id",
    endpoint: "payments_get-order-by-id",
    description: "Retrieve payment order details. Shows transaction info, amount, status, and payment method.",
    category: "payments",
    parameters: ["orderId"],
    example: "Get payment details for order #12345",
  },
  {
    name: "payments_list-transactions",
    endpoint: "payments_list-transactions",
    description: "Fetch paginated list of transactions. Filter by date, status, amount, or contact.",
    category: "payments",
    parameters: ["locationId", "limit", "offset", "startDate", "endDate"],
    example: "Show me all transactions from last month",
  },
];

/**
 * Helper to get tools by category
 */
export function getToolsByCategory(category: GHLTool["category"]): GHLTool[] {
  return GHL_TOOLS_REGISTRY.filter(tool => tool.category === category);
}

/**
 * Helper to find tool by name
 */
export function findToolByName(name: string): GHLTool | undefined {
  return GHL_TOOLS_REGISTRY.find(tool => tool.name === name);
}

/**
 * Format tools for Claude prompt
 */
export function formatToolsForClaude(): string {
  const toolsByCategory = {
    calendar: getToolsByCategory("calendar"),
    contacts: getToolsByCategory("contacts"),
    conversations: getToolsByCategory("conversations"),
    locations: getToolsByCategory("locations"),
    opportunities: getToolsByCategory("opportunities"),
    payments: getToolsByCategory("payments"),
  };

  let prompt = "You have access to the following GoHighLevel CRM tools:\n\n";

  for (const [category, tools] of Object.entries(toolsByCategory)) {
    prompt += `## ${category.toUpperCase()}\n`;
    tools.forEach(tool => {
      prompt += `- **${tool.name}**: ${tool.description}\n`;
      prompt += `  Parameters: ${tool.parameters.join(", ")}\n`;
      prompt += `  Example: "${tool.example}"\n\n`;
    });
  }

  return prompt;
}
