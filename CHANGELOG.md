# Changelog

## 1.0.0-rc.7

- Phase 20 adds single-instance startup, tray restore, an assigned loopback port and service recovery on Windows.
- Phase 21 stores Windows workspaces in SQLite with rotating personal backups and waits for pending draft writes on normal exit.
- Phase 22 bundles a WebView2 window and a per-user installer with a desktop shortcut. Existing browser records are left in place.
- Phase 23 adds a distraction-free editor with three type settings and Escape to return.

## 1.0.0-rc.6

- Redesigned Today as a writing and reading space. Grouped existing tools under five primary destinations and simplified the journal editor.
- Updated light and dark themes, graph and 3D rendering, the logo and the read-only demo. Bundled Latin typefaces locally.
- Preserved the workspace format, retrieval rules and model permissions.

## 1.0.0-rc.5

- Explore a perspective 3D graph with rotation, zoom, linked topics and source entries.
- Review an offline life timeline with optional AI commentary on previewed highlights.
- Inspect annual emotion trends, save private year notes and download Markdown reports.

## 1.0.0-rc.4

- Preview imports in pages, flag possible duplicates and isolate selected entries in their own excluded draft. A broken file no longer blocks other files.
- Keep the review and draft intact on a failed journal write. Changing the backup file or password clears the restore preview.
- Scope assistant retrieval to the current graph, 7 or 30 days, pinned entries or the entire journal. Reset model context on scope changes and include older relevant sources in the vector shortlist.

## 1.0.0-rc.3

- Added desktop launchers, portable build jobs, an interactive bilingual Pages demo and a guided tour.
- Added WebGL and Canvas graph layers, local BGE-M3 with quote checking, weekly reflections and Markdown / ChatGPT import.
- Added [verification notes and reproducible scripts](docs/PHASES-11-19.md). This is a release candidate.

## 1.0.0-rc.2

- Added named drafts with legacy migration, keyboard graph navigation, compact large graphs and full-range calendars.
- Kept unsaved encrypted edits recoverable after a failed write and lock. Added backup validation, provider destination previews and separate local model checks.
- Limited vector ranking to supported sources after a small synthetic comparison. Added a separate set of Chinese evaluation examples.
- Added Linux container startup checks and isolated recovery tests for three browser engines.

## 1.0.0-rc.1

- Added reviewed journal editing, optional check-ins, calendar, Markdown subset, aliases, evidence and typed relations.
- Added opt-in chat, local graph recall, model adapters, source controls, trends and weekly summaries.
- Added encrypted storage and exports, recovery preview, temporary space, tests and container support.

[Earlier graph and timeline work](docs/CHANGELOG.md) · [Draft release notes](docs/RELEASE-v1.0.0.md)
