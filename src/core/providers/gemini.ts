import type { Provider } from "../types";
import { postJson } from "./http";

interface GenerateContentResponse {
  candidates?: { content?: { parts?: { text?: string }[] } }[];
}

export const geminiProvider: Provider = {
  id: "gemini",
  label: "Gemini",
  needsKey: true,
  defaults: {
    baseUrl: "https://generativelanguage.googleapis.com/v1beta",
    model: "gemini-2.5-pro",
    subAgentModel: "gemini-2.5-flash",
  },
  async complete(req, cfg) {
    req.onActivity?.("pensando…");
    const base = (cfg.baseUrl || this.defaults.baseUrl).replace(/\/$/, "");
    const data = await postJson<GenerateContentResponse>(
      `${base}/models/${encodeURIComponent(req.model)}:generateContent`,
      {
        systemInstruction: { parts: [{ text: req.system }] },
        contents: req.messages.map((m) => ({
          role: m.role === "assistant" ? "model" : "user",
          parts: [{ text: m.content }],
        })),
        generationConfig: { maxOutputTokens: req.maxTokens ?? 8000 },
      },
      { "x-goog-api-key": cfg.apiKey },
      req.signal,
    );
    const parts = data.candidates?.[0]?.content?.parts ?? [];
    return parts.map((p) => p.text ?? "").join("").trim();
  },
};
