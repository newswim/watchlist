# Watchlist roadmap

## V1 · Choose what to watch

Keep a private ranked queue of movies and series across devices. Filter by regional availability and subscriptions. See [the V1 plan](openspec/changes/add-personal-watchlist/proposal.md).

## V1.0.1 · Protect edits and make availability clear

The [December UX review](docs/quality/2026-12-22-watchlist.md) found a lost note edit during a slow save. The original six fixes and a follow-up for dropdown spacing shipped in V1.0.1. The [scripted retest](docs/quality/2026-12-22-retest.md) cleared the critical failure. Human and real-device checks remain open.

| Order | Finding                     | Acceptance check                                                                                                                                                                                                                                       |
| ----- | --------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| 1     | UX-01 · Save integrity      | While a save is pending, prevent additional edits, duplicate submission and dismissal. Show progress. A failure keeps the draft editable. Verify the result after reload. Handle two devices adding the same title without silently discarding a note. |
| 2     | UX-02 · Keyboard navigation | Opening Add title focuses search. Selecting a result and dismissing a dialog retain a predictable keyboard path.                                                                                                                                       |
| 3     | UX-03 · Country setup       | Every country action opens the picker. Watch tonight with no country offers setup without losing the queue on cancel.                                                                                                                                  |
| 4     | UX-04 · Incomplete results  | Separate failed checks from confirmed empty results. Offer retry and a clear route back to saved titles.                                                                                                                                               |
| 5     | UX-05 · Email instructions  | Explain how to enter the code here or follow the link in another browser. Keep the link-only fallback usable.                                                                                                                                          |
| 6     | UX-06 · Small screens       | At 320 CSS pixels, keep the search hint readable and avoid redundant empty-state controls. Reflow enlarged content.                                                                                                                                    |
| 7     | UX-07 · Dropdown spacing    | Match the outer label and arrow insets for title type, priority and country. Check compact mode, clicks on the chevron and forced colors.                                                                                                              |

### Next verification

- [x] Run the local browser suite, including slow saves, concurrent notes, country selection, failed listings and double-size content.
- [ ] Review the extra Replace action after a version warning. Keep the user in control if the saved note changes again.
- [ ] Before release, replay the failed scenarios on the candidate build. Check real-device zoom, keyboard and screen-reader behavior, then observe a first-time user saving, ranking and finding a recommendation without coaching. Keep scripted and human evidence separate.

## V1.1 · Watch history, film transfer and ratings

The [V1.1 change](openspec/changes/watchlist-v1-1/specs/library/spec.md) adds the following features.

- Mark a movie or whole series watched. Move it out of the active queue into searchable history with notes intact. Allow an optional editable date, undo and a return to the queue for a rewatch. Keep removal distinct from watching.
- Offer optional Letterboxd links for films without requiring another account.
- Import and export Letterboxd-compatible watchlist and watched CSV files. Preview matches and duplicates, use TMDB film IDs where available, report unsupported series and omit private notes by default.
- Display regional age classifications and TMDB averages by the year. Link to Rotten Tomatoes search and offer Letterboxd and Rotten Tomatoes scores through each user’s optional MDBList key.
- Display the app version and changelog in the signed-in and signed-out footers.

## V1.1.1 · Protect history and improve small controls

The [retest](docs/quality/2026-12-22-v1.1.1.md) verified date validation and conflict handling, CSV selection, keyboard focus and control spacing. Real-device and human observation remain open.

## V1.2 · Decide what to watch

- Show movie runtime, typical episode length and genres when available.
- Combine runtime, genre and streaming service with existing search, title type and Watch tonight.
- Default to **My priorities**. Keep the saved tier and custom order intact while browsing by TMDB rating, date added, runtime or release year. Return to the original ordering with one selection.
- Save and search a private recommendation source alongside each note.
- Offer **Pick for me** across the current matches, weighted by priority.
- Verify legacy queues, missing metadata, combined filters, custom order after reload, compact layouts and keyboard access.

## V1.2.1 · Protect drafts and recover large queues

Confirm dismissal of unsaved title edits, clarify watched dates, and show progress during bounded listing retries. The [local UX review](docs/quality/2026-12-22-v1.2.1.md) scored 84/100. Shortcuts to failed actions and watched dates passed the [release retest](docs/quality/2026-12-22-v1.2.1-retest.md) at 85.25/100. Next, observe first-time users and check mobile screen reader feedback.

## V1.2.2 · Make title details easier to read

The [local UX retest](docs/quality/2026-12-23-v1.2.2.md) scored 86.5/100. Title details now open up to 640 px wide with a contrasting synopsis, expandable poster, genre chips and accessible rating icons. Chrome and WebKit preserved the background scroll position. The [release review](docs/quality/2026-12-23-v1.2.2.md#release-review--live-ratings-and-poster-zoom) verified account-linked ratings after a fresh sign-in and poster zoom from fit to 300%. Physical trackpad and reader checks remain open.

See the [measurements and design](openspec/changes/refine-title-details-and-ranking/design.md) and [detail scenarios](openspec/changes/refine-title-details-and-ranking/specs/title-details/spec.md).

## V1.3 · Drag to reorder

Drag titles by their handles in the full **My priorities** queue. Drop at an exact position within or between High, Medium and Low, including empty tiers. Keep keyboard and tap controls. See [placement scenarios](openspec/changes/refine-title-details-and-ranking/specs/queue-placement/spec.md) and the [phased checklist](openspec/changes/refine-title-details-and-ranking/tasks.md).

Moves appear immediately while saving. A rejected move returns to the latest confirmed order. The [initial review](docs/quality/2026-12-23-v1.3.md) scored 84/100. The [retest](docs/quality/2026-12-23-v1.3-retest.md) cleared both mobile findings at **87/100**. Physical phone scrolling and screen-reader checks remain open.

## V1.3.1 · Personal ratings and viewing history

Watchlist 1.3.1 adds one-to-five-star ratings, searchable post-watch notes and independent viewing records for films and series. The [UX review](docs/quality/2026-12-26-v1.3.1.md) scored 85/100. The [retest](docs/quality/2026-12-26-v1.3.1-retest.md) scored 86.75/100 after keeping Save visible during edits, removing stale ratings from the selector and combining each queue title and listing into one button. MDBList scores load on open to conserve user quota.

- [ ] Before launch, share the deployed homepage in a messaging app and verify the Watchlist cinema card appears without sign-in or private list content.

### Later library ideas

Consider in-progress series, custom lists and tags.

## V1.4 · Make titles easier to catch

Explore opt-in availability alerts, direct streaming links where supported, installation as a progressive web app and mobile sharing into Watchlist.

## Longer term

Explore shared household lists, a browser extension, a release calendar and optional suggestions based on viewing history. Keep social feeds and automatic two-way sync outside the plan.
