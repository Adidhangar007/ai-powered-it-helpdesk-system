export interface AIDiagnosisInput {
  ticketId: number;
  title: string;
  description: string;
  category: string;
  priority: string;
  status: string;
  comments?: string[];
  diagnostics?: string;
}

export interface AIDiagnosisResult {
  summary: string;
  severity: "LOW" | "MEDIUM" | "HIGH" | "CRITICAL";
  possible_causes: string[];
  diagnostic_steps: string[];
  recommended_resolution: string[];
  escalation_required: boolean;
  confidence: "LOW" | "MEDIUM" | "HIGH";
}

export interface AIProviderInfo {
  provider: string;
  model: string;
}

export interface AIResponse {
  success: boolean;
  result?: AIDiagnosisResult;
  providerInfo: AIProviderInfo;
  error?: {
    code: string;
    message: string;
  };
}

export abstract class AIProvider {
  abstract diagnoseTicket(input: AIDiagnosisInput): Promise<AIResponse>;
  abstract getProviderInfo(): AIProviderInfo;
}
