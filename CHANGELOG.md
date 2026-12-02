# Changelog

## 0.3.1 — 2026-12-02

`mos-kit doctor`（`--live` を付けたときだけ各社へ 1 回 GET）を足した。鍵の値は出さない。週 1 回の workflow は、使えない接続先があるときだけ Issue を立てる。PR からは動かない。四半期の見直し Issue も、鍵なしで立つ。

Added `mos-kit doctor`. It calls a provider only with `--live`, and it never prints a key. The weekly workflow opens an issue only when a configured provider is unusable, and it does not run on pull requests.

## 0.3.0 — 2026-12-01

AI のモデル名を `src/ai/models.ts` に集め、引数と環境変数で差し替えられるようにした。既定の名前は、その日の各社の公式文書に合わせた（Gemini の生成は `gemini-3.5-flash-lite`、埋め込みは `gemini-embedding-2`、OpenAI の生成は `gpt-6-luna`、Anthropic は `claude-haiku-5-5`）。モデルが使えない応答では、鍵や本文を出さずに差し替えの環境変数を案内する。

`fetchPage` は既定で公開の宛先だけを取りにいく。手元の開発では `{ allowPrivateHosts: true }`。名前の検査だけで、名前解決の後の IP の差し替えまでは防げない。

Default model ids now live in one file and can be replaced without waiting for a release. `fetchPage` refuses private and loopback hosts unless local development opts in. The host check does not stop a public name that later resolves to a private address.

## 0.2.0 — 2026-11-13

判断の照合の型 `decision-record/v1`（schema、`judge`、`renderDecisionCard`）を追加した。

Added the decision-record/v1 schema, judge, and card renderer.

## 0.1.0 — 2026-09-13

AI の抽象、取得、出力、読み取り専用の基盤を最初の公開とした。

Initial release: AI providers, page fetch, output rendering, and the read-only platform base.
