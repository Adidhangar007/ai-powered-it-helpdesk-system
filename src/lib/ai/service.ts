import { AIProvider, AIDiagnosisInput, AIResponse } from "./base";
import { MockAIProvider } from "./mock-provider";
import { OpenRouterProvider } from "./openrouter-provider";

let providerInstance: AIProvider | null = null;

export function getAIProvider(): AIProvider {
  if (providerInstance) return providerInstance;

  const aiProvider = process.env.AI_PROVIDER || "mock";

  if (aiProvider === "openrouter") {
    providerInstance = new OpenRouterProvider();
  } else {
    providerInstance = new MockAIProvider();
  }

  return providerInstance;
}

export async function diagnoseTicket(input: AIDiagnosisInput): Promise<AIResponse> {
  const provider = getAIProvider();
  return provider.diagnoseTicket(input);
}

export function getAIProviderInfo() {
  const provider = getAIProvider();
  return provider.getProviderInfo();
}

// Reset provider (useful for testing)
export function resetProvider() {
  providerInstance = null;
}
