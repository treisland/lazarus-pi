# Milestone 23: connection editing, defaults and Pins & Yarn

Status: implemented locally, automated regression checked, and user accepted November 17, 2026. Packaged verification for these changes remains separate.

See the [manual test guide](manual-test-20-23.md) and [verification record](local-test-report.md#milestones-20-23-local-implementation).

Make board connections accurate to attach, easy to reconnect, and configurable through board defaults with individual overrides. Offer an optional noir Pins & Yarn appearance while keeping the same attachment and routing behavior.

![Pins & Yarn board concept](../design/concepts/true-holmes/pins-and-yarn-board-poc.png)

![Connection editing concept](../design/concepts/true-holmes/connection-editing-poc.png)

## Attachment and editing

- New connections require two valid attached endpoints: cards or junctions. Reject self-connections, including two different pins on the same card. Dropping in empty space cancels a new connection.
- Selecting a line exposes draggable endpoint handles. Either end can move to another card, pin or junction without deleting the relationship, label, notes or citations. Invalid drops and cancellation restore the original attachment. Each completed edit is one Undo action.
- During dragging, reveal eligible attachment points and highlight the exact proposed destination with a mint halo. Prefer an exact pin hit, then the nearest valid point within a consistent screen-space tolerance. Never silently default to a left attachment.
- Use the same resolved target for the live highlight and committed drop, revalidating on release. Support zoomed/panned boards and enlarged invisible hit areas without making adjacent points ambiguous.
- Retain keyboard/inspector alternatives for From/To cards or junctions and their named attachment points.
- Existing loose, self-connected or subsequently broken connections receive explicit Reconnect/Remove actions. Preserve their relationship content until the user resolves them; do not silently delete legacy work. Clarify endpoint consequences when deleting attached cards or junctions.

## Routing and appearance

- Auto and Manual routing are independent from line style. Auto retains bounded obstacle routing. Manual exposes draggable bend handles, Add bend, Remove bend and Reset to automatic. Manual bends remain where placed while endpoints follow their cards.
- Visual line-style pills: Solid, Dashed, Dotted, Yarn and Elbow. Keep arrow direction and thickness separate. Yarn is an appearance choice; Elbow does not implicitly force automatic routing.
- Color swatches with named tooltips, a selection ring and custom-color support. Provide visual thickness choices and accessible labels for every pill/swatch.
- Board defaults apply to inheriting connections and new connections. An individual edit overrides only the edited property: for example, custom red can coexist with inherited style and thickness.
- Show Inherited/Custom per property and a Reset action to resume inheritance. Changing defaults preserves custom values. A separate explicit Apply to all, including overrides action replaces custom values and supports Undo.
- Multiple selected connections show Mixed values where appropriate and support batch style/color changes with Undo.
- Defaults are per board, with an optional Use for new boards preference. An optional board legend lets users assign meanings to colors/styles without automatic semantic assumptions.

## Pins & Yarn

- Attachment appearance: Minimal dots, Metal pins or Colored pushpins. Support board defaults and individual overrides, with pin color following the line, neutral metal or custom.
- Offer restrained brushed-metal heads, subtle shadows and textured yarn. Preserve a distinct mint target/selection halo and larger invisible hit areas regardless of pin appearance.
- Support card-edge pins and detail pins on specific image/map/document locations. Detail pins stay anchored to the selected content location as cards resize; extend existing image-detail pins appropriately for supported document previews.
- Keep pin appearance, endpoint identity, line appearance and routing independent. A metal pin can anchor either an automatically routed clean line or manually arranged yarn.

## Acceptance criteria

The checklist below is for maintainer acceptance. Automated coverage is recorded in the verification record; unchecked items do not mean the feature is absent.

- [ ] New drawing and reconnection gestures cannot commit dangling endpoints or self-connections. Invalid drops, Esc and pointer cancellation leave no partial relationship changes.
- [ ] Top/right/bottom/left targets commit exactly as highlighted across supported zoom levels, panning, overlapping cards and supported input devices; junction and detail-pin targeting remains accurate.
- [ ] Either endpoint can be reassigned while preserving identity, label, citations and notes; Undo/Redo and save/reopen retain the result.
- [ ] Legacy invalid connections remain inspectable and repairable, with no silent loss of relationship data.
- [ ] Auto/Manual routing, editable bends and Reset to automatic work independently of appearance; moving cards preserves the specified manual bend behavior and attached endpoints.
- [ ] Every named line style, color, thickness, arrow and pin option renders consistently on the board and relevant saved/story views. Saved layouts retain their established independent geometry.
- [ ] Per-property inheritance, individual overrides/reset, mixed multi-selection, board-default changes and explicit override replacement persist and support Undo without overwriting unrelated custom values.
- [ ] Minimal, metal and colored-pin appearances retain identical hit targets and connection semantics; supported detail pins follow their actual content bounds on resize.
- [ ] Use for new boards and optional legends behave as labeled, without changing existing boards unexpectedly or relying solely on color to convey meaning.
- [ ] Keyboard controls, focus, contrast, both themes, reduced motion and larger-board performance receive meaningful automated verification and manual acceptance.

## POC provenance

Both images were generated with the built-in imagegen tool. First prompt: a forest-green True Holmes Pins & Yarn board with ivory warehouse/map/witness/document cards, brushed-metal attachment and detail pins, colored yarn, a board-defaults inspector containing pin/style/color/routing choices, and an optional relationship legend. Second prompt: a connection-editing close-up with draggable endpoints and manual bends, an exact top-pin drop halo, style and color pills, From/To controls, per-property Inherited/Custom badges, Reset actions and board defaults. Sample evidence and relationships are fictional. Decorative branding/navigation details in the generated images do not expand this milestone's scope.
