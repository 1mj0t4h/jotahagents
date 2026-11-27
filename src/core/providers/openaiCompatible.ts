import type { Provider, ProviderId } from "../types";
import { postJson } from "./http";

interface ChatCompletion {
  choices: { message: { content: string | null } }[];
}

/** Chat Completions format, shared by several providers. */
function makeOpenAICompatible(
  id: ProviderId,
  label: string,
  defaults: Provider["defaults"],
): Provider {
  return {
    id,
    label,
    needsKey: true,
    defaults,
    async complete(req, cfg) {
      req.onActivity?.("pensando…");
      const base = (cfg.baseUrl || defaults.baseUrl).replace(/\/$/, "");
      const data = await postJson<ChatCompletion>(
        `${base}/chat/completions`,
        {
          model: req.model,
          max_completion_tokens: req.maxTokens ?? 8000,
          messages: [{ role: "system", content: req.system }, ...req.messages],
        },
        { authorization: `Bearer ${cfg.apiKey}` },
        req.signal,
      );
      return (data.choices[0]?.message.content ?? "").trim();
    },
  };
}

export const openaiProvider = makeOpenAICompatible("openai", "OpenAI", {
  baseUrl: "https://api.openai.com/v1",
  model: "gpt-5",
  subAgentModel: "gpt-5-mini",
});

export const grokProvider = makeOpenAICompatible("grok", "Grok", {
  baseUrl: "https://api.x.ai/v1",
  model: "grok-4",
  subAgentModel: "grok-4-fast",
});
