export * from "./provider";

import { AnthropicProvider } from "./anthropic";
import { GeminiProvider } from "./gemini";
import { OpenAIProvider } from "./openai";
import type { AIProvider } from "./provider";

export { AnthropicProvider, GeminiProvider, OpenAIProvider };

export type ModelKind = "gemini" | "openai" | "anthropic";

const MODELS = new Set<ModelKind>(["gemini", "openai", "anthropic"]);
const providerPromises = new Map<string, Promise<AIProvider>>();

export interface CreateProviderOptions {
  model?: string;
  embedModel?: string;
}

export function createProvider(
  model: ModelKind = "gemini",
  apiKey?: string,
  options?: CreateProviderOptions,
): AIProvider {
  return resolveProvider(model, apiKey, options);
}

function resolveProvider(
  model: ModelKind,
  apiKey?: string,
  options?: CreateProviderOptions,
): AIProvider {
  const cacheKey = `${model}:${apiKey ?? "__env__"}:${options?.model ?? ""}:${options?.embedModel ?? ""}`;
  let providerPromise = providerPromises.get(cacheKey);
  if (!providerPromise) {
    providerPromise = Promise.resolve(
      instantiateProvider(model, apiKey, options),
    );
    providerPromises.set(cacheKey, providerPromise);
  }
  return {
    async complete(prompt, opts) {
      const provider = await providerPromise;
      return provider.complete(prompt, opts);
    },
    async embed(texts) {
      const provider = await providerPromise;
      return provider.embed(texts);
    },
  };
}

function instantiateProvider(
  model: ModelKind,
  apiKey?: string,
  options?: CreateProviderOptions,
): AIProvider {
  const models = { model: options?.model, embedModel: options?.embedModel };
  switch (model) {
    case "openai":
      return new OpenAIProvider(apiKey, models);
    case "anthropic":
      return new AnthropicProvider(apiKey, models);
    default:
      return new GeminiProvider(apiKey, models);
  }
}

export function isModelKind(value: string): value is ModelKind {
  return MODELS.has(value as ModelKind);
}
