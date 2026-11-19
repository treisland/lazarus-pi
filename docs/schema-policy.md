# Project compatibility policy

The integrated local candidate uses schema 3, with explicit migrations from schema 1/2. Workers may develop optional fields against schema 2, but that intermediate representation is not a published file-format contract. The integrated release must explicitly migrate schema 1/2, validate new registries and references, and reject unsupported future versions.

Migration is a pure operation on a clone. It must preserve stable evidence, placement, source, section and story IDs and original attachments. Uncertain legacy tag parsing retains the original text rather than inventing assignments. New collections use explicit defaults. Validate the migrated result before attaching storage or replacing a good project.

Keep the original legacy file beside the project on its first upgraded save. Test previous versions, malformed references, save/reopen, bundle round trips, recovery, and edits after migration. Older app builds are not expected to read the upgraded schema; the handoff must explain this and recommend keeping a copy before upgrading.

Research data and organizational metadata are private unless an explicit presentation policy permits a specific field. The audience model is an allowlist, not a copy of the project with selected fields removed. New project fields must not silently enter audience exports.

One coordinator owns VERSION and migration orchestration. Feature modules own their validation helpers. Adding a registry requires reference/deletion rules and bounds, not just a default empty array.

## Optional schema 3 extensions for milestones 20–23

`notes` is an optional registry. Loading a legacy notebook creates its first stable note and retains the root `notebook` compatibility text; edits to that first note synchronize it. Notes have globally unique IDs, title/text, pinned/archived state, timestamps, context links and audio source IDs. Limits are 500 notes, 500,000 characters per note, 5 million total characters, and 100 context links/recordings per note. Normal project JSON limits still apply.

Context links retain evidence/source IDs and optional page/start/end. Deleted context targets are retained as unavailable links rather than deleting the observation. Recording IDs must resolve. An audio source with `privateNoteId` must name an existing note that lists it. Deleting an owned recording is blocked while referenced. Excerpt evidence stores `attributes.noteId`, which must resolve. Archive is reversible; no permanent note-deletion UI is introduced.

Private note recordings cannot be audience-approved or chosen as narration. Audience projection excludes note excerpt identities, clip sources and reveal-group references independently of the ordinary evidence private flag. Complete research bundles still contain private research by design.

Boards may store validated `connectionDefaults` and up to 30 named `connectionLegend` entries. A connection's `appearanceOverrides` records only customized properties; legacy explicit appearance becomes overrides so existing work does not change. Effective values remain synchronized to legacy connection fields. New connections inherit defaults. Line style, color, width, arrow, routing, attachment appearance and pin color are independent. Optional new-board preferences are local app settings, not a retroactive change to saved boards.

Manual `bends` contain at most 20 bounded numeric points; the first point also populates the legacy `bend` alias. Saved story layouts copy geometry independently. Audience rendering receives only explicitly allowed appearance and numeric geometry fields. Dotted lines and physical pins are supported by editor, story stage and offline player.

New UI gestures require two distinct attached endpoints. Legacy free endpoints remain loadable and repairable. Migrated self-links carry `needsReconnect`, preserving labels/notes/citations while excluding invalid links from audience delivery. A new unflagged self-link fails validation. Detail pins support image content and the displayed first-page PDF preview; coordinates follow the contained content bounds, not the surrounding card box.

Source thumbnail caches, preview revisions, availability results, inspector widths/tabs and library view preference are transient or local profile state. Original copied assets and linked-file permission grants keep their existing ownership and persistence rules.

## Milestone 24 media framing

An optional placement-only `mediaFit` object stores `mode` (fit/fill/actual) and normalized `x`/`y` positions in [0,1]. Missing settings mean centered Fit. Unknown properties, invalid modes, non-finite values and out-of-range positions are rejected. Duplication copies framing; reuse starts with centered Fit. Original assets, evidence privacy and audience approval are unchanged. Viewer zoom and saved audience framing remain independent.

## Milestone 25 appearance and optional information

Boards may store `cardDefaults`; placements may store `cardAppearance` overrides. Validated fields cover separate title/body font, size (8–72 px), weight, italic, alignment and color, plus body/type/status/citation/tag visibility. Theme-default values use the literal `auto`. Fonts, alignment and weight are fixed choices; colors are six-digit hex. Unknown keys and malformed values are rejected. Missing settings preserve the existing appearance. Effective audience appearance is projected through an explicit field allowlist.

Duplicated cards copy placement overrides independently; reused evidence starts by inheriting its destination board defaults. Visibility keeps the original evidence text, tags, citations and review state saved. Hiding a citation footer never hides the private-research marker. Privacy and audience approval remain separate from appearance.

Connection defaults/overrides add `showLabel`, `showStatus`, `labelFont`, `labelSize` (8–36 px), `labelWeight`, `labelItalic`, `labelColor` and `labelBackground`. Background accepts `auto`, `none` or validated hex; text color accepts `auto` or hex. New empty labels are valid, with no label pill or status by default. Legacy explicit certainty/status is preserved on initialization. Label visibility does not remove certainty, notes or citations. Story/audience/offline render only the allowlisted appearance fields; the standalone script's shared renderer is normalized before its CSP hash is computed.

## Milestone 26 local draft and destination metadata

Project schema remains 3. Case Desk caches validated draft summaries by file modification/size, with bounded cache storage and concurrent local checks; this is transient UI metadata, not audience content. Ordinary drafts are distinguished from a validated fallback recovery copy. Saved managed drafts receive a local `.saved-to-folder.json` marker so a pruned catalog archive cannot resurrect old snapshots.

Permanent-save destinations use native-granted parent locations and validated single-component folder names. Creation is exclusive; existing folders are never overwritten. Imported bundles use readable collision-safe child folders and retain their original project identities and source contents.

Discard is restricted to validated directories under the trusted local draft root, excludes the current project and respects project locks. It stages a draft under a valid managed-folder name, releases its own lock, and delegates to the system Recycle Bin. A recycling failure attempts to restore the original directory. A restored recycled directory remains discoverable by Case Desk. These local management operations do not alter audience approval or private-research rules.

## Milestone 27 personal workspace appearance

Project schema remains unchanged. Local app preference `th-appearance-v1` contains only the validated theme, light/dark/system mode, accent choice/custom hex color, canvas pattern/intensity and neutral-card treatment. Unknown keys, invalid enums, non-finite intensity and malformed colors are rejected; invalid stored preferences fall back to the established light/dark preference. Existing `th-theme` values migrate and remain synchronized for the quick toggle.

Live preview updates CSS tokens and neutral-card display without mutating project evidence, placement overrides, history, assets or audience approvals. Apply persists personal settings; Cancel/Escape restores saved settings using the current OS mode. Only default white cards receive the optional parchment/dark treatment. Explicit evidence fills and typography colors remain project data and take precedence. Audience/export styling continues to use project-defined appearance; personal workspace treatment is not projected.

## Milestone 28 connection workbench

Additive version-3 connection appearance fields: `pinSize` (`small`, `medium`, `large`; default `medium`) and `pinVisibility` (`connected`, `connected-hover`, `always`; default `connected-hover`). Both participate in board inheritance, individual overrides, validation and allowlisted audience projection. Connected heads remain visible; visibility controls unused editor attachment targets. When adjacent connections disagree, the selected connection controls the card’s unused targets, otherwise the first explicit visibility override does. Audience views have no unused editor targets. Defaults dialogs edit a clone; only Apply records one project-history mutation. Recent colors and expanded sections are personal local preferences. Future-board defaults are saved only on Apply when checked.

## Milestone 29 direct actions, stacking and media replacement

Version-3 additive placement field `stackOrder`: integer 0–5000. Missing values use stable existing card order; arranging normalizes the board’s order. Order is placement-local and never an evidence content field. Saved view layout captures its own `stackOrder`; projection sends only that saved rank (legacy layouts use saved card order). Reveal order remains independent. Story/offline pin overlays stay above every possible card rank.

Optional connection `relationshipType` is a validated semantic choice: supports, contradicts, related, reports or raises-question. Absence means plain connection. It is independent of label/status and appearance overrides.

Replacement adds a new source, retains the former source and references, and changes only the shared evidence’s primary media. `attributes.mediaReplacementReview` records previous/new source IDs, former detail-pin coordinates, timestamp range, crop settings and prior approval. Invalid media-specific active values are cleared; card/connection IDs, graph attachments, geometry and text stay intact. Approval is revoked. The review record is private research metadata excluded from audience projection. Affected saved detail coordinates are cleared and views marked for review, while their card stacking/geometry stays fixed. Undo restores the entire pre-replacement state.

Camera-only focus/minimap navigation never writes evidence or edit history. Bookmark and Case Desk camera validation now permits zoom down to 0.000001 so a very large valid board can fit without being clipped by the previous zoom floor. Minimap visibility and inspector disclosure preferences are local device settings.

## Optional shared relationship claims (milestone 31)

Schema 3 projects may include `relationshipClaims` (up to 5,000). Absence is valid for older projects. Each claim has a unique registry identity, two distinct person/entity evidence IDs, a type, direction, certainty (`confirmed`, `unverified`, `disputed`), period label/start/end, notes, citations and disjoint supporting/contradicting canonical evidence IDs. Claim citations use the same source/page/time rules as evidence citations. Invalid identities, references, dates, roles and display endpoints are rejected on load/save.

Board connections can optionally reference a `claimId`. Their endpoint placements must correspond to the canonical entity IDs. Semantic content is resolved from the claim; visual geometry and appearance stay on the board connection. Legacy freeform connectors remain unchanged until explicitly promoted. Removing a placement removes its display edges, not the canonical claim or evidence; deleting canonical evidence removes endpoint claims and support/contradiction references. Research bundles keep the registry with the project. Audience projections use only the selected public display's derived label, direction and certainty, excluding canonical notes, supporting evidence IDs and citations.

## Optional entity photo layout

Entity records can set `attributes.entityLayout` to `photo` or `compact`, alongside the existing image `portraitSourceId`. Missing layout retains the compact legacy profile. Other values and non-image portrait sources are rejected. Conversion retains the original image source field and canonical evidence identity. Photo entities and compact portraits can retain image-detail endpoints; replacing/removing a portrait moves obsolete detail endpoints to card edges and retains review coordinates. Placement mediaFit remains independent across boards. These fields do not add portrait pixels, source IDs or private profile notes to audience projections.

## Witness statements and investigation claims (milestone 40)

Schema 3 supports private `statement` evidence records. The speaker label remains available if the optional person record is deleted. `attributes.statement` stores the interview and event dates, investigator notes, and excerpts. An excerpt has its own identity within the statement, a verbatim passage, an observation classification, optional attribution and estimate, an optional citation, and an optional shared-origin source. Citations use the same source, page, and time-range validation as other evidence.

The optional `investigationClaims` registry stores free-text assertions, review status and rationale, citations, evidence links, and follow-ups. Each link points to an evidence record, a specific statement excerpt, or a direct source citation and records its role, explanation, and limitations. Follow-ups can cite a resolution source. Deleting an excerpt or evidence record detaches its claim links. Existing relationship claims keep their own registry and board behavior.

An assertion can optionally specify `kind` as `claim` or `hypothesis`. An evidence link may point to a different investigation claim or a canonical relationship through `claimId` in place of evidence or a citation. It may also specify a weight (`unassessed`, `weak`, `moderate`, or `strong`) and a known `originSourceId`. Deleting a target claim detaches its incoming links. Older assertions default to claims with unassessed links.

Research bundles retain the full records and source assets. Audience projections omit private statements and the investigation-claim registry. Sources used as statement originals or excerpt citations are excluded from audience citations and media delivery while referenced by private statements.
