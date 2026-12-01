# @start-x-work/mos-kit

Shared foundation for Marketing-OS OSS toolkits.

## What it provides

- **AI abstraction** — `createProvider(model, apiKey, options?)` for Gemini, OpenAI, and Anthropic. `options.model` and `options.embedModel` override the default ids. The same override is available from `MOS_GEMINI_MODEL`, `MOS_GEMINI_EMBED_MODEL`, `MOS_OPENAI_MODEL`, `MOS_OPENAI_EMBED_MODEL`, and `MOS_ANTHROPIC_MODEL`. A call with two arguments keeps working. Default ids are in `src/ai/models.ts`.
- **Errors** — `CliError`, `FetchError`, `AIError`
- **HTTP** — `fetchPage` with cheerio parsing and a 15s timeout. The destination must be a public host (`http` and `https`). Pass `{ allowPrivateHosts: true }` only for local development. 名前の検査だけで、名前解決の後の IP の差し替えまでは防げない。
- **Output** — `render(result, format)` for json/table/markdown strings
- **Read-only platform base** — `ReadOnlyPlatform` without write methods
- **Commercial hint** — `COMMERCIAL_HINT` for optional OSS → commercial links
- **Decision record** — `DecisionRecordSchema`, `judge`, `renderDecisionCard` for checking a decision against its outcome (`decision-record/v1`, [docs](docs/decision-record.md))

## Design constraints

This package intentionally does **not** expose create/update/post/publish APIs.
Ads and Social toolkits inherit `ReadOnlyPlatform` to keep automated submission
and posting structurally out of scope.

## Install

```bash
npm install @start-x-work/mos-kit
```

## 関連 OSS / Marketing-OS OSS line

これらのツールキットが `mos-kit` を基盤に使っています:

- [marketing-os-seo](https://github.com/start-x-work/marketing-os-seo) — SEO (LLMO/AEO) · `npx @start-x-work/mos-seo`
- [marketing-os-ads](https://github.com/start-x-work/marketing-os-ads) — Ads · `npx @start-x-work/mos-ads`
- [marketing-os-social](https://github.com/start-x-work/marketing-os-social) — Social · `npx @start-x-work/mos-social`

同じ OSS ライン: [mos-video](https://github.com/start-x-work/mos-video)（SNS動画の内製パイプライン）・[mos-creative](https://github.com/start-x-work/mos-creative)（クリエイティブ制作支援）・[manifesto](https://github.com/start-x-work/manifesto)（思想・境界線）。

## License

Apache-2.0
