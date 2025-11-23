// Using javascript_openai_ai_integrations blueprint
// This is using Replit's AI Integrations service, which provides OpenAI-compatible API access without requiring your own OpenAI API key.

import OpenAI from "openai";

const openai = new OpenAI({
  baseURL: process.env.AI_INTEGRATIONS_OPENAI_BASE_URL,
  apiKey: process.env.AI_INTEGRATIONS_OPENAI_API_KEY
});

export async function generateSalesScript(leadData: {
  name: string;
  source: string;
  budget?: number;
  aiIntent?: number;
  aiSentiment?: string;
}): Promise<string> {
  try {
    const prompt = `Eres un experto en ventas inmobiliarias de lujo en Tulum, México. Genera un script de ventas personalizado y profesional para contactar al siguiente prospecto:

Nombre: ${leadData.name}
Fuente: ${leadData.source}
Presupuesto estimado: ${leadData.budget ? `$${leadData.budget.toLocaleString()} USD` : "No especificado"}
Nivel de intención (IA): ${leadData.aiIntent ? `${leadData.aiIntent}%` : "Desconocido"}
Sentimiento: ${leadData.aiSentiment || "Neutral"}

El desarrollo se llama "Selva Dentro" y es un proyecto sustentable de lujo integrado en la selva de Tulum. Las unidades van desde $250,000 USD.

Crea un script de ventas que:
1. Sea cálido y profesional
2. Mencione cómo conocimos al prospecto (${leadData.source})
3. Destaque los beneficios clave de Selva Dentro (ubicación, sostenibilidad, ROI)
4. Incluya preguntas de calificación
5. Proponga una llamada o visita virtual
6. Maneje objeciones comunes sobre inversión en Tulum

Formato el script con secciones claras: Apertura, Propuesta de Valor, Preguntas de Calificación, Manejo de Objeciones, y Cierre.`;

    const response = await openai.chat.completions.create({
      model: "gpt-5", // the newest OpenAI model is "gpt-5" which was released August 7, 2025. do not change this unless explicitly requested by the user
      messages: [{ role: "user", content: prompt }],
      max_completion_tokens: 2048,
      temperature: 1,
    });

    return response.choices[0]?.message?.content || "No se pudo generar el script.";
  } catch (error) {
    console.error("Error generating sales script:", error);
    throw new Error("Failed to generate sales script");
  }
}

export async function analyzeLeadIntent(leadData: {
  name: string;
  source: string;
  budget?: number;
  status: string;
}): Promise<{ intent: number; sentiment: string }> {
  try {
    // For now, use a simple heuristic - in production this would use more sophisticated AI
    let intent = 50;
    let sentiment = "neutral";

    // Budget analysis
    if (leadData.budget) {
      if (leadData.budget >= 400000) intent += 20;
      else if (leadData.budget >= 300000) intent += 10;
      else if (leadData.budget < 250000) intent -= 10;
    }

    // Source analysis
    if (leadData.source.toLowerCase() === "referral") {
      intent += 15;
      sentiment = "positive";
    } else if (leadData.source.toLowerCase() === "website") {
      intent += 10;
    }

    // Status analysis
    if (leadData.status === "booked") {
      intent += 20;
      sentiment = "positive";
    } else if (leadData.status === "qualified") {
      intent += 10;
      sentiment = "positive";
    } else if (leadData.status === "contacted") {
      intent += 5;
    }

    // Ensure intent is within 0-100
    intent = Math.max(0, Math.min(100, intent));

    return { intent, sentiment };
  } catch (error) {
    console.error("Error analyzing lead intent:", error);
    return { intent: 50, sentiment: "neutral" };
  }
}
