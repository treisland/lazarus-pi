# Project compatibility policy

The roadmap implementation uses one coordinated schema upgrade after feature branches are integrated. Workers may develop optional fields against schema 2, but that intermediate representation is not a published file-format contract. The integrated release must explicitly migrate schema 1/2, validate new registries and references, and reject unsupported future versions.

Migration is a pure operation on a clone. It must preserve stable evidence, placement, source, section and story IDs and original attachments. Uncertain legacy tag parsing retains the original text rather than inventing assignments. New collections use explicit defaults. Validate the migrated result before attaching storage or replacing a good project.

Keep the original legacy file beside the project on its first upgraded save. Test previous versions, malformed references, save/reopen, bundle round trips, recovery, and edits after migration. Older app builds are not expected to read the upgraded schema; the handoff must explain this and recommend keeping a copy before upgrading.

Research data and organizational metadata are private unless an explicit presentation policy permits a specific field. The audience model is an allowlist, not a copy of the project with selected fields removed. New project fields must not silently enter audience exports.

One coordinator owns VERSION and migration orchestration. Feature modules own their validation helpers. Adding a registry requires reference/deletion rules and bounds, not just a default empty array.
