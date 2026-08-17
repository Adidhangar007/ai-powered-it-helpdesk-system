import { AIProvider, AIDiagnosisInput, AIResponse, AIProviderInfo, AIDiagnosisResult } from "./base";
import { IT_TROUBLESHOOTING_SYSTEM_PROMPT, buildDiagnosisPrompt } from "./prompts";

interface OpenRouterMessage {
  role: "system" | "user" | "assistant";
  content: string;
}

interface OpenRouterRequest {
  model: string;
  messages: OpenRouterMessage[];
  temperature?: number;
  max_tokens?: number;
}

function validateDiagnosisResult(data: unknown): AIDiagnosisResult {
  if (!data || typeof data !== "object") {
    throw new Error("Response is not an object");
  }

  const obj = data as Record<string, unknown>;

  if (typeof obj.summary !== "string") throw new Error("Missing or invalid 'summary'");
  if (!["LOW", "MEDIUM", "HIGH", "CRITICAL"].includes(obj.severity as string)) {
    throw new Error("Invalid 'severity' value");
  }
  if (!Array.isArray(obj.possible_causes)) throw new Error("Missing 'possible_causes' array");
  if (!Array.isArray(obj.diagnostic_steps)) throw new Error("Missing 'diagnostic_steps' array");
  if (!Array.isArray(obj.recommended_resolution)) throw new Error("Missing 'recommended_resolution' array");
  if (typeof obj.escalation_required !== "boolean") throw new Error("Missing 'escalation_required' boolean");
  if (!["LOW", "MEDIUM", "HIGH"].includes(obj.confidence as string)) {
    throw new Error("Invalid 'confidence' value");
  }

  return {
    summary: obj.summary as string,
    severity: obj.severity as AIDiagnosisResult["severity"],
    possible_causes: (obj.possible_causes as unknown[]).map(String),
    diagnostic_steps: (obj.diagnostic_steps as unknown[]).map(String),
    recommended_resolution: (obj.recommended_resolution as unknown[]).map(String),
    escalation_required: obj.escalation_required as boolean,
    confidence: obj.confidence as AIDiagnosisResult["confidence"]
  };
}

function safeParseJSON(content: string): unknown {
  // Try direct parse first
  try {
    return JSON.parse(content);
  } catch {
    // Try to extract JSON from markdown code blocks
    const jsonMatch = content.match(/```(?:json)?\s*([\s\S]*?)\s*```/);
    if (jsonMatch) {
      try {
        return JSON.parse(jsonMatch[1]);
      } catch {
        // continue
      }
    }

    // Try to find a JSON object in the content
    const objectMatch = content.match(/\{[\s\S]*\}/);
    if (objectMatch) {
      try {
        return JSON.parse(objectMatch[0]);
      } catch {
        // continue
      }
    }

    throw new Error("Could not parse JSON from AI response");
  }
}

export class OpenRouterProvider extends AIProvider {
  private apiKey: string;
  private model: string;
  private baseUrl: string;
  private appUrl: string;
  private appName: string;

  constructor() {
    super();
    this.apiKey = process.env.OPENROUTER_API_KEY || "";
    this.model = process.env.OPENROUTER_MODEL || "openai/gpt-3.5-turbo";
    this.baseUrl = process.env.OPENROUTER_BASE_URL || "https://openrouter.ai/api/v1";
    this.appUrl = process.env.APP_URL || "http://localhost:3000";
    this.appName = process.env.APP_NAME || "AI IT Helpdesk";
  }

  getProviderInfo(): AIProviderInfo {
    return {
      provider: "openrouter",
      model: this.model
    };
  }

  async diagnoseTicket(input: AIDiagnosisInput): Promise<AIResponse> {
    if (!this.apiKey) {
      return {
        success: false,
        providerInfo: this.getProviderInfo(),
        error: {
          code: "AI_NOT_CONFIGURED",
          message: "OpenRouter API key is not configured. Please set OPENROUTER_API_KEY in environment variables."
        }
      };
    }

    const userPrompt = buildDiagnosisPrompt({
      title: input.title,
      description: input.description,
      category: input.category,
      priority: input.priority,
      status: input.status,
      comments: input.comments,
      diagnostics: input.diagnostics
    });

    const requestBody: OpenRouterRequest = {
      model: this.model,
      messages: [
        { role: "system", content: IT_TROUBLESHOOTING_SYSTEM_PROMPT },
        { role: "user", content: userPrompt }
      ],
      temperature: 0.3,
      max_tokens: 1500
    };

    try {
      const controller = new AbortController();
      const timeoutId = setTimeout(() => controller.abort(), 30000);

      const response = await fetch(`${this.baseUrl}/chat/completions`, {
        method: "POST",
        headers: {
          "Authorization": `Bearer ${this.apiKey}`,
          "Content-Type": "application/json",
          "HTTP-Referer": this.appUrl,
          "X-Title": this.appName
        },
        body: JSON.stringify(requestBody),
        signal: controller.signal
      });

      clearTimeout(timeoutId);

      if (!response.ok) {
        return this.handleHttpError(response.status);
      }

      const responseData = await response.json() as {
        choices?: Array<{ message?: { content?: string } }>;
      };

      const content = responseData?.choices?.[0]?.message?.content;
      if (!content) {
        return {
          success: false,
          providerInfo: this.getProviderInfo(),
          error: {
            code: "AI_EMPTY_RESPONSE",
            message: "The AI provider returned an empty response. Please try again."
          }
        };
      }

      let parsed: unknown;
      try {
        parsed = safeParseJSON(content);
      } catch {
        console.error("[OpenRouter] Failed to parse AI response JSON:", content.substring(0, 500));
        return {
          success: false,
          providerInfo: this.getProviderInfo(),
          error: {
            code: "AI_INVALID_RESPONSE",
            message: "The AI provider returned an unexpected response format. Please try again."
          }
        };
      }

      let result: AIDiagnosisResult;
      try {
        result = validateDiagnosisResult(parsed);
      } catch (validationError) {
        console.error("[OpenRouter] AI response validation failed:", validationError);
        return {
          success: false,
          providerInfo: this.getProviderInfo(),
          error: {
            code: "AI_VALIDATION_FAILED",
            message: "The AI response did not match the expected structure. Please try again."
          }
        };
      }

      return {
        success: true,
        result,
        providerInfo: this.getProviderInfo()
      };

    } catch (error) {
      if (error instanceof Error && error.name === "AbortError") {
        return {
          success: false,
          providerInfo: this.getProviderInfo(),
          error: {
            code: "AI_TIMEOUT",
            message: "The AI request timed out. Please try again."
          }
        };
      }

      console.error("[OpenRouter] Network error:", error);
      return {
        success: false,
        providerInfo: this.getProviderInfo(),
        error: {
          code: "AI_NETWORK_ERROR",
          message: "Network error connecting to AI provider. Please check connectivity and try again."
        }
      };
    }
  }

  private handleHttpError(statusCode: number): AIResponse {
    const errorMap: Record<number, { code: string; message: string }> = {
      401: { code: "AI_UNAUTHORIZED", message: "Invalid or expired OpenRouter API key. Please check your configuration." },
      403: { code: "AI_FORBIDDEN", message: "Access forbidden. Your API key may not have permission for the requested model." },
      429: { code: "AI_RATE_LIMITED", message: "AI provider rate limit reached. Please wait a moment and try again." },
      400: { code: "AI_BAD_REQUEST", message: "Invalid request sent to AI provider. Please check the ticket data and try again." },
      500: { code: "AI_PROVIDER_ERROR", message: "The AI provider is experiencing internal errors. Please try again later." },
      503: { code: "AI_PROVIDER_UNAVAILABLE", message: "The AI troubleshooting service is temporarily unavailable. Please try again later." }
    };

    const error = errorMap[statusCode] || {
      code: "AI_PROVIDER_ERROR",
      message: `The AI provider returned an unexpected error (HTTP ${statusCode}). Please try again.`
    };

    return {
      success: false,
      providerInfo: this.getProviderInfo(),
      error
    };
  }
}
