# Design

## Context

The repository contains only OpenSpec. A phone and computer must share private data. Public catalog data can change independently of the saved queue.

## Goals / Non-Goals

Keep list interactions independent of catalog latency. Use one ordering model and derive filtered views from it. Defer live collaboration, offline edits and verification of individual streaming entitlements.

## Decisions

### Application and account boundary

Use a TypeScript React web app with a same-origin server and managed email sign-in via Supabase Auth. Store private records in Postgres with owner-only row policies. A browser-only store would isolate each device. Use a short-lived email code so sign-in can finish on the device that requested it. Validate identity on every private request, scope database access to that session, prevent shared caching and clear private state on sign-out.

### A single ordered list

Store one versioned document per account with country, regional provider IDs and three ordered arrays of entries. Each entry has a media type, TMDB ID, title, year, poster path and optional note. Use the type and ID together for identity. A single document makes reordering atomic at personal-list scale. Separate rows would reduce writes on very large lists.

Use pure functions for add, move, edit, remove and filter. Apply validated commands on the server with a conditional write against the expected version. On conflict reload and offer retry, preserving draft text for review. Refetch on focus and page restore. Confirm saves only after persistence. Disable manual movement while filtering and offer a return to the full queue to avoid ambiguous positions.

### Catalog and offers

Use server-side [TMDB search](https://developer.themoviedb.org/reference/search-multi) and discard people. Keep the API token on the server. Fetch [movie offers](https://developer.themoviedb.org/reference/movie-watch-providers) and [series offers](https://developer.themoviedb.org/reference/tv-series-watch-providers) through a common adapter. Use country-specific provider lists and match exact IDs to avoid confusing a service with a separately billed channel. Send only public lookup inputs upstream.

Cache successful results by type, ID and country for up to 24 hours, including empty results. Coalesce requests, limit concurrency and prioritize visible titles. Watch tonight checks the entire queue, reports pending and failed counts and applies the same ranking to each partial result. Discard late responses for a previous country. Use the returned regional guide URL where present. A direct playback integration would require separate provider support.

## Risks / Trade-offs

- Availability can change within a day. Show last checked time, offer a refresh and describe matches as reported availability. Keep rentals and purchases visible in details.
- API access depends on attribution and usage terms. Follow [TMDB credits guidance](https://developer.themoviedb.org/docs/faq), credit JustWatch beside offers and review licensing before commercial use.
- A whole-document write can conflict with an unrelated edit. Preserve confirmed state and test simultaneous changes in two sessions.

## Migration Plan

Start with an empty database migration and test isolation with two accounts before enabling sign-in. Configure email delivery and catalog access in a test environment. Smoke-test both device layouts. If rollout fails, disable writes and retain account records for recovery.
