import { AIError } from "../errors";
import {
  isModelUnavailable,
  MODEL_ENV,
  modelUnavailableMessage,
  type ProviderModelOverrides,
  resolveModelName,
} from "./models";
import type { AIProvider, CompleteOptions } from "./provider";

function readEnv(name: string): string | undefined {
  const processEnv = (
    globalThis as { process?: { env?: Record<string, string> } }
  ).process?.env;
  return processEnv?.[name];
}

function unavailableOrStatus(
  status: number,
  body: string,
  modelName: string,
  envName: string,
): Error {
  if (isModelUnavailable(status, body)) {
    return new Error(modelUnavailableMessage(modelName, envName));
  }
  return new Error(String(status));
}

export class OpenAIProvider implements AIProvider {
  private apiKey: string;
  private completeModel: string;
  private embedModel: string;

  constructor(apiKey?: string, models: ProviderModelOverrides = {}) {
    const resolved = apiKey ?? readEnv("OPENAI_API_KEY");
    if (!resolved) {
      throw new AIError("OPENAI_API_KEY is required");
    }
    this.apiKey = resolved;
    this.completeModel = resolveModelName("openai", "complete", models.model);
    this.embedModel = resolveModelName("openai", "embed", models.embedModel);
  }

  async complete(prompt: string, opts: CompleteOptions = {}): Promise<string> {
    try {
      const res = await fetch("https://api.openai.com/v1/chat/completions", {
        method: "POST",
        headers: {
          Authorization: `Bearer ${this.apiKey}`,
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          model: this.completeModel,
          temperature: opts.temperature ?? 0.2,
          max_tokens: opts.maxTokens,
          response_format: opts.json ? { type: "json_object" } : undefined,
          messages: [{ role: "user", content: prompt }],
        }),
      });
      if (!res.ok) {
        throw unavailableOrStatus(
          res.status,
          await res.text(),
          this.completeModel,
          MODEL_ENV.openai.complete,
        );
      }
      const json = (await res.json()) as {
        choices?: Array<{ message?: { content?: string } }>;
      };
      return json.choices?.[0]?.message?.content ?? "";
    } catch (error) {
      throw new AIError(
        error instanceof Error ? error.message : "OpenAI completion failed",
      );
    }
  }

  async embed(texts: string[]): Promise<number[][]> {
    try {
      const res = await fetch("https://api.openai.com/v1/embeddings", {
        method: "POST",
        headers: {
          Authorization: `Bearer ${this.apiKey}`,
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          model: this.embedModel,
          input: texts,
        }),
      });
      if (!res.ok) {
        throw unavailableOrStatus(
          res.status,
          await res.text(),
          this.embedModel,
          MODEL_ENV.openai.embed,
        );
      }
      const json = (await res.json()) as {
        data?: Array<{ embedding?: number[] }>;
      };
      return (json.data ?? []).map((row) => row.embedding ?? []);
    } catch (error) {
      throw new AIError(
        error instanceof Error ? error.message : "OpenAI embedding failed",
      );
    }
  }
}
