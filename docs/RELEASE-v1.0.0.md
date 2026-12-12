# MindGraph v1.0.0 · draft release notes

**Release candidate. No release tag or package publication is implied.**

Explore a fictional 90-day graph or start a private journal. This candidate adds a calendar, local drafts, optional check-ins, reviewed source spans, reversible aliases, graph-based recall, interactive counts and a streaming reflection assistant. Encrypted storage and backups are optional.

## Upgrade

Export your old space before updating. Keep the browser profile and origin unchanged. Version 2 adds IDs and evidence fields when records are next written. Confirm a restore in a temporary space before replacing personal data. See [recovery](BACKUP_AND_RECOVERY.md).

## Known limits

- Simplified Chinese UI, limited Markdown and Chinese vocabulary. Suggested labels can be wrong.
- Browser storage quotas, no synchronization, no password recovery, no multi-user authentication.
- Local vectors need an installed embedding model. Docker defaults to offline use. Compatible-provider behavior depends on the configured endpoint.
- High node counts can reduce frame rates. Review [test results](TEST_REPORT.md).
- Before formal release, review CI results, verify the container on a clean host, test recovery on additional browsers and obtain owner approval.

License: [GPL-3.0-only](../LICENSE).
