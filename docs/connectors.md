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

Verification: npm run test:connectors runs eight domain cases and six Electron journeys covering persistence, branching, coordinate editing, deletion/Undo, image pins, free-end gestures, reattachment, shared-point movement and save/reopen. Original npm run check workflows also pass. Physical hardware and maintainer exploratory acceptance remain pending.
