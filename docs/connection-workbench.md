# Milestone 28: Connection toolbar, clearer pins and staged board defaults

[GitHub milestone](https://github.com/treisland/true-holmes/milestone/18). Local roadmap number 28; GitHub assigned tracking number 18.

Status: implemented locally; full automatic development gate passed November 17, 2026. User accepted manual testing November 17, 2026. Packaged verification pending. Branch: `codex/roadmap-local-implementation`.

## Scope

- Connected dot, metal and pushpin heads render above cards and connection lines. A separate transparent hit area supports reconnection; a hollow ring marks selected endpoints without covering the pinhead. The exact drop target has a hollow highlight. Unused attachment points stay quiet until hover/selection by default. Pin sizes: Small, Medium and Large. Visibility: Connected only, Connected + hover, Always. Focus and an active connection gesture expose targets in all modes.
- A horizontal toolbar names its scope: Selected connection, N selected connections or Board defaults. Selected connections expose Color, Line, Width, Arrow, Pins, Label and More. With no connection selected, these menus offer the board defaults editor. Multi-selection shows Mixed when values differ; each property can reset to inherited board values.
- Named color swatches, recent colors, a native color well and validated six-digit hex inputs are shared by defaults, the inspector and toolbar. Pin color offers Neutral metal, Follow line and a custom color. A line/pins/label sample previews the appearance.
- Board defaults are grouped into Line, Pins, Labels, Routing and Legend. Summary rows show current values; expanded sections are remembered on this device. Line starts open on first use. The preview and action footer stay visible while settings scroll.
- Defaults edit a draft with live board preview. Apply defaults updates new/inheriting properties and keeps individual overrides. Cancel or Escape discards the draft without changing project history or future-board defaults. Apply to all requires explicit replacement confirmation and records one undoable change. Relationship labels, notes, citations and status values are kept.
- Use for new boards is a separate checkbox saved only on Apply. Current-board defaults remain project data; color history, expanded sections and future-board preferences remain local device settings. Pin sizing and physical rendering carry into story and standalone audience views.

When attached connections have different unused-target visibility settings, the selected connection controls those cards, otherwise their first explicit visibility override is used. Connected pins remain visible in every visibility mode. The large transparent target is intentionally separate from the visible head.

## Manual acceptance

1. Open a board with two connected cards. Select the relationship. Confirm the toolbar says Selected connection and the endpoint heads sit above the card edges with hollow selection rings. Drag each head onto every side of another card; the highlighted target should exactly match the resulting attachment. Cancel a drag with Escape, or drop in empty space: the old attachment stays intact.
2. In the toolbar, change line color using a named swatch, then a custom hex such as `#D4B46A`. Reopen Color and find it in Recent. Try an invalid hex: it must show a validation message and leave the graph unchanged. Try Line, Width, Arrow, Pins and Label; Reset on a property should restore that board default. Shift-select a second relationship; differing properties show Mixed, and a choice changes both.
3. Choose Metal pins, then Pushpins, and compare Small/Medium/Large. The head should stay opaque and selectable at different zoom levels. Under Pin visibility, compare Connected only, Connected + hover and Always. Unused points should follow that choice while attached heads remain visible.
4. Open Board defaults. Expand Pins, Labels, Routing and Legend, then close and reopen: section choices should be remembered. Change line/pins/labels and observe the sample and board preview. Cancel, then repeat and press Escape. Neither should persist project/default changes. Check Use for new boards, cancel, and confirm the preference did not save.
5. Give one relationship a custom line color. Change the board line color and Apply defaults: the custom color should stay; inheriting connections should update. Undo once restores the entire Apply. Apply to all opens a replacement confirmation; Keep overrides dismisses it. Confirm replacement, then Undo once: all original overrides and manual routing geometry return.
6. Add a legend entry to the draft, cancel, and verify it disappears. Add it again and Apply: it persists. Check Use for new boards and Apply; create another board to verify its initial defaults. Reload to verify persisted project appearance.
7. Save the board as a story view and export a standalone audience page using approved content. Compare physical pins, size, line style and labels. Confirm unused editor targets are absent from audience output. Test Forest and Gilded Noir and a narrower window: menus and Apply/Cancel should remain usable.

## Concept references

![Horizontal toolbar and stronger pins](../design/concepts/true-holmes/connection-toolbar-poc.png)

![Collapsible defaults and preview](../design/concepts/true-holmes/connection-defaults-poc.png)

These are illustrative POCs, not exact screenshots of the implementation. Generated using the built-in image-generation tool. Prompt briefs: (1) True Holmes forest investigation board with a horizontal selected-connection toolbar, named/recent/custom color popover, opaque metal pinheads above cards and hollow endpoint selection halos; (2) True Holmes Gilded Noir board with a collapsible defaults panel, a complete connection preview, Line/Pins/Labels/Routing/Legend groups, pin size/visibility controls and separate Apply defaults / Apply to all / Cancel actions. Images were copied into the project from the generated-image library without replacing previous concepts.

## Verification

`npm run check` passed; `test-results/milestone28-full-check.log` ends with `FULL_CHECK_EXIT=0`. It includes five connection-domain checks and fourteen connection-editing/workbench Electron journeys. The new coverage verifies transaction rollback without project writes, saved future-board preferences, initial preview geometry, remembered groups, invalid hex rejection, named/recent/custom colors, toolbar scope and per-property reset, mixed selection, override preservation/replacement with Undo, screen-space endpoint targeting, head layering/size/visibility, narrow-window footer, theme rendering, persistence and story/offline pin layers. The 400-card / 200-connection check passed (466 ms load, 341 ms redraw/filter in this run).

Runtime screenshots: `test-results/connection-workbench-toolbar.png`, `test-results/connection-workbench-defaults.png` and `test-results/connection-workbench-noir.png`. Forest and Gilded Noir renders were visually inspected. Syntax checks and `git diff --check` passed. The complete gate also exercises the existing media, privacy, intake, source, dossier, typography, Case Desk and workspace-theme workflows.

Integration fixes: informational status toasts pass pointer events through to canvas targets; actionable research toasts retain their button behavior. The media-reopen test now waits for the previous card DOM to detach, so old loaded media cannot satisfy its reload readiness condition. No portable rebuild, commit or push was performed. User accepted manual testing November 17, 2026; packaged verification remains pending.
