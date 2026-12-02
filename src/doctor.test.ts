import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { doctorFailed, runDoctor } from "./doctor";

const SECRET = "sk-test-secret-value";

describe("runDoctor", () => {
  it("does not call fetch or print the key when --live is omitted", async () => {
    let calls = 0;
    const report = await runDoctor({
      env: {
        GEMINI_API_KEY: SECRET,
        OPENAI_API_KEY: "",
        ANTHROPIC_API_KEY: undefined,
      },
      fetchImpl: (async () => {
        calls += 1;
        throw new Error(SECRET);
      }) as typeof fetch,
      nodeVersion: "22.0.0",
    });
    const text = JSON.stringify(report);
    expect(calls).toBe(0);
    expect(text).not.toContain(SECRET);
    expect(
      report.providers.find((row) => row.kind === "gemini")?.keyPresent,
    ).toBe(true);
    expect(report.providers.find((row) => row.kind === "gemini")?.live).toBe(
      "skipped",
    );
    expect(doctorFailed(report)).toBe(false);
  });

  it("reports one provider as unusable without stopping the others or leaking the key", async () => {
    const report = await runDoctor({
      live: true,
      env: {
        GEMINI_API_KEY: SECRET,
        OPENAI_API_KEY: "openai-secret-value",
        ANTHROPIC_API_KEY: undefined,
      },
      nodeVersion: "22.0.0",
      fetchImpl: (async (input: string | URL) => {
        const url = String(input);
        if (url.includes("generativelanguage")) {
          return new Response(`missing ${SECRET}`, { status: 404 });
        }
        return new Response("ok", { status: 200 });
      }) as typeof fetch,
    });
    const text = JSON.stringify(report);
    expect(text).not.toContain(SECRET);
    expect(text).not.toContain("openai-secret-value");
    const gemini = report.providers.find((row) => row.kind === "gemini");
    const openai = report.providers.find((row) => row.kind === "openai");
    const anthropic = report.providers.find((row) => row.kind === "anthropic");
    expect(gemini?.live).toBe("unusable");
    expect(gemini?.note).toContain("MOS_GEMINI_MODEL");
    expect(openai?.live).toBe("usable");
    expect(anthropic?.live).toBe("not_configured");
    expect(doctorFailed(report)).toBe(true);
  });
});

describe("watch workflow", () => {
  it("does not run from a pull request", () => {
    const source = readFileSync(
      new URL("../.github/workflows/watch.yml", import.meta.url),
      "utf8",
    );
    expect(source).not.toMatch(/^on:[\s\S]*pull_request:/m);
    expect(source).not.toMatch(/pull_request:/);
  });
});
