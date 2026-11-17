# Local desktop delivery

The implementation target is the existing Windows x64 Electron application. Every candidate identifies its source commit and runs the Electron journeys against the rebuilt portable executable. Development-mode results alone do not establish packaged behavior.

No CI, public publishing, paid signup, signing certificate or hosted update service is introduced. Full release automation remains deferred by the user's instruction. A portable build permits local testing without those services.

For later installer delivery, use a signed per-user installer with a separate application-data directory. Never overwrite investigations during install/uninstall. Verify update artifacts and signatures before executing; publish through an explicitly chosen HTTPS endpoint. Uninstall and downgrade need tested data-preservation behavior. Do not implement an insecure updater merely to expose an Update button.

Signing requires an actual certificate/provider and publisher identity. macOS notarization and Linux packaging need their respective build/runtime environments. These cannot be certified by Windows-only tests. Record these as external prerequisites rather than claiming cross-platform acceptance.

Recovery remains a local application feature: serialized saves, a previous valid snapshot, conflict detection and recoverable drafts. Fault tests and bundle/migration round trips belong in the local suite. Backups and recovery copies are not substitutes for an independently retained investigation copy before upgrading.

Final local handoff includes the portable artifact path, branch/PR and exact commit, install/run commands, test results, demo project, manual checklist, schema migration guidance and remaining external prerequisites. User acceptance remains pending until the user tests that candidate.
