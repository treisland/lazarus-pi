# Milestones 30 and 31: Timeline, Evidence and Relationships

Branch: `codex/roadmap-local-implementation`. Implemented and locally verified November 17, 2026 (`npm run check`, `FULL_CHECK_EXIT=0`). User acceptance and packaged verification pending.

## Timeline

Choose **Timeline → Add event**. Enter a title and optionally a reported start date, range end, date certainty, location and source citation. Unknown dates are allowed and sort after dated entries. The event is saved as canonical Event evidence with an appearance on the active board. Timeline stays open, the new event is selected in the inspector, and **Show on board** navigates to its card. Board and Timeline edit the same record.

The source preview includes **Create event from citation**. It carries the source, an incoming citation locator, the current PDF page or media timestamp/range into the event form. Enter the reported event date yourself; the source publication date is not substituted. For documents, moving to a different PDF page updates the page locator.

## Evidence

**Evidence** is a project-wide searchable list by default. Existing tag, type, review state, date, privacy and board/project filters remain available. **Add evidence** can save a record without creating a card or optionally add an appearance to the current board. The canonical inspector edits title, content, type, review status, tags and source citations; person records also have person/organization/place classification and Event records have their shared date fields.

**Used in** lists board appearances and related claims, including supporting or contradicting evidence roles. **Remove from this board** removes only that appearance and attached display lines, retaining the canonical record, citations and shared claims. **Delete evidence everywhere** is a separate confirmed operation that removes all appearances and claims whose endpoints use the record, and removes support/contradiction references to it. Both support Undo. Entity records used as claim endpoints must remain entity records until their claims are removed.

## Relationships

Choose a central entity. **Direct connections** groups its claims into People, Organizations and Places. Search and certainty filters keep competing claims separate. **Add relationship** creates a project-wide claim between two existing entities, without requiring a board placement.

The inspector edits endpoints, relationship type, direction, period, certainty (including Disputed), notes, supporting/contradicting evidence and source citations. **Save changes** commits the form. Attachments save valid pending edits first. **Show / add on board** places the claim and reuses or creates its entity appearances. The same claim can appear on several boards; semantic edits update each display. Each display retains its own line appearance, anchors and route. Changing endpoints is explicitly a shared operation in Relationships. Double-clicking a shared connection opens its claim editor. Board context-menu type/direction edits update the canonical claim.

Existing connectors stay freeform. Open **Freeform board connectors — edit or promote**, or use a connector inspector's **Promote to shared relationship claim** action. Promotion is explicit, requires entity endpoints, retains display identity and geometry, and carries its label, notes and citations into a new claim. Removing a display line leaves the claim saved; deleting a shared claim removes its board displays, retaining entity records and sources.

**Network** explores one to three degrees of separation. Select an entity node to recenter, or select a claim row to inspect it. **Reporting hierarchy** uses only directed “Reports to” claims, preserves disputed claims and identifies reporting cycles for review. It does not infer hierarchy from ordinary freeform lines or other relationship types.

## Manual verification

1. In Timeline, add a single-date event, an approximate range and an undated event. Verify order, selected inspector and remaining in Timeline. Edit a title/date; use Show on board and confirm the same values. Add another event without leaving Timeline.
2. Preview a source through a citation. Choose Create event from citation and verify the locator and PDF page/media range carry over. Supply an event date different from the publication date and save.
3. In Evidence, create a record without a board card. Search for it, change review status, add a tag and source citation, and place it on two boards. Remove one appearance and verify the record, citations and other placement remain. Undo and repeat using Delete evidence everywhere to verify the distinction.
4. Create people plus an organization and a place. Add a disputed Reports to claim with a period, supporting and contradicting evidence, and a citation. Open its cited source. Add a competing claim and verify both stay visible. Test the central entity, search and certainty filters.
5. Place the claim on two boards. Edit its type, period, direction and endpoints through Relationships. Check both boards update; change one line's color and verify it stays local. Delete one display and confirm the claim remains saved.
6. Create an ordinary connector between two entities. Verify it stays freeform until explicitly promoted. Promote it and confirm notes/citations and route are retained. Verify a non-entity connector cannot be promoted.
7. Try Network at depths one, two and three. Select a node to recenter. Add explicit Reports to claims and review Reporting hierarchy, including a cycle and a disputed reporting line.
8. Save, close and reopen. Confirm records, events, claims, citations, board display identities and individual appearance overrides persist.

Development checks: `npm run test:research-workspaces` and `npm run check`. The packaged verification runner includes the new Electron journey for the next requested portable build; no portable rebuild is part of this local implementation.
