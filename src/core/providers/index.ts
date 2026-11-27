import type { Provider, ProviderId } from "../types";
import { claudeProvider } from "./claude";
import { demoProvider } from "./demo";
import { geminiProvider } from "./gemini";
import { ollamaProvider } from "./ollama";
import { grokProvider, openaiProvider } from "./openaiCompatible";

export const PROVIDERS: Record<ProviderId, Provider> = {
  demo: demoProvider,
  claude: claudeProvider,
  openai: openaiProvider,
  gemini: geminiProvider,
  grok: grokProvider,
  ollama: ollamaProvider,
};

export const PROVIDER_ORDER: ProviderId[] = ["claude", "openai", "gemini", "grok", "ollama", "demo"];
