# Image-to-entity cards

Implemented locally on `codex/roadmap-local-implementation`. The base image-to-entity feature was accepted by the user. The existing-image portrait chooser was also accepted by the user on November 17, 2026. Packaged verification remains pending.

Drop or paste an image normally. Right-click its card and choose **Create entity from image → Person / Organization / Place**, enter a name and save. The selected canonical evidence record becomes an entity. Its photograph becomes the portrait and the card uses **Photo first** layout. Original source records, citations, evidence/placement identities, board positions/sizes, existing connectors, detail pins and saved compositions remain intact. Existing board lines are not automatically promoted to claims.

The same actions are available in the image inspector. **Use as portrait for…** attaches the image to an existing entity without duplicating that entity or removing the image card. The entity keeps its original source field, gains the portrait source and image citations, and updates across its board appearances. An image marked private also marks its target entity private.

The entity inspector offers **Photo first** and **Compact profile** layouts. Photo first keeps the large image on the canvas and supports the existing Fit, Fill, Actual size and crop controls; fit/crop stay placement-local. Compact profile retains a small portrait. Entity photos also appear in Evidence results, the canonical inspector, direct Relationships, claim endpoints and Network nodes. Aliases, role, notes, review status, tags and citations stay editable. Double-click a photo on the board to open its image viewer.

Dragging a connection between two entity cards opens **Connect entities**. Choose **Shared relationship claim** to store the relationship canonically, or **Board connection only** to keep a local line. A shared claim requires a relationship type and supports certainty; its inspector exposes direction, periods and citations. Board-only labels can be empty. Cancel creates no connection. Existing non-entity connector gestures keep their existing behavior. Relationships follows the newly selected entity or claim while allowing users to choose another central entity.

Portrait replacement keeps the entity and claim identities. Replacing/removing a portrait detaches old photo detail pins, resets placement crops and records their former coordinates for review, including saved story detail pins. Original source files remain available. Conversion clears previous image audience approval; entity portraits remain research previews and are excluded from audience delivery under the existing portrait privacy rules.

## Choose a portrait from the person card

**Choose / replace portrait…** opens a searchable thumbnail chooser of existing image sources, including photo evidence and unused images in the investigation. Search matches evidence titles, source titles and filenames. Visible thumbnails load as you scroll. Select an image to reuse its source without importing another copy. Citations from image evidence using that source are retained on the person, along with a portrait-source reference. Source records and evidence cards stay intact, the entity's photo/compact layout is preserved, and all board appearances use the selected portrait. Existing replacement review for detail pins and crops still applies. **Import new image…** opens the existing local-file picker. Cancel or Escape changes nothing. The chooser is available in both the board dossier and canonical Evidence inspector.

## Manual test

1. Paste/drop two photographs. Right-click one → Create entity from image → Person. Name it. Convert the second to an Organization or Place. Both should retain their large previews.
2. Convert an image that already has connectors, a detail pin and another board appearance. Verify those IDs/links, geometry and citations remain; Undo/Redo should restore Image/Entity without duplication.
3. Switch Photo first → Compact profile → Photo first. Resize the card and try Fit/Fill and crop controls. Inspect its reused appearance on another board.
4. Drag a pin between the two entities. Cancel first, then repeat and save a disputed shared claim. Open Relationships and inspect its type/endpoints/citations. Repeat using Board connection only with a blank label.
5. Open Evidence, select the entity, edit its name/role/aliases and confirm its portrait appears in the list and inspector. Open Relationships and Network to check photo previews.
6. Add another image and choose Use as portrait for an existing entity. Verify both the original image and the existing entity remain, without an extra entity record. Replace/remove the portrait and review any detached old image-detail pins.
7. From a person card, choose an existing portrait by evidence title or filename. Try an unused image source, then a photo already used as evidence. Verify citations, shared board appearances and source/evidence counts. Test no search results, Cancel/Escape and Import new image (including native-picker cancellation).
8. Save and reopen. Check photos, relationships, names, citations and individual placement fit/crop settings persist.

Checks: `npm run test:entity-images` (model and Electron journeys), plus `npm run check`. The packaged test runner includes the new journey for the next portable build.
