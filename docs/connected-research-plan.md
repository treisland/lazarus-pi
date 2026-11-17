# Optional connected features — milestone 11

This milestone is a planning deliverable. Local research must remain functional without an account, network, provider or subscription. Research watches in milestone 14 are a separate, user-configured public-network feature; they do not authorize sync or AI processing.

## Browser capture

Start with explicit import of an extension-created capture package: source URL, title, retrieval time, selected quotation, and optional local screenshot. Store immutable provenance alongside editable interpretation. Never execute captured page HTML/scripts. A later extension should request individual-site access and use authenticated, short-lived local handshakes rather than exposing a broad filesystem API.

## AI assistance

Opt-in, per-action processing with a visible preview of the excerpts and metadata being sent. Keep credentials in OS-backed secret storage outside projects and bundles. Treat model output as a suggestion in the evidence inbox; require human review before creating or changing claims. Retain source excerpts, provider/model identity and retrieval time when available. Model instructions embedded in sources are untrusted data. Private evidence is excluded unless explicitly selected for that operation. A local-provider adapter is desirable but still needs explicit installation and resource choices.

## Synchronization

Use immutable source blobs addressed by content hash and versioned project operations. Define device authentication, encryption/key recovery, deletion/retention, conflict recovery, interrupted upload recovery and storage limits before implementing. A filesystem watcher or last-write-wins JSON upload is insufficient: it can destroy concurrent edits and lose provenance. Existing local bundles remain the manual transfer mechanism.

## Collaboration

Define owner/editor/reviewer/viewer roles and audience permissions separately. Begin with asynchronous reviewed changes before live editing. Concurrent operations must preserve canonical evidence identity and board placements. Revocation must address cached originals and cannot promise to recall files already downloaded. Comments, research claims, and review decisions need actor/time attribution without implying factual truth.

## Decisions needed before implementation

Supported hosting/account model, provider costs, encryption/key ownership, retention, supported jurisdictions, offline merge behavior, disclosure and deletion UX. Prototype only after these are selected. No account creation, cloud deployment, automatic upload or AI inference is part of the local implementation effort.

## Acceptance for this planning milestone

Document the local boundary, proposed integration contracts, privacy model, risks and prerequisites above; keep future implementation issues distinct from the testable desktop release. Do not mark sync, collaboration, capture or AI functionality as implemented.
