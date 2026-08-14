# DSH DeepSeek Token Cost Today

A small floating status bar for the [DSH](https://github.com/deepseek-ai/dsh) harness that shows **today's per-model token usage and cost**, pulled from the DeepSeek platform dashboard (`platform.deepseek.com/usage`).

一个 DSH 动态插件：右下角悬浮状态栏，显示 DeepSeek 平台「当天」各模型的 token 消耗与费用（真实账单）。

## What it shows

- Pill: `今日 · 82,260,153 tok · ¥12.34`
- Panel: per-model `入 / 出 / 总 token` + cost, plus today's request count, total tokens, and total cost.

## Requirements

- A DSH environment (dynamic Cordis plugin capability).
- A DeepSeek platform login session `userToken` (this is **not** the API key).

## Setup

1. Copy the config template and fill in your token:

   ```sh
   cp deepseek-platform.example.json deepseek-platform.json
   ```

   then edit `deepseek-platform.json`:

   ```json
   { "userToken": "YOUR_USER_TOKEN" }
   ```

2. Get the `userToken`: log in at `platform.deepseek.com` → DevTools (F12) → Application → Local Storage → `platform.deepseek.com` → copy the `userToken` value.

## Install

In a DSH session, use the `cordis_define` tool:

- `code.host` ← paste the contents of [`host.js`](host.js)
- `code.client` ← paste the contents of [`client.js`](client.js)
- `kind: new`, any `idPrefix` (e.g. `tkcost`)

Then `cordis_run` to activate it. The pill appears in the bottom-right corner; it auto-syncs on load and every 5 minutes, with a manual **同步平台** button in the panel.

## Security

- `userToken` is an account-level credential. `deepseek-platform.json` is already in `.gitignore` — do not commit it, and do not share it.
- The endpoints used (`platform.deepseek.com/api/v0/usage/*`) are **undocumented private** endpoints and may change or break without notice. This project relies on them as-is.

## License

[MIT](LICENSE)
