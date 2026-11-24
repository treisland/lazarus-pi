# Milestone 29: Direct board editing, stacking and focus navigation

[GitHub tracking milestone](https://github.com/treisland/lazarus-pi/milestone/19). Local roadmap number 29; GitHub assigned tracking number 19.

Status: implemented locally; full development gate passed November 17, 2026. User accepted this milestone and the context-menu flyout fix November 17, 2026. Packaged verification pending. Branch: `codex/roadmap-local-implementation`.

## Direct actions and editing

Right-click a card or connection, use a card’s visible-on-hover/focus **⋯** button, or choose **⋯ Selection** above the board. Keyboard users can focus an item and press **Shift+F10** or the context-menu key. Submenus open as separate side flyouts, flipping left near the window edge without growing the root menu. Hover or click opens a submenu; Right enters it, Left or Escape returns to its parent, and Escape at the root closes the menu. Menus support arrow keys and Home/End. Multi-selection is retained when opening a menu on an already-selected member; single-item-only actions are visibly unavailable. Shift+Enter extends keyboard card selection.

Card actions include Edit title, Edit content, Open media/source, Replace media, Appearance, Evidence state, Arrange, Fit selection, Duplicate and Remove from board. Linked sources also offer Locate original. Appearance offers quick fill colors and information presets; deeper typography remains in Appearance. When cards overlap beneath the menu’s invocation point, Select overlapping card lists them from front to back.

Double-click a title or body text to edit that exact field in a small anchored editor. Double-click a connection line/label to edit its label. **F2** edits a focused card title or connection label. Enter saves a title/label; Ctrl+Enter saves multiline content. Save and Cancel buttons are explicit; Escape or clicking away discards the pending edit. One saved edit is one content Undo. An empty connection label is valid. Ordinary inspector title editing remains available.

Double-click a local image to open its larger viewer; replacement is always explicit. Video/audio playback controls and embedded YouTube gestures retain their native behavior. Use Open media/source from the menu to open a larger media view without conflicting with those controls. Pins remain attachment/reconnection targets, not label editors.

Connection menus separate Relationship type (plain, supports, contradicts, related, reports, raises question) from visual Line appearance (solid, curve, dashed, dotted, yarn, elbow). Type does not automatically write a label, status or color. **Add bend here** replaces the old double-click-to-add-bend gesture. Reverse direction swaps endpoints and their detail coordinates and reverses manual bend order. Reset appearance retains labels, types, notes and citations. Multi-connection changes apply to the selection.

## Safe media replacement

Replace media describes how many board appearances share the selected evidence before choosing a replacement local file or YouTube URL. Local video replacements use the existing streamed research-media path up to 2 GB; existing audience-delivery limits remain separate. All appearances of that evidence use the new media. Different evidence that references the old source keeps using that old source. The replacement gets a separate source record; original files and existing citations stay saved.

The card/evidence IDs, card title/content, position/size, stacking, styles and connection identities/attachments stay intact. Replacement resets crops on all affected placements, clears active time ranges, detaches image/document detail coordinates to the existing card-edge anchors, and revokes audience approvals. A review notice retains former research and saved-story coordinates/ranges/crops and links to affected relationships and the former source. Affected saved story detail coordinates are cleared and those views require review; their card layout and stack are retained. Reapprove media only after reviewing the replacement. A single Undo restores the complete prior graph/media state; copied unused replacement assets are retained safely.

Locate original is separate from replacement for linked sources: it updates the location of that existing source through the existing relink flow. It is not offered as a way to silently overwrite copied originals.

## A shorter inspector

Details, Connections and Appearance remain the three top-level tabs. Source information, source references, tags, privacy/presentation, typography and media sizing use compact disclosure groups with remembered expansion on this device. Content and common identity fields stay directly available. Edit content and Replace media are quick actions. A replacement review notice is expanded until marked reviewed.

## Card stacking and layer rules

Arrange offers Bring forward, Send backward, Bring to front and Send to back. The order is saved per board placement; reused evidence can have a different order on another board. Moving a selection preserves its internal relative order. Each meaningful arrangement is one Undo; a no-op adds no history. Selecting a buried card never raises its content layer. Selection borders are drawn separately above cards.

From bottom to top: sections/canvas, connection lines, ordered card contents, then connected pinheads and hollow interaction indicators. Menus and anchored editors appear above the workspace. Pins remain above all cards. Case Desk thumbnails follow the same board order. Saved story layouts capture stacking independently of later research arrangement, and audience/offline players respect that saved order. Reveal order is separate.

## Board focus navigation

**Fit selection**, beside the zoom controls or in the card context menu, frames one or multiple selected cards with padding. Press **F** while the board has focus for the same action, or **Shift+F** to **Fit board**. **Return view** restores the framing saved before Fit selection or a minimap gesture. These camera controls leave the content Undo history unchanged.

Use **Zoom in** or **Zoom out** to change scale around the center of the viewport. Double-click empty board space to zoom in around the pointer. **Focus selection**, **Fit selection**, **Fit board**, **Return view**, and the zoom controls animate the camera. Direct panning or wheel zoom interrupts a transition at the current view. With **Reduce motion** enabled in Settings or the operating system, the camera moves immediately.

**Board overview** opens a collapsible corner minimap. It shows simplified items and the current viewport, with selected items accented. Click outside the viewport rectangle to center the board there; drag the viewport rectangle to pan. Return view restores the camera before a map gesture. Escape or pointer cancellation restores the starting camera. Focus the minimap and use arrow keys to pan (Shift pans farther). The legend moves above the open map, the zoom controls remain opposite, and narrow board layouts collapse the map. Fit board and Fit selection provide keyboard alternatives. The map uses no thumbnails or network requests and schedules redraws once per animation frame.

## Manual acceptance

Restart the local Electron application with `npm start` so the main-process replacement changes are loaded.

1. Open overlapping image and note cards. Right-click each, try its visible ⋯ button and Shift+F10. Open submenus with keyboard arrows; Escape should close and return focus. Shift-select two cards: the menu must retain both, apply common appearance/state changes together and disable single-item editing.
2. Double-click a title and edit it. Escape must discard it. Repeat, press Enter, then Undo/Redo. Double-click body text, save multiline content with Ctrl+Enter, and verify it survives restart. The inspector’s ordinary title/content editing should still work. Double-click an image: it opens the viewer without replacing content. Play local video/audio and verify their controls still work normally.
3. Double-click a visible connection to edit its label. Save a blank label: no placeholder is required and no bend should be created. Right-click to change relationship type independently of color/style. Add bend here must add at the invoked location. Reverse a manually routed link and verify its geometry/endpoint details stay attached correctly. Undo restores each edit.
4. Arrange one card through all four commands, then a multi-selection. Check internal order, no jump on ordinary selection, proper Undo and persistence after reload. Reach a buried card through Select overlapping card or the evidence list. Pins and hollow indicators must remain above every card. Save a story, rearrange the board, and verify story/offline stacking remains saved until Refresh layout from board.
5. Replace image/video/audio or a YouTube link while the card has connections. Confirm the shared-evidence scope is understandable. Cancel the dialog/file picker: no evidence changes. Complete replacement: card/edge IDs, title, geometry and connections remain; other evidence using the original source is unchanged. Inspect the review notice, affected detail pins/ranges/crops, and retained original. Audience approval must be off. Undo/Redo once should restore/reapply the whole operation. Verify reused appearances and restart.
6. Compare the inspector length with its secondary groups collapsed. Expand groups, change selection, and verify expansion is remembered. No controls should be lost. Replacement review should remain visible until marked reviewed.
7. Fit one card, several distant cards and oversized media. Check that Return view restores the previous framing and that the camera changes leave the save state and Undo history unchanged. Try the zoom controls and double-click empty canvas near a card corner. The corner should stay by the pointer as scale changes. Pan or scroll during a transition to take over the camera. Repeat with Reduce motion and confirm each transition is immediate.
8. Open the minimap, click to jump, drag its viewport and cancel a drag. Verify filter and selection updates, legend spacing both collapsed and open, remembered visibility after restart, and responsiveness with a dense board. Narrow the window and open the media viewer or inspector to check that the map and controls remain usable.

## Verification

`npm run check` passed; `test-results/milestone29-full-check.log` ends with `FULL_CHECK_EXIT=0`. Three domain checks and ten new Electron journeys cover native and keyboard menus, visible overflow actions, real double-click editing, rapid disclosure persistence, stable multi-selection stacking, buried-card handles, saved story/offline order, Case Desk preview pixels, camera-only navigation, minimap pointer/keyboard/cancellation, legend spacing, narrow-window collapse/reopen, safe media replacement, invalid URLs, local video above 50 MB, approval reset, former research/saved-story detail coordinates, Undo/Redo and restart.

The dense-board gate passed with 400 cards / 200 connections: 496 ms load, 720 ms redraw/filter and 1250 ms minimap open plus drag. The minimap caches simplified board shapes while panning and updates the viewport rectangle once per animation frame.

The full gate also covers existing media, privacy, source, intake, typography, Case Desk and theme workflows. Runtime screenshot `test-results/board-actions.png` was visually inspected. Syntax and whitespace checks passed. No commit, push or portable rebuild was performed. User acceptance and packaged verification remain pending.

## Board spacing and connection optimization

Choose **Spacing** for Compact, Comfortable, or Spacious board layout gaps. Choose **Optimize connections** in the board toolbar, select a scope, and preview the result. The preview combines card spacing, automatic pin positions, paths, and label placement. It reports any clearance conflicts still detected after the optimization. Manual routes, branches, and image-detail pins are preserved. Apply the preview as one undoable change or cancel it.

Use **Select all** or **Ctrl+A** to select visible cards on the board. Inside a text editor, **Ctrl+A** selects text. The mouse wheel zooms toward the pointer. At low zoom, unrelated connection labels fade to make the board easier to scan.
