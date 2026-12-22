# Tasks

Browser checks use [Playwright](../../../playwright.config.ts) with phone and desktop viewports, simulated Supabase sessions and local catalog fixtures. The live provider check is recorded separately below. See the [roadmap](../../../ROADMAP.md) for outstanding real-device verification.

## 1. Account and storage

- [x] 1.1 Scaffold the responsive TypeScript app and server. Document local setup and confirm a clean install builds and runs.
- [x] 1.2 Add the versioned account document migration and owner policies. Test that anonymous visitors and a second account cannot read or modify the first account's data.
- [x] 1.3 Implement email code sign-in, session checks and sign-out. Document email setup and test expired codes and back navigation after logout.
- [x] 1.4 Implement conditional writes, refresh on focus and conflict recovery. Test two stale sessions and confirm unsaved draft text survives a rejected write.

## 2. Discover and rank

- [x] 2.1 Add server-side TMDB search and setup instructions. Test remakes, overlapping film and TV IDs, missing images, people exclusion and failed searches using fixtures.
- [x] 2.2 Implement the list commands and saved search. Unit-test duplicates, default placement, note edits, case-insensitive recall, removal and tier boundaries.
- [x] 2.3 Build search, save, list and note screens. Verify a saved movie and series remain searchable after reload during a simulated catalog outage.
- [x] 2.4 Add tier and position controls. Run the promotion scenario on a phone viewport with touch and on desktop with keyboard, including the return from filtered results.

## 3. Viewing options

- [x] 3.1 Add country and service selection. Test persistence, empty selection and a country switch with incompatible providers and delayed responses.
- [x] 3.2 Normalize movie and series offers and cache by region with bounded requests. Test expiration, retry, empty results and simultaneous requests with a fake clock.
- [x] 3.3 Render grouped offers, freshness, guide links, series caveats and credits. Check all five access modes against fixtures and verify attribution against provider guidance.
- [x] 3.4 Implement Watch tonight across the full list. Test exact provider matching, ad-supported access, no subscriptions, payment-only offers, partial failures and stable order after clearing the filter.

## 4. End-to-end checks

- [x] 4.1 Save and prioritize on a phone, then open the same account on desktop. Verify notes, order, subscriptions and Watch tonight results agree after refresh.
- [x] 4.2 Smoke-test one movie and one series against live regional listings. Record the country, date and observed guide destinations without credentials or private notes.

### Live provider check

On 2026-12-22, the US TMDB lookup returned 13 offers for [Inception](https://www.themoviedb.org/movie/27205-inception/watch?locale=US) and 6 for [Game of Thrones](https://www.themoviedb.org/tv/1399-game-of-thrones/watch?locale=US). Counts reflect provider and access-mode combinations on that date.
