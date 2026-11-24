# Milestone 25: Card typography and optional information

Status: implemented locally and automatically verified. User acceptance and packaged verification pending.

![Typography and optional information concept](../design/concepts/true-holmes/card-typography-poc.png)

## Scope

- Cards can be complete with a title alone. Empty body content creates no board placeholder; the inspector retains an editable content field.
- Appearance provides separate title/body font (theme default, Interface, Serif, Monospace), size, weight, italic/regular, alignment, named color swatches, custom color and theme-color reset, with a live sample.
- Visible information switches control body text, type badge, evidence state, citation footer and tags. Hiding information retains its content, citations and evidence state. A private-research marker remains explicit.
- Minimal hides optional information; Standard shows type/body/tags; Detailed also shows review state/citations. Media previews remain available under each preset.
- Card defaults belong to each board. Placement overrides change only the chosen property and reset to board defaults; reused evidence can have independent typography and visibility. Duplicate/save/reopen and Undo/Redo preserve choices.
- New relationships may have an empty optional label and no visible status. Existing labeled relationships and existing certainty are preserved. Unlabeled lines remain keyboard selectable with endpoint-based accessible names.
- Connections support Show label / Show status, label font, size, weight, italic, text color and optional background pill color or None. Board defaults, per-property overrides/reset and multi-selection use the established connection settings model. Underlying relationship certainty remains independent from its visibility.
- Story preview, separate audience view and offline export render the same allowed typography/visibility choices. Visibility is an appearance choice; privacy and audience-media approval remain separate controls.

## Acceptance testing

1. Create an empty note with a title. Confirm no “Add details” text appears on the board, and content remains editable in Details.
2. Under Appearance, try title and body typography independently, including custom text colors and theme resets. Compare the sample and card in light/dark themes.
3. Try Minimal/Standard/Detailed, then individual information switches. Confirm saved content/citations/status return when shown. Private cards retain a Private marker.
4. Change Board card defaults; customize one card property and change the board default again. Confirm the override remains. Reset the card, duplicate it, reuse evidence elsewhere, Undo/Redo, save and reopen.
5. Draw a new line with no label. Add a label/status, hide them independently, set label colors/background None, and use board defaults and batch changes. Confirm no empty pill remains and the line is selectable by keyboard.
6. Save a story, present, and export offline. Confirm typography and information visibility are consistent, with private evidence and unapproved media still excluded.

The POC is an illustrative generated image; fictional evidence and decorative navigation do not expand scope.

## Implementation and verification

Launch with `npm start` on `codex/roadmap-local-implementation`. Select a card → Appearance → Typography & information. Title and Body have independent controls. Use Board card defaults for inherited settings, or Reset to board default for a selected placement. Select a connection → Connection text to configure labels; board-wide label settings are also in Pins & lines.

Focused command: `npm run test:card-appearance`. Three model checks cover validation, default inheritance, duplicate/reuse independence, appearance allowlisting, private audience exclusion, empty labels and retained legacy certainty. Six Electron workflow groups exercise presets, hidden content retention, private markers, font/color/alignment, board overrides/reset/Undo, label colors/background/visibility, separate audience delivery, offline export and save/restart. Screenshots are generated in `test-results/card-typography.png`.

The local source tree is the testing target. No commit, push or portable rebuild is part of this milestone's implementation.

The complete development gate passed: `test-results/milestone25-full-check.log` ends with `FULL_CHECK_EXIT=0`. The separate audience window and sandboxed offline artifact were exercised as part of the new workflow suite.
