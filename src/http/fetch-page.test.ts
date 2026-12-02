import { afterEach, describe, expect, it, vi } from "vitest";
import { FetchError } from "../errors";
import { fetchPage } from "./fetch-page";

describe("fetchPage", () => {
  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it("throws FetchError on non-2xx response", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn(async () => new Response("not found", { status: 404 })),
    );
    await expect(fetchPage("https://example.com/missing")).rejects.toThrow(
      FetchError,
    );
  });

  it("refuses private, loopback, and link-local hosts", async () => {
    const fetchMock = vi.fn();
    vi.stubGlobal("fetch", fetchMock);
    for (const url of [
      "http://localhost/secret",
      "http://127.0.0.1/",
      "http://10.0.0.1/",
      "http://169.254.169.254/latest/meta-data",
      "http://[::1]/",
    ]) {
      await expect(fetchPage(url)).rejects.toThrow(/private/i);
    }
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it("refuses a redirect from a public URL to a private host", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn(
        async () =>
          new Response(null, {
            status: 302,
            headers: { location: "http://10.0.0.1/inside" },
          }),
      ),
    );
    await expect(fetchPage("https://example.com/start")).rejects.toThrow(
      /private/i,
    );
  });

  it("allows a private host only when allowPrivateHosts is set", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn(async () => new Response("<p>local</p>", { status: 200 })),
    );
    const page = await fetchPage("http://127.0.0.1/local", {
      allowPrivateHosts: true,
    });
    expect(page.status).toBe(200);
    expect(page.html).toContain("local");
  });
});
