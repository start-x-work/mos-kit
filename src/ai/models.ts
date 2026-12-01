/**
 * Default model ids live only in this file.
 * Reviewed 2026-12-01. Next review: March, June, September, December.
 *
 * Gemini — https://ai.google.dev/gemini-api/docs/changelog (checked 2026-12-01)
 * - `text-embedding-004` was shut down on 2026-01-14. Current embed id: `gemini-embedding-2`
 *   (preview requests have routed there since 2026-11-06).
 * - `gemini-2.5-flash` is deprecated. As of 2026-12-01 the changelog routes that id to
 *   `gemini-3.5-flash-lite`. That is the default here. `gemini-3.8-flash` is a separate
 *   current Flash model; set `MOS_GEMINI_MODEL` to use it.
 * OpenAI — https://developers.openai.com/api/docs/deprecations (checked 2026-12-01)
 * - `gpt-4o-mini` shuts down on 2027-01-14. The table's replacement is `gpt-6-luna`.
 * - `text-embedding-3-small` is not in that shutdown table.
 * Anthropic — https://platform.claude.com/docs/en/about-claude/model-deprecations (checked 2026-12-01)
 * - `claude-3-5-haiku-20241022` retired on 2026-02-19.
 * - `claude-haiku-5-5` is active, and its retirement is not before 2027-10-07.
 */

export const DEFAULT_MODELS = {
  gemini: { complete: "gemini-3.5-flash-lite", embed: "gemini-embedding-2" },
  openai: { complete: "gpt-6-luna", embed: "text-embedding-3-small" },
  anthropic: { complete: "claude-haiku-5-5" },
} as const;

export const MODEL_ENV = {
  gemini: { complete: "MOS_GEMINI_MODEL", embed: "MOS_GEMINI_EMBED_MODEL" },
  openai: { complete: "MOS_OPENAI_MODEL", embed: "MOS_OPENAI_EMBED_MODEL" },
  anthropic: { complete: "MOS_ANTHROPIC_MODEL" },
} as const;

export type ProviderKind = keyof typeof DEFAULT_MODELS;
export type ModelRole = "complete" | "embed";

export interface ProviderModelOverrides {
  model?: string;
  embedModel?: string;
}

function readProcessEnv(): Record<string, string | undefined> {
  const processEnv = (
    globalThis as { process?: { env?: Record<string, string | undefined> } }
  ).process?.env;
  return processEnv ?? {};
}

function envNameFor(kind: ProviderKind, role: ModelRole): string | undefined {
  const row = MODEL_ENV[kind];
  if (role === "embed") {
    return "embed" in row ? row.embed : undefined;
  }
  return row.complete;
}

function defaultFor(kind: ProviderKind, role: ModelRole): string {
  const row = DEFAULT_MODELS[kind];
  if (role === "embed") {
    if (!("embed" in row)) {
      throw new Error(`${kind} has no embedding model`);
    }
    return row.embed;
  }
  return row.complete;
}

/** Argument, then environment variable, then the default in this file. */
export function resolveModelName(
  kind: ProviderKind,
  role: ModelRole,
  override?: string,
  env: Record<string, string | undefined> = readProcessEnv(),
): string {
  const fromArgument = override?.trim();
  if (fromArgument) return fromArgument;
  const name = envNameFor(kind, role);
  const fromEnv = name ? env[name]?.trim() : undefined;
  if (fromEnv) return fromEnv;
  return defaultFor(kind, role);
}

export function modelUnavailableMessage(
  modelName: string,
  envName: string,
): string {
  return `モデル ${modelName} が使えません。${envName} で別の名前を指定できます`;
}

/** True when the provider says this model id cannot be used. Body is not returned to callers. */
export function isModelUnavailable(status: number, detail: string): boolean {
  if (status === 404) return true;
  return /not[_ ]found|does not exist|unknown model|model_not_found|is not supported/i.test(
    detail,
  );
}
