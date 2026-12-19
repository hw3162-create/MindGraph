# Storage model · v2

Personal records use mgMine. mgDemo and mgSeries are separate fictional spaces. mgMode and mgTheme are UI preferences. The temporary space has no storage key. Browser origin, profile and port determine which records are accessible.

Engine.migrate works on a copy. Legacy rows keep text, date and tags. Missing IDs and entity evidence are derived in memory. A subsequent save writes version 2. Unsupported future versions and invalid required fields are rejected. Never run an old client alongside an upgraded one. Export a pre-upgrade copy first.

Each row includes an ID, calendar date, optional local time, source text, raw and canonical labels, entity spans, user flags and optional check-ins. Original text is retained for alias undo. A position or edge edit stores label names. The graph is rebuilt from rows, with no persistent vector index. Candidate relationships require a matching span and confirmation. Entity IDs are local to this dataset.

Editing or deleting a source invalidates dependent notes and saved conversations. Removing the last supporting source prunes unsupported graph state. The app cannot erase copies outside this profile. Concurrency detection compares the stored value before writing and does not provide multi-tab transactions.

Web mode keeps existing localStorage data. It is synchronous, quota-limited and rewritten as a complete snapshot. No background migration runs.

The Windows window starts in mgMine. A bundled Node process owns `Data/journal.sqlite3` and accepts reads and writes on private pipes. It stores one serialized workspace per row with full synchronous commits, including ciphertext for a locked journal. The process also stores display preferences. The editor flushes after 350 ms idle or on normal close. A failed save prompts before exit. A temporary space has no persisted journal. Desktop and web data are independent.

Optional personal-space encryption uses browser Web Crypto, PBKDF2-HMAC-SHA-256 with 600,000 iterations and a random 16-byte salt, then AES-256-GCM with a fresh 12-byte IV for each write. Keys stay in page memory. Lock reloads the app after queued writes. Idle timeout is five minutes, subject to browser timer throttling. Close other tabs before changing encryption. Browser or disk history can retain older plaintext copies.
