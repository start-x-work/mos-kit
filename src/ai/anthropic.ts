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

export class AnthropicProvider implements AIProvider {
  private apiKey: string;
  private completeModel: string;

  constructor(apiKey?: string, models: ProviderModelOverrides = {}) {
    const resolved = apiKey ?? readEnv("ANTHROPIC_API_KEY");
    if (!resolved) {
      throw new AIError("ANTHROPIC_API_KEY is required");
    }
    this.apiKey = resolved;
    this.completeModel = resolveModelName(
      "anthropic",
      "complete",
      models.model,
    );
  }

  async complete(prompt: string, opts: CompleteOptions = {}): Promise<string> {
    try {
      const res = await fetch("https://api.anthropic.com/v1/messages", {
        method: "POST",
        headers: {
          "x-api-key": this.apiKey,
          "anthropic-version": "2023-06-01",
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          model: this.completeModel,
          max_tokens: opts.maxTokens ?? 4096,
          temperature: opts.temperature ?? 0.2,
          messages: [{ role: "user", content: prompt }],
        }),
      });
      if (!res.ok) {
        const body = await res.text();
        if (isModelUnavailable(res.status, body)) {
          throw new Error(
            modelUnavailableMessage(
              this.completeModel,
              MODEL_ENV.anthropic.complete,
            ),
          );
        }
        throw new Error(String(res.status));
      }
      const json = (await res.json()) as {
        content?: Array<{ type?: string; text?: string }>;
      };
      return (
        json.content
          ?.filter((block) => block.type === "text")
          .map((block) => block.text ?? "")
          .join("") ?? ""
      );
    } catch (error) {
      throw new AIError(
        error instanceof Error ? error.message : "Anthropic completion failed",
      );
    }
  }

  async embed(_texts: string[]): Promise<number[][]> {
    throw new AIError(
      "Anthropic provider does not support embeddings; use gemini or openai for keyword map",
    );
  }
}
