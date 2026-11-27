import type { Provider } from "../types";
import { httpFetch } from "./http";

export const claudeProvider: Provider = {
  id: "claude",
  label: "Claude",
  needsKey: true,
  defaults: {
    baseUrl: "https://api.anthropic.com",
    model: "claude-opus-5-5",
    subAgentModel: "claude-haiku-5-5",
  },
  async complete(req, cfg) {
    // Loaded on demand so the SDK is not part of the initial bundle.
    const { default: Anthropic } = await import("@anthropic-ai/sdk");
    const client = new Anthropic({
      apiKey: cfg.apiKey,
      baseURL: cfg.baseUrl || undefined,
      dangerouslyAllowBrowser: true,
      fetch: httpFetch,
    });
    req.onActivity?.("pensando…");
    const response = await client.messages.create(
      {
        model: req.model,
        max_tokens: req.maxTokens ?? 16000,
        system: req.system,
        messages: req.messages,
      },
      { signal: req.signal },
    );
    if (response.stop_reason === "refusal") {
      throw new Error("El modelo rechazó esta solicitud.");
    }
    return response.content
      .flatMap((block) => (block.type === "text" ? [block.text] : []))
      .join("\n")
      .trim();
  },
};
