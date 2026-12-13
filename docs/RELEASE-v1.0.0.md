# MindGraph v1.0.0 · draft release notes

**Release candidate. No release tag or package publication is implied.**

Explore a fictional 90-day graph or start a private journal. This candidate adds a calendar, named local drafts, optional check-ins, reviewed source spans, reversible aliases, graph-based recall, interactive counts and a streaming reflection assistant. Encrypted storage and backups are optional.

## Upgrade

Export your old space before updating. Keep the browser profile and origin unchanged. Version 2 adds IDs and evidence fields when records are next written. Confirm a restore in a temporary space before replacing personal data. See [recovery](BACKUP_AND_RECOVERY.md).

## Known limits

- Partial English UI, limited Markdown and Chinese vocabulary. Suggested labels can be wrong.
- Browser storage quotas, no synchronization, no password recovery, no multi-user authentication.
- Local vectors need an installed embedding model. Docker defaults to offline use. Compatible-provider behavior depends on the configured endpoint.
- High node counts can reduce frame rates. Review [test results](TEST_REPORT.md).
- Review the container and three browser jobs for the target commit. Independent privacy review, physical device testing and owner approval remain outstanding.

License: [GPL-3.0-only](../LICENSE).

### RC3 preflight

See [RC3 verification](PHASES-11-19.md). Before publication check the source archive, run the desktop previews on physical machines, confirm signing and notarization status, attach checksums for the actual release files and obtain owner approval. No permanent release or tag is created by the build workflow.
