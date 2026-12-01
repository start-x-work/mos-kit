import { afterEach, describe, expect, it, vi } from "vitest";
import { DEFAULT_MODELS, MODEL_ENV, resolveModelName } from "./models";
import { OpenAIProvider } from "./openai";

describe("resolveModelName", () => {
  it("uses the argument before the environment variable and the default", () => {
    expect(
      resolveModelName("openai", "complete", "from-arg", {
        [MODEL_ENV.openai.complete]: "from-env",
      }),
    ).toBe("from-arg");
  });

  it("uses the environment variable when the argument is absent", () => {
    expect(
      resolveModelName("openai", "complete", undefined, {
        [MODEL_ENV.openai.complete]: "from-env",
      }),
    ).toBe("from-env");
  });

  it("uses the default when neither the argument nor the environment is set", () => {
    expect(resolveModelName("gemini", "complete", "  ", {})).toBe(
      DEFAULT_MODELS.gemini.complete,
    );
    expect(resolveModelName("openai", "embed", undefined, {})).toBe(
      DEFAULT_MODELS.openai.embed,
    );
    expect(resolveModelName("anthropic", "complete", undefined, {})).toBe(
      DEFAULT_MODELS.anthropic.complete,
    );
  });
});

describe("documented defaults (checked 2026-12-01)", () => {
  it("matches the official replacement for each current id", () => {
    expect(DEFAULT_MODELS.gemini).toEqual({
      complete: "gemini-3.5-flash-lite",
      embed: "gemini-embedding-2",
    });
    expect(DEFAULT_MODELS.openai).toEqual({
      complete: "gpt-6-luna",
      embed: "text-embedding-3-small",
    });
    expect(DEFAULT_MODELS.anthropic.complete).toBe("claude-haiku-5-5");
  });
});

describe("OpenAI model wiring", () => {
  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it("sends the two-argument caller's default model", async () => {
    const fetchMock = vi.fn(
      async (_input: RequestInfo | URL, init?: RequestInit) => {
        void init;
        return new Response(
          JSON.stringify({ choices: [{ message: { content: "ok" } }] }),
          {
            status: 200,
          },
        );
      },
    );
    vi.stubGlobal("fetch", fetchMock);
    const provider = new OpenAIProvider("test-key");
    await provider.complete("hello");
    const body = JSON.parse(String(fetchMock.mock.calls[0]?.[1]?.body));
    expect(body.model).toBe(DEFAULT_MODELS.openai.complete);
  });

  it("sends an embed result at the length the provider returned", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn(
        async () =>
          new Response(
            JSON.stringify({
              data: [{ embedding: [1, 2, 3] }, { embedding: [4, 5] }],
            }),
            { status: 200 },
          ),
      ),
    );
    const provider = new OpenAIProvider("test-key");
    const rows = await provider.embed(["a", "b"]);
    expect(rows.map((row) => row.length)).toEqual([3, 2]);
  });

  it("tells the caller how to replace a missing model without echoing the key or body", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn(
        async () =>
          new Response("sk-test-secret should not leak", { status: 404 }),
      ),
    );
    const provider = new OpenAIProvider("sk-test-secret");
    await expect(provider.complete("hello")).rejects.toThrow(
      /モデル .+ が使えません。MOS_OPENAI_MODEL で別の名前を指定できます/,
    );
    try {
      await provider.complete("hello");
    } catch (error) {
      const message = error instanceof Error ? error.message : "";
      expect(message).not.toContain("sk-test-secret");
      expect(message).not.toContain("should not leak");
    }
  });
});
