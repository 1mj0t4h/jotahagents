import type { Provider } from "../types";
import { postJson } from "./http";

interface OllamaChatResponse {
  message?: { content?: string };
}

/** Local models. The browser build needs OLLAMA_ORIGINS set to allow this app. */
export const ollamaProvider: Provider = {
  id: "ollama",
  label: "Ollama (local)",
  needsKey: false,
  defaults: {
    baseUrl: "http://localhost:11434",
    model: "llama3.1",
    subAgentModel: "llama3.1",
  },
  async complete(req, cfg) {
    req.onActivity?.("pensando…");
    const base = (cfg.baseUrl || this.defaults.baseUrl).replace(/\/$/, "");
    const data = await postJson<OllamaChatResponse>(
      `${base}/api/chat`,
      {
        model: req.model,
        stream: false,
        messages: [{ role: "system", content: req.system }, ...req.messages],
      },
      {},
      req.signal,
    );
    return (data.message?.content ?? "").trim();
  },
};
