"use client";

import { fetchWorker, WorkerError } from "@/lib/api";
import { ASSISTANT_NAME, fitTurns } from "@/lib/brain/assistant";

export type ChatMessage = { role: "user" | "assistant" | "system"; content: string };
export type AIEngineOptions = {
  messages: ChatMessage[];
  systemPrompt?: string;
  context?: string[];
  temperature?: number;
  maxTokens?: number;
};
export type AIEngineResponse = { content: string; provider: string; model: string };

export class AssistantUnavailable extends Error {
  constructor(readonly limited = false) {
    super(limited ? "assistant_limited" : "assistant_unavailable");
  }
}

const KEYS = {
  gemini: ["ethone:cred:ai:gemini", "ethone:cred:gemini:apiKey", "ethone:cred:google:apiKey"],
  openrouter: ["ethone:cred:ai:openrouter", "ethone:cred:openrouter:apiKey", "ethone:cred:ai:openrouterApiKey"],
  groq: ["ethone:cred:ai:groq", "ethone:cred:groq:apiKey"],
  openai: ["ethone:cred:ai:openai", "ethone:cred:openai:apiKey"],
} as const;

const SERVICES = [
  { id: "openrouter", label: "OpenRouter", url: "https://openrouter.ai/api/v1/chat/completions", model: "openrouter/free" },
  { id: "groq", label: "Groq", url: "https://api.groq.com/openai/v1/chat/completions", model: "openai/gpt-oss-120b" },
  { id: "openai", label: "OpenAI", url: "https://api.openai.com/v1/chat/completions", model: "gpt-4o-mini" },
] as const;

function personalKey(id: keyof typeof KEYS): string {
  try {
    return KEYS[id].map((key) => localStorage.getItem(key)).find(Boolean) || "";
  } catch {
    return "";
  }
}

async function post(url: string, headers: Record<string, string>, body: unknown) {
  const response = await fetch(url, { method: "POST", headers: { "Content-Type": "application/json", ...headers }, body: JSON.stringify(body) });
  return response.ok ? response.json() : null;
}

async function askPersonal(turns: ChatMessage[], temperature: number, maxTokens: number): Promise<AIEngineResponse | null> {
  const gemini = personalKey("gemini");
  if (gemini) {
    try {
      const model = "gemini-2.0-flash";
      const data = await post(`https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent`, { "x-goog-api-key": gemini }, {
        contents: turns.filter((turn) => turn.role !== "system").map((turn) => ({ role: turn.role === "assistant" ? "model" : "user", parts: [{ text: turn.content }] })),
        systemInstruction: { parts: [{ text: turns[0].content }] },
        generationConfig: { temperature, maxOutputTokens: maxTokens },
      });
      const content = data?.candidates?.[0]?.content?.parts?.[0]?.text?.trim();
      if (content) return { content, provider: "Gemini", model };
    } catch {
      return null;
    }
  }
  for (const service of SERVICES) {
    const key = personalKey(service.id);
    if (!key) continue;
    try {
      const data = await post(service.url, { Authorization: `Bearer ${key}` }, { model: service.model, messages: turns, temperature, max_tokens: maxTokens });
      const content = data?.choices?.[0]?.message?.content?.trim();
      if (content) return { content, provider: service.label, model: data.model || service.model };
    } catch {
      continue;
    }
  }
  return null;
}

export async function askBrainAI({ messages, systemPrompt, context = [], temperature = 0.6, maxTokens = 1400 }: AIEngineOptions): Promise<AIEngineResponse> {
  const turns = fitTurns(systemPrompt || `Tu es ${ASSISTANT_NAME}, l'assistant d'ETHONE. Réponds en français, avec précision et simplicité.`, context, messages);
  const personal = await askPersonal(turns, temperature, maxTokens);
  if (personal) return personal;
  let limited = false;
  try {
    const result = await fetchWorker("/api/brain/complete", { method: "POST", body: JSON.stringify({ messages: turns, maxTokens }) });
    const data = result?.data ?? result;
    const content = data?.content || data?.text;
    if (typeof content === "string" && content.trim() && !content.includes("règles simples")) {
      return { content: content.trim(), provider: data.providerLabel || data.provider || "ETHONE", model: data.model || "" };
    }
  } catch (error) {
    limited = error instanceof WorkerError && error.status === 429;
  }
  throw new AssistantUnavailable(limited);
}
