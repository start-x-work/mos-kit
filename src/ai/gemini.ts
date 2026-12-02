import { GoogleGenAI } from "@google/genai";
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

function asUnavailable(
  error: unknown,
  modelName: string,
  envName: string,
): AIError {
  const raw = error instanceof Error ? error.message : "completion failed";
  const status = /^(\d{3})\b/.exec(raw)?.[1];
  if (isModelUnavailable(Number(status ?? 0), raw)) {
    return new AIError(modelUnavailableMessage(modelName, envName));
  }
  return new AIError(raw);
}

export class GeminiProvider implements AIProvider {
  private client: GoogleGenAI;
  private completeModel: string;
  private embedModel: string;

  constructor(apiKey?: string, models: ProviderModelOverrides = {}) {
    const resolvedApiKey = apiKey ?? readEnv("GEMINI_API_KEY");
    if (!resolvedApiKey) {
      throw new AIError("GEMINI_API_KEY is required");
    }
    this.client = new GoogleGenAI({ apiKey: resolvedApiKey });
    this.completeModel = resolveModelName("gemini", "complete", models.model);
    this.embedModel = resolveModelName("gemini", "embed", models.embedModel);
  }

  async complete(prompt: string, opts: CompleteOptions = {}): Promise<string> {
    try {
      const models = this.client.models as any;
      const res = await models.generateContent({
        model: this.completeModel,
        contents: prompt,
        config: {
          temperature: opts.temperature ?? 0.2,
          maxOutputTokens: opts.maxTokens,
          responseMimeType: opts.json ? "application/json" : undefined,
        },
      });
      return res.text ?? "";
    } catch (error) {
      throw asUnavailable(error, this.completeModel, MODEL_ENV.gemini.complete);
    }
  }

  async embed(texts: string[]): Promise<number[][]> {
    try {
      const models = this.client.models as any;
      const embeddings = await Promise.all(
        texts.map(async (text) => {
          const res = await models.embedContent({
            model: this.embedModel,
            contents: text,
          });
          const values = res.embeddings?.[0]?.values ?? [];
          return values;
        }),
      );
      return embeddings;
    } catch (error) {
      throw asUnavailable(error, this.embedModel, MODEL_ENV.gemini.embed);
    }
  }
}
