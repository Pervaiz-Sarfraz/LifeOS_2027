import { getAIProviderConfig } from "@/lib/env";
import { GroqProvider } from "./groq-provider";
import { ManualFallbackProvider } from "./manual-provider";
import type { AIProvider, AIProviderStatus } from "./types";

/**
 * Returns the configured server-side AI provider.
 * Falls back transparently to ManualFallbackProvider if Groq is unconfigured.
 */
export function getAIProvider(): AIProvider {
  const config = getAIProviderConfig();
  if (config.provider === "groq") {
    const groq = new GroqProvider();
    if (groq.getStatus().configured) {
      return groq;
    }
  }
  // Future: Ollama adapter can be plugged in here when configured locally.
  return new ManualFallbackProvider();
}

export function getConfiguredAIStatus(): AIProviderStatus {
  const config = getAIProviderConfig();
  if (config.provider === "groq") {
    return new GroqProvider().getStatus();
  }
  if (config.provider === "ollama") {
    return {
      provider: "ollama",
      configured: Boolean(config.ollamaModel),
      model: config.ollamaModel || null,
      message:
        "Ollama adapter is reserved as an optional future local provider. Using manual mode fallback.",
    };
  }
  return new ManualFallbackProvider().getStatus();
}
