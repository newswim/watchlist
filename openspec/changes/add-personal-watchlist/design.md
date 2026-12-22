# Design

## Context

Watchlist synchronizes a private queue across phones and computers in connected mode. The sample preview stores changes in the current browser. Public catalog data can change independently of the saved queue.

## Goals / Non-Goals

Keep list interactions independent of catalog latency. Use one ordering model and derive filtered views from it. Defer live collaboration, offline edits and verification of individual streaming entitlements.

## Decisions

### Application and account boundary

Use Next.js App Router with React, TypeScript, same-origin route handlers and managed email sign-in via Supabase Auth. Store private records in Postgres with owner-only row policies. A browser-only store would isolate each device. Support a single-use link in the browser that opens it or a short-lived code in the browser where the user enters it. The email template determines which options arrive. Validate identity on every private request, scope database access to that session, prevent shared caching and clear private state on sign-out.

### A single ordered list

Store one versioned document per account with a country, regional provider IDs and one ordered `items` array. Each entry stores its priority tier, media type, TMDB ID, title, year, optional poster path, overview and note. Display High, Medium and Low in that order, preserving array order within each tier. Use the type and ID together for identity. A single document makes reordering atomic at personal-list scale. Separate rows would reduce writes on very large lists.

Use pure functions for add, move, edit, remove and filter. Apply validated commands on the server with a conditional write against the expected version. On conflict reload and offer retry, preserving draft text for review. Refetch on focus and page restore. Confirm saves only after persistence. Disable manual movement while filtering and offer a return to the full queue to avoid ambiguous positions.

### Catalog and offers

Use server-side [TMDB search](https://developer.themoviedb.org/reference/search-multi) and discard people. Keep the API token on the server. Fetch [movie offers](https://developer.themoviedb.org/reference/movie-watch-providers) and [series offers](https://developer.themoviedb.org/reference/tv-series-watch-providers) through a common adapter. Use country-specific provider lists and match exact IDs to avoid confusing a service with a separately billed channel. Send only public lookup inputs upstream.

Cache successful offer lookups by type, ID and country for up to 24 hours, including empty results. Share pending requests for the same key and run at most four lookups at once per catalog instance. Watch tonight checks the whole queue unless a search within saved titles or a media type filter narrows it. Report pending and failed counts and preserve ranking as results arrive. Key responses by country so a late response cannot change the listings for a different country. Use the returned regional guide URL where present. A direct playback integration would require separate provider support.

## Risks / Trade-offs

- Availability can change within a day. Show last checked time, offer a refresh and describe matches as reported availability. Keep rentals and purchases visible in details.
- API access depends on attribution and usage terms. Follow [TMDB credits guidance](https://developer.themoviedb.org/docs/faq), credit JustWatch beside offers and review licensing before commercial use.
- A whole-document write can conflict with an unrelated edit. Preserve confirmed state and test simultaneous changes in two sessions.

## Migration Plan

Apply the [watchlists migration](../../../supabase/migrations/202612220001_watchlists.sql) to a fresh Supabase project and test isolation with two accounts before enabling sign-in for users. Configure email delivery and catalog access in a test environment. Smoke-test both device layouts. If rollout fails, disable writes and retain account records for recovery.
