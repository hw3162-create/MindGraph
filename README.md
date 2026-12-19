<p align="center"><img src="assets/logo.svg" width="74" alt="MindGraph"></p>
<h1 align="center">MindGraph</h1>
<p align="center">A local-first journal that connects a thought to the days you wrote about it.</p>
<p align="center"><a href="README.zh-CN.md">简体中文</a> · <a href="#quick-start">Quick start</a> · <a href="PRIVACY.md">Privacy</a> · <a href="LICENSE">GPL-3.0-only</a></p>

**[Try the interactive demo](https://hw3162-create.github.io/MindGraph/)** · [Download source ZIP](https://github.com/hw3162-create/MindGraph/archive/refs/heads/main.zip) · [Desktop builds](https://github.com/hw3162-create/MindGraph/actions/workflows/check.yml)

Explore a fictional 90-day journal, select a node and trace its connections back to individual entries. Compare two periods or follow a topic as you drag the timeline. The demo works in English and Simplified Chinese. The local app has English navigation and key controls. Some prompts, the sample journal and built-in analysis remain in Chinese.

![Today, with recent entries and a small interactive map](assets/today.jpg)

## Quick start

**Windows x64** — Download the Windows artifact from a successful main run under [Actions](https://github.com/hw3162-create/MindGraph/actions/workflows/check.yml) while signed in. Extract the archive. Run `MindGraph-1.0.0-rc.7-Setup.exe` to install for your account and create a desktop shortcut. You can also launch `MindGraph.exe` from the complete extracted folder. Both use the same per-user SQLite database. Requires Windows 10 or 11 x64, .NET Framework 4.8 and the Edge WebView2 runtime. Preview builds are unsigned.

Minimize to the tray or close the window to flush the editor and exit. **Focus** hides extra controls while writing. Esc returns to the editor. Confirm the review to turn a draft into a journal entry.

**Moving from the browser** — Open your previous browser profile and address, switch to your personal space and export a backup in Settings. In the desktop app, preview the file and verify the counts before confirming. Restoring replaces the target space. Browser and desktop data remain separate. See [recovery](docs/BACKUP_AND_RECOVERY.md).

**macOS and Linux** — Keep the extracted folder intact. Launch `MindGraph.app` on macOS or `./Start.command` on Linux. These versions use your default browser.

**Source ZIP** — Install Node.js 22 or newer and extract the entire archive. Double-click `Start-MindGraph.cmd` on Windows or run `sh Start.command` on macOS/Linux. You can also start from a clone. No npm install or model download is required.

```sh
git clone https://github.com/hw3162-create/MindGraph.git
cd MindGraph
npm start
```

Open [127.0.0.1:5187](http://127.0.0.1:5187/). Use this exact address and the same browser profile to return to your journal. With Docker Compose, run `docker compose up --build` instead. The supplied container targets offline use. The host's Ollama service is not automatically accessible inside it.

**Upgrading?** Export your original space first. Read [backup and recovery](docs/BACKUP_AND_RECOVERY.md) before using a new version with personal data.

## Explore the workspace

Start on **Today** to write or reopen a recent entry. The five main destinations are Today, Journal, Mind map, Life timeline and Review. Assistant and Settings sit below the divider. Open Journal for Memory, Mind map for time controls and 3D, and Review for weekly reflections, insights and annual reports.

| Area | What to try |
| --- | --- |
| Journal · 日记 | Switch to 我的空间. Keep multiple named drafts. Write with headings, bold text or lists. Add an optional check-in, review evidence and edit labels. Find notes by keyword, calendar or favorite. |
| Graph · 心理图谱 | Tab into the graph, use arrow keys to move, then Enter or Space to inspect. Drag to pin, right-click to release, Shift-drag to select, double-click to explore neighbors. Dashed lines mean co-occurrence. A solid line indicates review. |
| Timeline · 时间演化 | Choose snapshot or cumulative playback. Compare two periods and open the source records behind each count. |
| Insights · 模式洞察 | Explore recorded emotions, needs and behavior alongside the number of days covered. Open a bar or calendar cell for evidence. |
| Memory · 重点记忆 | Star sources, adjust ranking, add grounded notes or merge aliases reversibly. Exclude individual records from future recall. |
| Assistant · AI 助手 | Ask “什么时候提到散步？” and inspect the retrieval path. Search the current graph, the last 7 or 30 days ending on the latest eligible entry, pinned entries or all eligible entries. Changing the range clears prior turns from future model requests. Save a conversation or a reflection only when you want it retained. |

![Mind map and original passages](assets/quiet-map.jpg)

## Three ways to revisit a journal

Try these in the local app with the 90-day sample. They respect the memory switch and individual retrieval exclusions.

- **3D universe** groups topics from the current graph period by category. Drag or use arrow keys to orbit, zoom with the wheel or buttons and pick a node to read its sources. Distances are visual layout choices.
- **Life timeline** shows marked entries, first event tags, goals, recurring actions and changes in the most frequent emotion tag. A change requires two adjacent recorded days within a week, each with a unique leading tag. Cross-year items are grouped by their last date. Optional AI reflection uses up to eight previewed highlights. Verify the dates and claims against the linked entries.
- **Year in review** shows writing days and monthly emotion mentions as a percentage of eligible entries. Select a month or ranked tag to inspect sources. Save a personal note explicitly or export a plain-text Markdown review.

## Local intelligence

![Offline architecture](assets/architecture.svg)

Browser JavaScript, SVG and a WebGL layer with Canvas fallback handle storage, graph physics, temporal analysis and offline search. The Node server serves an allowlist of files and forwards optional inference requests. Recall combines text overlap, labels, synonyms, two-hop graph expansion, time filters and star weights. Up to four passages are returned. Citation numbers are checked for range. Their presence cannot establish that the model interpreted a passage correctly.

1. For local inference, run Ollama on `127.0.0.1:11434` with `ollama pull qwen3.5:9b`. Optional vectors use `ollama pull nomic-embed-text`. Downloads require network access.
2. Open settings and authorize model analysis. Vectors require separate permission. With local Qwen and `ollama pull bge-m3`, select BGE-M3 to review a proposed match against the original excerpt. Nomic and remote chat modes only use vectors to rerank existing matches. If unavailable, lexical and graph recall remain usable.
3. For an optional OpenAI-compatible endpoint, the server operator sets `MINDGRAPH_CHAT_URL` to a full HTTPS chat-completions URL, `MINDGRAPH_MODEL` and optionally `MINDGRAPH_API_KEY` before launch. Select the compatible service and approve the data transfer in the UI. Never place credentials in a browser file or commit them.

## Privacy and limits

Windows desktop writes to SQLite under `%LOCALAPPDATA%\MindGraph\Data`. Web mode uses browser storage. Personal-space encryption and encrypted backup are opt-in. The temporary space is memory-only. Explicit exports and model calls can leave that space. Read [data flows](PRIVACY.md) and [security notes](SECURITY.md). Keep backups private.

Counts describe writing patterns. They do not measure mental health or prove causation. This is a reflection aid, not a diagnostic or emergency service.

## What's in the desktop preview

- Open **?** for a tour. Use **Mirror** to check a seven-day observation against its sources, revise it and save or export it.
- Import extracted Markdown files from Obsidian or Notion. For small ChatGPT exports, select `conversations.json`. Only user text from the active branch is imported. Preview files before saving. Same-date matches in entries, drafts and this batch are unchecked by default after whitespace normalization. You can include them manually. Confirm to create a separate draft excluded from model calls and retrieval by default.
- Review [packaging instructions, test results and limitations](docs/PHASES-11-19.md).

## Typography

Instrument Serif and Inter are served locally. See the [Instrument Serif license](assets/Instrument-OFL.txt) and [Inter license](assets/Inter-OFL.txt). Chinese text uses locally installed Source Han Serif and Sans, falling back to Noto CJK or the system fonts. The app makes no external font requests.

## Development

Windows packaging uses x64 Node 24 or newer, the .NET Framework compiler and a checksum-pinned Microsoft WebView2 SDK downloaded from NuGet. For an offline build set `MINDGRAPH_WEBVIEW_SDK` to the matching local .nupkg file. Run `npm run desktop` in a clean checkout with the matching Node license file available. Run `dist\MindGraph\MindGraph.exe --self-test` on a Windows desktop to exercise reconnect, draft persistence, locking and reopening in a fresh temporary profile. A zero exit code indicates success.

The [check workflow](.github/workflows/check.yml) runs a Compose smoke test and recovery scenarios in three browser engines. With the two Ollama models installed, `npm run models` checks a local compatible endpoint and six synthetic retrieval cases. It overrides remote provider settings for this child process.

Run `npm test`, `npm run lint` and `npm run evaluate`. See [architecture](docs/ARCHITECTURE.md), [synthetic evaluation](docs/EVALUATION.md), [test report](docs/TEST_REPORT.md), [roadmap](ROADMAP.md), [contributing](CONTRIBUTING.md), and [draft release notes](docs/RELEASE-v1.0.0.md).

Licensed under [GNU GPL version 3 only](LICENSE).
