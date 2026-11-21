# Milestone 21: Evidence Dossier inspector

Status: implemented locally, automated regression checked, and user accepted November 17, 2026. Packaged verification for these changes remains separate.

See the [manual test guide](manual-test-20-23.md) and [verification record](local-test-report.md#milestones-20-23-local-implementation).

Redesign the right-hand evidence inspector around the selected evidence, its source and citations. Retain the established forest-green and mint palette and existing editing workflows.

![Evidence Dossier proof of concept](../design/concepts/true-holmes/evidence-dossier-poc.png)

## Scope

- Pinned header with editable evidence title, type, review-status chip, overflow menu and close control.
- Media preview with cited page/timestamp context where available and one Open viewer action. Reuse existing media handling and the planned shared-playback contract; avoid independent simultaneous players.
- Details, Connections and Appearance tabs. Details contains content, tags, source, citations and an explicitly labeled privacy/presentation section. Connections lists related evidence and relationship labels with navigation. Appearance contains color, section and precise width/height controls.
- Source summary cards with thumbnail/file icon, publisher or filename, Open original and Change source actions. Keep metadata distinct from evidence review status.
- Compact citation rows showing page, timestamp or range; jump to the cited location and retain citation add/edit/remove controls.
- Comfortable expandable content editor, tag chips, compact labeled status controls and color swatches.
- Resizable inspector, starting around 360 px where space permits, with remembered width and active tab when changing cards. Keep the board usable at supported small window sizes.
- Secondary actions in the overflow menu: duplicate, reuse on another board, remove this placement and delete evidence everywhere. Destructive actions retain their existing safeguards and clearly state their scope.

## Acceptance criteria

The checklist below is for maintainer acceptance. Automated coverage is recorded in the verification record; unchecked items do not mean the feature is absent.

- [ ] Title, status and media/source context lead the panel; dimensions and appearance controls are grouped under Appearance.
- [ ] Existing content, tags, citation, source, connection, privacy and audience-approval operations remain available, persist and retain appropriate Undo behavior.
- [ ] Selecting another card updates the dossier without stale previews, text or citations; switching tabs does not lose edits or start duplicate media playback.
- [ ] Media viewing and citation navigation preserve existing local file permissions, missing-file handling and external-source fallbacks.
- [ ] Privacy and audience approval remain explicit and independent from review status; opening the inspector or viewer never approves evidence.
- [ ] Duplicate/reuse, remove-placement and delete-everywhere actions are clearly distinguished and retain their protections.
- [ ] Width and tab preferences persist as specified, with accessible resize controls and layouts usable at supported smaller window sizes.
- [ ] Keyboard navigation, focus, contrast, light/dark themes and reduced motion receive automated checks where meaningful and manual acceptance.
- [ ] Person/entity-specific fields, multiple selection and non-card inspectors remain usable throughout the redesign.

## POC provenance

Generated with the built-in imagegen tool. Prompt: a high-fidelity True Holmes desktop screenshot in dark forest-green and mint, with a selected warehouse video card on a dotted evidence board and a prominent Evidence Dossier inspector. The inspector has title/status, media preview, Open viewer, Details/Connections/Appearance tabs, editable content, tag chips, a compact source card, timestamp citations and a collapsible privacy/presentation section. The fictional media, timestamps and metadata are illustrative.

## Editing titles

Use **Edit** beside the Title field, or double-click the title on the board. The field selects its current text for replacement. Press Enter to finish; switching tabs or selecting another card also commits the edit. Card title changes update canonical evidence, retain placement styling and support Undo/Redo.

The board recognizes a title double-click before taking drag capture, which otherwise retargets native double-click events to the canvas.

## Tags and classification

Use **Case tags** in Details to classify the shared evidence record and **Tags on this card** for a single placement. **Review status** marks whether you have checked a record. **Evidence state** continues to describe the evidence itself. [Classifying evidence and sources](classifying-evidence.md)
