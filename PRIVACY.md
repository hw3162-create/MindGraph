# Privacy and data flow

MindGraph starts with AI off. No analytics, advertising, remote fonts or telemetry are built in. The demo spaces contain fictional text. Personal entries belong in **我的空间**. A temporary space uses page memory and disappears on refresh. This does not suppress browser downloads, screenshots, the clipboard or logs kept by an enabled provider.

| Action | Data sent | Destination |
| --- | --- | --- |
| Offline notes, calendar, graph, search | No model request | Windows SQLite, browser storage or the temporary page |
| Enable model analysis | Availability request | Local Node server and Ollama for local mode or local vectors |
| Review a new entry with analysis on | Entry text including optional check-in text | Selected model via the Node server |
| Ask with recall on | Question, up to 180 node names for matching, up to four excerpts, path evidence, relevant notes and up to two prior turns since opening this chat or changing its search range | Selected model via the Node server |
| Enable local vectors separately | Question and first 480 characters from up to 60 eligible entries | Local Ollama embedding endpoint |
| Weekly or comparison reflection | Counts and node names | Selected model |

Opening settings reads only the configured provider origin from the local server. It displays the destination before consent. The model check script uses an exact loopback exception at `http://127.0.0.1:11434/v1/chat/completions` without a key. The normal remote configuration requires HTTPS.

A configured compatible provider can be remote. Selecting it requires explicit approval in settings. Operators choose the HTTPS endpoint, model and key through environment variables on the server. Provider retention policies apply. No remote model is necessary for offline use.

**禁止检索** excludes a journal entry from subsequent model recall and removes dependent notes and conversations. Disabling long-term memory prevents retrieval and model-generated statistical summaries. It does not prevent sending a newly typed question or explicitly requesting extraction. Switch AI off to prevent model requests. Changing spaces resets model consent.

Drafts, labels, stars, reviewed relations, notes and explicitly saved conversations remain in the selected space. A saved conversation can repeat private material. Generated text and notes can be inaccurate. Export files may include drafts. The optional mask is a screen aid, not encryption. See [storage](docs/DATA_STORAGE.md) and [recovery](docs/BACKUP_AND_RECOVERY.md).

The app offers reflection, not diagnosis or emergency response. Its brief crisis prompt uses keyword matching and can miss situations. Seek real-world assistance when necessary.

### Windows desktop

The WebView2 window starts a loopback server on an assigned port. Storage requests travel over private child process pipes. No HTTP endpoint serves the database. The installer stores program files under `%LOCALAPPDATA%\Programs\MindGraph`. Data, the WebView2 profile and automatic backups live separately under `%LOCALAPPDATA%\MindGraph` and survive removal of the program folder.

Personal entries and drafts are plaintext by default, including the latest JSON copy and up to seven daily snapshots under `Data\Backups`. Enabling personal-space encryption removes the managed plaintext copies and writes encrypted backups thereafter. Erasing the personal space removes managed backups. Individual deletions can remain in older snapshots. File removal cannot guarantee forensic erasure. Manual downloads, old browser data and external copies remain your responsibility. Closing normally waits for pending journal writes. Forced termination and power loss may lose edits. A local backup cannot protect against losing the entire device.

### Browser and demo

The interactive Pages site contains only 12 fictional entries. There is no journal upload or model endpoint in the demo. The hosting provider serves public assets. Personal entries belong in the local app. The web version keeps its language setting in browser storage.

The file picker previews entries in page memory. Confirming a selection creates a separate draft with retrieval and model analysis off. Existing drafts keep their own settings. Duplicate checks compare dates and whitespace-normalized text locally.

The assistant starts with the current graph. The 7-day and 30-day ranges end on the latest eligible entry in the space and can extend beyond that graph. Prior messages remain visible when changing scope, but are omitted from subsequent requests. The vector shortlist balances topical matches, pinned entries and recent entries. The weekly Mirror uses eligible sources only. Its optional AI question sends a count and topic labels to the selected provider. Exported Markdown is plaintext.

With BGE-M3 and local Qwen explicitly enabled, one additional eligible candidate excerpt of up to 480 characters may be checked by local Qwen. A matching quote shows text exists in that entry. It cannot prove relevance. This extra check is disabled for a remote chat provider.

### 3D graph, life timeline and annual review

These views use eligible entries locally and are hidden when memory is off. The timeline sends data only on **Generate reflection** with a model enabled. It sends a prompt and at most eight numbered dates and titles to the selected provider. A title can include a check-in or a short passage from a marked journal entry. Inspect the preview before sending. Only reference number ranges are checked automatically.

Saved year notes are independent text in the same workspace and its backups. Editing, excluding or deleting a diary entry does not delete these notes. Clear them from the annual report or erase the space. Notes stay out of model retrieval. Markdown exports include the current observation, counts and labels in plain text. Unsaved changes to the observation can be lost on navigation.
