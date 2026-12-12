<p align="center"><img src="assets/logo.svg" width="78" alt="MindGraph logo"></p>
<h1 align="center">MindGraph</h1>
<p align="center">A local-first journal graph for tracing patterns back to your own words.</p>
<p align="center"><a href="README.zh-CN.md">简体中文</a> · <a href="#quick-start">Quick start</a> · <a href="#how-recall-works">How recall works</a></p>

When you remember feeling uneasy before a presentation, which other entries might help you understand that moment? MindGraph connects the people, events, feelings and actions you record. You can inspect each connection, change its meaning or hide it.

![90-day fictional journal playback](assets/timeline.gif)

The interface and built-in vocabulary are in Simplified Chinese. New installations open a 90-day fictional journal. The original eight-entry demo is available from the space menu. Your personal journal lives in a separate browser storage key.

## Quick start

With Node.js 22+ and Git installed, run these commands. The app has no runtime npm dependencies.

```sh
git clone https://github.com/hw3162-create/MindGraph.git
cd MindGraph
node server.mjs
```

Open [127.0.0.1:5187](http://127.0.0.1:5187/). For a quick offline preview you can also open `index.html` directly. Stick to one origin for your journal because file and HTTP storage are separate.

### Try the sample graph

1. Select **焦虑** (anxiety), then open **查看全部相关日记** to read the original entries. Dashed edges indicate shared entries. Confirming an association makes its line solid. Proximity and shared entries do not imply causation.
2. Drag a node to see the network settle. **分类聚类** groups nodes by emotion, event, thought, need and behavior. The moon toggles dark mode.
3. Open **日记** (journal) and mark a relevant entry with **重点记忆**. It gets a ranking boost in future searches.
4. Open **AI 助手** (recall) and try `我什么时候会焦虑？`. Expand a result to see the original text and any graph path that led to it.
5. Choose **写日记** to type or import UTF-8 TXT or Markdown. Review the proposed labels before saving. Saving always goes to your personal space. Each entry is limited to 6,000 characters and 12 labels. Separate entries with a line containing `---`.

## Explore time and structure

Select the clock view (时间), then press Space or the play button. Use the date button to set the range. Cumulative mode includes entries from the start through the cursor. Snapshot mode uses the current day, a trailing week or the calendar month to date. The bars count tag occurrences. Comparing intervals shows counts and shares of entries, with expandable evidence. Graph edges use current visibility and confirmation settings. Confirmation history starts with this update.

Shift-drag to select nodes. Drag a node to pin it, right-click to release, or double-click for one- and two-hop focus. The top-right controls export SVG and PNG. Exports may contain personal labels. Recall uses the active period.

[Architecture](docs/ARCHITECTURE.md) · [Tests](docs/TEST_REPORT.md) · [Roadmap](docs/ROADMAP.md)

## How recall works

![Architecture of the offline graph, browser persistence and optional on-device model](assets/architecture.svg)

- **Memory.** The browser keeps original entries, reviewed labels, stars and relationship edits. On load it rebuilds the graph from this record. Repeated labels merge by exact name. A star boosts a relevant entry by 32% and never retrieves unrelated text on its own.
- **Retrieval.** Offline mode uses a small Chinese synonym dictionary, label matching and two-character text overlap. Optional Qwen maps a question to up to three of the 180 most frequent node names. Unknown names are discarded.
- **Graph expansion.** Search follows visible edges up to two hops. Confirmation strengthens a path. A related entry can occupy one of four result slots to show a connection across entries. Removing an edge excludes that route, while independent text matches and alternate routes can still surface the entry.
- **Generation.** In AI mode the local model receives up to four excerpts of 650 characters each, paths and confirmed notes. The app checks citation numbers and keeps the source text available. Valid numbering does not guarantee an accurate answer. Offline mode shows the evidence directly.

### Optional local AI

Install Ollama and use a machine capable of running the 9B model. Downloading the model requires network access and several GB of disk space.

```sh
ollama pull qwen3.5:9b
```

Start Ollama if it is not already listening at `127.0.0.1:11434`. Run MindGraph through Node, open the space menu at the top right and check **使用本机 Ollama**. Reloading the page turns AI off. The local server supports label extraction, semantic matching and graph-grounded answers. No vector database is required.

## Privacy and limits

- Browser localStorage is **unencrypted** and quota-limited. Clearing site data removes the journal. The JSON export includes private text and currently has no built-in restore command. Keep exports out of Git.
- The Node server listens on loopback and forwards AI requests to local Ollama. Enabling AI shares new entry text, questions, node names and retrieved evidence with that service. Use a trusted device and model setup.
- The force layout is designed for personal collections. Large graphs may slow down. Keyword matches can miss context or negation, and AI suggestions can be wrong. Review them. This is a reflection tool with no diagnostic function.

## Development

Run `node --test` to check retrieval. The layout lives in `graph.js`, ranking in `memory.js`, journal workflows in `app.js` and the optional model adapter in `server.mjs`. Use fictional examples for bug reports and screenshots.
