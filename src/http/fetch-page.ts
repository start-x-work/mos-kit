import * as cheerio from "cheerio";
import { CliError, FetchError } from "../errors";
import { fetchFollowingPublicRedirects } from "./safe-fetch";

export interface FetchedPage {
  url: string;
  status: number;
  html: string;
  $: cheerio.CheerioAPI;
}

export interface FetchPageOptions {
  /** Local development only. Default refuses private, loopback, and link-local hosts. */
  allowPrivateHosts?: boolean;
}

function pageInit(): RequestInit {
  return {
    headers: { "User-Agent": "mos-bot/1.0 (+https://marketing-os.jp)" },
    signal: AbortSignal.timeout(15_000),
  };
}

export async function fetchPage(
  url: string,
  options: FetchPageOptions = {},
): Promise<FetchedPage> {
  let res: Response;
  try {
    res = options.allowPrivateHosts
      ? await fetch(url, pageInit())
      : await fetchFollowingPublicRedirects(url, pageInit(), {
          allowHttp: true,
        });
  } catch (error) {
    if (error instanceof CliError) throw error;
    throw new FetchError(
      url,
      0,
      error instanceof Error ? error.message : "request failed",
    );
  }
  if (!res.ok) {
    throw new FetchError(url, res.status);
  }
  const html = await res.text();
  return { url, status: res.status, html, $: cheerio.load(html) };
}

export function resolveFromUrl(url: string, path: string): string {
  return new URL(path, url).toString();
}
