# Advanced connectors and shared points

- Drag any card edge pin to another card, a shared point, or open board space. Dropping in open space creates a free endpoint.
- Select a relationship to change either target, edge pin, color/style, thickness, routing, label, notes or citations. Choose Free endpoint to detach without deleting the relationship.
- Drag a selected endpoint handle to reattach it, or use Set position for keyboard-accessible coordinates.
- Make shared connection point splits the relationship at its bend/midpoint and preserves the original endpoints. Select the new point to name, move, connect another branch, or delete it. Deletion retains the lines with free endpoints. Point controls remain visible above cards.
- On an image endpoint, Set position / image detail pin opens a clickable source-image preview with percentage inputs. Detail coordinates follow the contained image bounds. Selecting an edge pin clears the detail pin.
- Auto routing avoids intervening cards using a bounded orthogonal search. Direct preserves the selected line shape, and a manual bend takes precedence. Deeply overlapping/enclosed geometry can require a manual bend or moving cards; the router does not move evidence automatically.
- Fully internal junction networks move with a section and disappear when it collapses. External branches remain linked to the section summary.
- Duplicating all attached cards duplicates their internal junction network with new identities. Partial selections do not duplicate external relationships. A selected card's free-ended lines duplicate with offset coordinates.
- Audience output includes only networks whose attached evidence is entirely included and public. Shared-point organization names, original files and research notes are excluded; reveals wait for the network's evidence.

Additive model contract: optional project.junctions stores {id,boardId,title,x,y}; existing from/to card IDs remain supported, also accepting a junction ID or null with fromPoint/toPoint. fromDetail/toDetail are normalized image positions; routing is auto/direct. Junction IDs participate in project-wide uniqueness validation. The release integration owns the unified schema-version migration.

Verification: npm run test:connectors runs nine domain cases and six Electron journeys covering persistence, branching, coordinate editing, deletion/Undo, image pins, free-end gestures, reattachment, shared-point movement and save/reopen. Original npm run check workflows also pass. Physical hardware and maintainer exploratory acceptance remain pending.

## Routing performance boundaries

One routing context builds board geometry once per render. Unchanged geometry reuses successful paths; moving/resizing any obstacle, collapsing sections, moving a free/shared endpoint, changing image-detail coordinates, changing boards or selecting a different style invalidates the relevant route. The cache holds at most 5,000 paths per project and disappears when the project is released.

Automatic search uses a binary min-heap, at most 24 candidate obstacle boundaries, at most 512 expanded nodes and 50,000 collision checks per route, a 4 ms route search deadline, and a shared 20 ms board-render search deadline. These are search budgets rather than whole-render guarantees. A budget limit or enclosed route produces an honest straight-line fallback; it may cross cards. Such incomplete routes are not cached, so later idle renders can improve them. Use a manual bend or Direct routing when needed. No stale path is retained after geometry changes.

`node tests/connectors-benchmark.mjs` exercises 400 cards / 200 connections for five successive renders. On the local development machine the initial run measured 21–23 ms per routing frame, with successful cached routes increasing across frames. The benchmark asserts valid paths, bounded node expansion and under 250 ms per routing-only frame; it does not claim whole-app or hardware performance certification.

Keyboard equivalents: the connection inspector's From/To selectors attach/detach targets; Free endpoint plus Set position exposes board coordinates. Image detail positions have numeric percentage fields. Make shared connection point and Connect from this point are standard focusable buttons; selecting a point exposes its name and Board X/Y fields. Pointer dragging is not required for any endpoint/junction operation.
