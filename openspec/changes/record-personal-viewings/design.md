## Context

Current snapshots contain a single optional watchedOn field. Older writers strip unrecognized JSON fields.

## Decisions

Keep watchedOn as a projection of the most recently logged viewing for existing filters and one-row CSV transfers. Interpret legacy watched titles as one viewing, including unknown dates. Use stable IDs and keep log order independent of date edits. Preserve title-level notes, sources, priorities and ordering. A version conflict requires a fresh user decision. Keep scores and reflections out of CSV.

## Risks

Until release, avoid concurrent saves through the older production server. Removal of the last viewing returns the title to the queue. Confirm removal of annotated records.
