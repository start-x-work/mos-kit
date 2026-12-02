import {
  DEFAULT_MODELS,
  MODEL_ENV,
  modelUnavailableMessage,
  type ProviderKind,
  resolveModelName,
} from "./ai/models";

export interface DoctorCheck {
  kind: ProviderKind;
  keyPresent: boolean;
  model: string;
  embedModel: string | null;
  live: "skipped" | "usable" | "unusable" | "not_configured";
  embed: "skipped" | "usable" | "unusable" | "not_configured" | "none";
  note?: string;
}

export interface DoctorReport {
  node: { version: string; ok: boolean };
  providers: DoctorCheck[];
}

export interface DoctorOptions {
  live?: boolean;
  env?: Record<string, string | undefined>;
  fetchImpl?: typeof fetch;
  nodeVersion?: string;
}

const PROVIDERS: Array<{
  kind: ProviderKind;
  env: string;
  completeUrl: (model: string) => string;
  embedUrl?: (model: string) => string;
  headers: (key: string) => Record<string, string>;
}> = [
  {
    kind: "gemini",
    env: "GEMINI_API_KEY",
    completeUrl: (model) =>
      `https://generativelanguage.googleapis.com/v1beta/models/${model}`,
    embedUrl: (model) =>
      `https://generativelanguage.googleapis.com/v1beta/models/${model}`,
    headers: (key) => ({ "x-goog-api-key": key }),
  },
  {
    kind: "openai",
    env: "OPENAI_API_KEY",
    completeUrl: (model) => `https://api.openai.com/v1/models/${model}`,
    embedUrl: (model) => `https://api.openai.com/v1/models/${model}`,
    headers: (key) => ({ Authorization: `Bearer ${key}` }),
  },
  {
    kind: "anthropic",
    env: "ANTHROPIC_API_KEY",
    completeUrl: (model) => `https://api.anthropic.com/v1/models/${model}`,
    headers: (key) => ({
      "x-api-key": key,
      "anthropic-version": "2023-06-01",
    }),
  },
];

function scrub(text: string, secrets: string[]): string {
  let out = text;
  for (const secret of secrets) {
    if (secret.length > 0) out = out.split(secret).join("[redacted]");
  }
  return out;
}

async function probe(
  url: string,
  headers: Record<string, string>,
  fetchImpl: typeof fetch,
  secret: string,
  model: string,
  envName: string,
): Promise<{ ok: boolean; note?: string }> {
  try {
    const response = await fetchImpl(url, { method: "GET", headers });
    if (response.ok) return { ok: true };
    const note =
      response.status === 404
        ? modelUnavailableMessage(model, envName)
        : `status ${response.status}`;
    return { ok: false, note: scrub(note, [secret]) };
  } catch (error) {
    const message = error instanceof Error ? error.message : "request failed";
    return { ok: false, note: scrub(message, [secret]) };
  }
}

/** 鍵の有無と、--live のときだけ各社への 1 回の GET。鍵の値は返さない。 */
export async function runDoctor(
  options: DoctorOptions = {},
): Promise<DoctorReport> {
  const env = options.env ?? process.env;
  const live = options.live === true;
  const fetchImpl = options.fetchImpl ?? fetch;
  const nodeVersion = options.nodeVersion ?? process.versions.node;
  const major = Number(nodeVersion.split(".")[0]);
  const secrets = PROVIDERS.map((provider) => env[provider.env] ?? "").filter(
    (value) => value.length > 0,
  );

  const providers: DoctorCheck[] = [];
  for (const provider of PROVIDERS) {
    const key = env[provider.env];
    const keyPresent = typeof key === "string" && key.length > 0;
    const model = resolveModelName(provider.kind, "complete", undefined, env);
    const embedName = MODEL_ENV[provider.kind];
    const embedModel =
      "embed" in DEFAULT_MODELS[provider.kind]
        ? resolveModelName(provider.kind, "embed", undefined, env)
        : null;
    const check: DoctorCheck = {
      kind: provider.kind,
      keyPresent,
      model,
      embedModel,
      live: !live ? "skipped" : keyPresent ? "usable" : "not_configured",
      embed:
        embedModel === null
          ? "none"
          : !live
            ? "skipped"
            : keyPresent
              ? "usable"
              : "not_configured",
    };
    if (live && keyPresent && key) {
      const headers = provider.headers(key);
      const complete = await probe(
        provider.completeUrl(model),
        headers,
        fetchImpl,
        key,
        model,
        embedName.complete,
      );
      if (!complete.ok) {
        check.live = "unusable";
        check.note = complete.note;
      }
      if (embedModel && provider.embedUrl) {
        const embedEnv =
          "embed" in embedName ? embedName.embed : embedName.complete;
        const embed = await probe(
          provider.embedUrl(embedModel),
          headers,
          fetchImpl,
          key,
          embedModel,
          embedEnv,
        );
        if (!embed.ok) {
          check.embed = "unusable";
          check.note = [check.note, embed.note].filter(Boolean).join(" / ");
        }
      }
    }
    if (check.note) check.note = scrub(check.note, secrets);
    providers.push(check);
  }

  return {
    node: { version: nodeVersion, ok: major >= 22 },
    providers,
  };
}

export function doctorFailed(report: DoctorReport): boolean {
  if (!report.node.ok) return true;
  return report.providers.some(
    (provider) => provider.live === "unusable" || provider.embed === "unusable",
  );
}
