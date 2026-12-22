## Context

Existing documents store one array of ranked titles. Clients share version-checked mutations across sample and connected modes.

## Decisions

Keep the item in place when marking it watched so undo restores its position. Distinguish an unknown viewing date from an unwatched title. Use exact movie IDs or a unique title and year match for CSV import. Resolve public metadata separately from private saves. Use the package version for the footer.

## Risks

Skip ambiguous matches, unsupported series and duplicates. Preserve the current queue on preview cancellation or stale version. Never guess a score or mislabel an unavailable rating. Leave room for missing regions and provider failures.

## Data sources

The TMDB details request includes movie release dates or TV content ratings. Use the selected region only. For films, prefer a theatrical certificate. Show a TMDB average only when votes exist. The app has no shared key for third-party scores. On opt-in the browser contacts MDBList directly with the user's key, retains it in memory only and labels scores separately. Film links use TMDB IDs. Rotten Tomatoes links open a title search when an exact page is unknown.
