# People and relationship workspaces

Create a board with Workspace set to People & relationships, or open the People & relationships workspace on an existing board. This reuses canonical evidence, board placements, sources and connectors; it does not create a second people database.

## Profiles and relationships

Use the workspace's Person, Organization and Location buttons. Events and supporting evidence use the normal Add evidence menu. Person-type cards distinguish entity kinds through attributes, keeping the existing eight card types intact. Profiles show a local portrait (or fallback initial/icon), role, aliases, linked-evidence count, a private-note snippet, summary and evidence state. The inspector edits these details and opens linked evidence. Supporting evidence references canonical identities and is deduplicated with direct evidence relationships.

Choose / replace portrait imports an image into normal project storage. Portrait source references participate in validation and source-deletion protection. Portraits, aliases, roles, supporting links and private profile notes are research-only metadata and are excluded from audience projection. The ordinary card Content field remains its audience-visible summary unless the evidence is private.

New relationships created in this workspace have direction arrows and an explicit Unverified certainty. Change certainty to Confirmed after review, and attach citations and relationship research notes in the existing inspector. Confirmed labels are green with solid lines; Unverified labels are amber with dashed lines. Custom thread colors remain independent of certainty. Certainty is textual and patterned, so color is never the only signal. Existing relationships retain their arrow/color settings when opening a people workspace.

## Arrangements and navigation

Freeform and Hierarchy each retain independent geometry. Switching captures the current arrangement and restores the other; Recalculate hierarchy deliberately replaces only the hierarchy arrangement. Cards, sections, shared points, bends and free endpoint coordinates are captured. Canonical evidence, relationship identities, citations and connections remain intact.

The hierarchy groups strongly connected entities rather than deleting cyclic edges. Its condensed graph supports multiple parents and keeps cross connections. Users can exclude a relationship from hierarchy ranking with Use direction for hierarchy arrangement while keeping it on the board. The toolbar reports cycle groups and multiple-parent entities. Large levels wrap into bounded columns; exceptionally broad section outlines remain capped at the project's existing maximum boundary size.

Search includes names, summaries, aliases and roles. Entity-kind and relationship-certainty filters complement the shared tag/evidence filters. The legend explains certainty. Existing board pan/zoom, fit, list navigation and keyboard inspection remain available. All profile, relationship and arrangement changes support save/reopen and Undo/Redo; filter changes are navigation state and do not dirty research data.

## Data and verification

Additive schema3 fields:
- board.kind: evidence or people; board.peopleLayouts: mode plus freeform/hierarchy snapshots.
- evidence.attributes: entityKind, portraitSourceId, linkedEvidenceIds, profileNotes (private), alongside existing aliases/role.
- connection.certainty: confirmed or unverified; connection.hierarchy: optional boolean.

`npm run test:people` runs nine domain checks and five Electron journeys, including SCC/multiple-parent behavior, all-geometry restoration, privacy allowlisting, explicit default audience certainty, malformed snapshots, supporting-link cleanup, source-backed portraits, citations, filters, keyboard moves, Undo, both themes and save/reopen. Domain scale checks cover a 1,200-node chain and 5,000 independent maximum-size cards. The full local check suite also passes. Maintainer exploratory acceptance remains pending; these tests do not certify arbitrary large-board rendering performance or every display configuration.
