# AI Architecture — AI IT Helpdesk

## Overview

The AI system is designed as a layered abstraction to decouple the application from any specific AI provider.

## Layer Architecture

```
FastAPI Route / Next.js API Route
         ↓
    AI Service (service.ts)
         ↓
  AI Provider Interface (base.ts)
    ↓              ↓
OpenRouter      Mock Provider
Provider        (offline/demo)
    ↓
OpenRouter API
    ↓
Selected LLM (GPT-4, Claude, etc.)
```

## Files

- `src/lib/ai/base.ts` — Abstract `AIProvider` class with interface definition
- `src/lib/ai/openrouter-provider.ts` — Live OpenRouter implementation
- `src/lib/ai/mock-provider.ts` — Offline mock implementation
- `src/lib/ai/service.ts` — Factory that selects provider based on env config
- `src/lib/ai/prompts.ts` — System prompt and user prompt templates

## Structured Output

The AI is constrained to output valid JSON matching the `AIDiagnosisResult` schema:

```typescript
{
  summary: string;           // 1-2 sentence description
  severity: "LOW" | "MEDIUM" | "HIGH" | "CRITICAL";
  possible_causes: string[]; // List of potential root causes
  diagnostic_steps: string[]; // Ordered troubleshooting steps
  recommended_resolution: string[]; // Suggested fixes
  escalation_required: boolean;
  confidence: "LOW" | "MEDIUM" | "HIGH";
}
```

## Prompt Engineering

The system prompt (`IT_TROUBLESHOOTING_SYSTEM_PROMPT`) establishes:
1. Role: IT Troubleshooting Assistant (not a generic chatbot)
2. Rules: Use hedged language ("possible cause", "likely")
3. Output schema: Exact JSON structure required
4. Safety constraints: No destructive actions without technician confirmation

## Mock AI Scenarios

The mock provider handles 8 IT scenarios:
1. WiFi/Network connectivity
2. DNS resolution failure
3. VPN connectivity
4. Printer offline
5. Application crash
6. Account/access issues
7. Slow computer performance
8. Website unavailable

## Error Handling

All provider errors are normalized to application-level error codes:
- `AI_NOT_CONFIGURED` — Missing API key
- `AI_UNAUTHORIZED` — Invalid API key (401)
- `AI_RATE_LIMITED` — Too many requests (429)
- `AI_PROVIDER_UNAVAILABLE` — Service down (503)
- `AI_TIMEOUT` — Request timed out
- `AI_INVALID_RESPONSE` — JSON parse failure
- `AI_VALIDATION_FAILED` — Schema validation failed
