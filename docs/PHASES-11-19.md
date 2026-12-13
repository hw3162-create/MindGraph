# MindGraph · 1.0.0-rc.3

[Interactive demo](https://hw3162-create.github.io/MindGraph/) · [Builds](https://github.com/hw3162-create/MindGraph/actions/workflows/check.yml) · [中文使用指南](../README.zh-CN.md)

| Phase | Included | Limits |
| --- | --- | --- |
| 11 | ZIP launch scripts and desktop artifacts for Windows, macOS and Linux. Bundled runtime opens the default browser. | Unsigned portable builds. No installer or automatic updates. |
| 12 | Refreshed map, contrast, source inspector and three interactive tour actions under **?**. | Physical device and screen reader checks remain. |
| 13 | WebGL batches links and overview dots for large graphs. Canvas and SVG are fallbacks. | Dense overview simplifies link styles. Check confirmation in the details pane. Zoom for labels. |
| 14 | Optional BGE-M3 candidate with local Qwen review and a verbatim excerpt check. | Excerpt matching alone cannot establish semantic correctness. |
| 15 | Mirror shows a seven-day observation, preceding week count, evidence, optional AI follow-up and an editable reflection. | Only user-confirmed reflections enter memory. No clinical interpretation. |
| 16 | TXT, extracted Obsidian / Notion Markdown, date metadata and small ChatGPT conversations.json files. | Up to 3 MB total per selection and 6,000 characters per entry. No ZIP, CSV, attachments or other branches. |
| 17 | English navigation and common controls. Separate Chinese / English Pages demo with 12 fictional entries. | Local sample text, some prompts and model output are Chinese. |
| 18 | Tests for exclusions, hidden links, imports, consent defaults, quote checks and browser flows. | Internal checks only. Independent security review is outstanding. |
| 19 | Documentation, CI packaging, deploy workflow and draft notes. | No official tag, signed binaries or release publication. |

## How to reproduce

Use Node.js 22 or newer. Run `npm test`, `npm run lint` and start the app on its default port with `npm start`. Run `npm run smoke` separately. For browser tests, install the version of playwright-core in [the workflow](../.github/workflows/check.yml) and the corresponding browsers. Run `node scripts/experience.cjs chromium` and `node scripts/benchmark.cjs` with Chrome installed. The latter uses fresh contexts with synthetic entries.

For packaging, point NODE_LICENSE_FILE to the official LICENSE matching the running Node.js version. From the repository root run `node scripts/package.cjs` with a clean output directory, then `node scripts/package-smoke.cjs`. The smoke check starts the bundled runtime on port 5194. Windows packaging uses the .NET Framework C# compiler. The workflow archives Unix files with tar to retain executable permissions. Keep all files together. Licenses and source links are included in the package.

## Graph measurements

Windows, headless Chrome 158, 1280 × 800. The median of five trials per row. Each sample uses 16 requestAnimationFrame intervals during layout. The zoom column measures synthetic wheel event to next callback during layout. These are browser callback rates, not physical display frame guarantees. The RC2 comparison used the same dataset shape and device on a separate run. Different background load affects the measurements.

| Nodes / links | RC2 callbacks/s | RC3 WebGL callbacks/s | RC3 build ms | RC3 zoom ms |
| --- | ---: | ---: | ---: | ---: |
| 500 / 500 | 48.9 | 221.6 | 47.5 | 4.6 |
| 1,000 / 1,000 | 17.8 | 146.1 | 69.1 | 6.5 |
| 1,000 / 4,000 | 5.2 | 140.4 | 117.7 | 8.0 |

## Synthetic Chinese retrieval

Run `npm run retrieval` with the default server and Ollama models qwen3.5:9b, nomic-embed-text and bge-m3. [The script](../scripts/retrieval.cjs) uses 16 fictional entries and 36 questions. All combined methods matched 16/16 literal questions and returned no results on 4/4 unrelated questions in this run.

| Method | Paraphrase top 1 | Paraphrase top 4 |
| --- | ---: | ---: |
| Offline graph | 3/16 | 3/16 |
| Graph + Qwen | 10/16 | 12/16 |
| Graph + Qwen + Nomic reranking | 11/16 | 12/16 |
| Graph + Qwen + BGE-M3 reranking | 10/16 | 12/16 |
| Graph + Qwen + BGE-M3 with excerpt review | 14/16 | 15/16 |

Forced raw BGE-M3 nearest-neighbor selection reached 16/16 paraphrases but also returned an entry for every unrelated query. This is why the app requires corroboration. The examples guided implementation and are internal regression fixtures. A larger independent set is needed to measure generalization. No paid provider was used.

## Privacy checklist

Pages publishes only the demo HTML, JS and CSS from the main branch. No journal APIs or persistent storage are used by the demo. Importing into a normal workspace may autosave a draft before review. Use a temporary workspace for a trial import and enable encryption before importing personal data. The weekly export is plaintext. Read [privacy notes](../PRIVACY.md) and [recovery instructions](BACKUP_AND_RECOVERY.md) before upgrading.
