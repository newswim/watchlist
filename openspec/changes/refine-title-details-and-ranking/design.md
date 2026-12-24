# Design

## Context

Local Chrome observations on the preview build including the pending MDBList changes, using Perfect Days at 650 CSS px viewport height. The measurements below are baseline observations.

| Viewport width | Dialog width | Content / visible height | Source links |
| --- | --- | --- | --- |
| 1280 | 500 | 912 / 610 | 14 px |
| 375 | 337 | 987 / 610 | 13 px |
| 320 | 282 | 1013 / 610 | 13 px |

The synopsis is 15 px and metadata 14 px. The 500 px cap is shared with login and other dialogs. These measurements identify constraints. Only a reader comparison can tell us which changes improve comprehension.

Wheel input inside details kept the queue at its initial offset. Moving the pointer onto the backdrop and scrolling 500 px moved the page by 500 px at all three widths. The reported Mac desktop flash remains unconfirmed. In headless Chrome at 1280 × 720, 32 samples per theme during in-dialog scrolling differed from a settled reference by at most one channel level out of 255 in the leftmost 350 px. This sampling can miss transient frames and does not exercise real trackpad momentum.

## Goals / Non-Goals

Improve reading, preserve the queue behind details and make long moves efficient. Keep login, other dialogs, score sourcing, default priority semantics and saved document shape unchanged. No automatic sorting changes.

## Decisions

### V1.2.2 candidate · Title details

- Scope a 640 px maximum to the title dialog. Retain phone gutters and use a single column with prose capped near 65 characters per line. Group metadata and ratings, then synopsis and viewing options. Compare placing frequently used actions near the title versus after availability. Keep private edits together.
- Compare the current layout against larger, spaced text first. Then vary only the source treatment. Ask readers to identify each source, interpret its scale, find a subscription and mark a title watched without coaching. Record errors, time and preference in both themes. Prefer text if icon recognition declines.
- Use only permitted local assets. Check [Letterboxd brand guidance](https://letterboxd.com/about/brand/) and [Rotten Tomatoes licensing](https://www.rottentomatoes.com/help_desk/licensing) before use. Rotten Tomatoes requests an application for logo use and the current search link is not a title permalink. Retain text until usage and destination requirements are met. Budget at most 5 KiB compressed total for both marks, with fixed dimensions, no third-party image fetches or icon font, accessible names and visible text fallback.
- The dialog contains overscroll but the page can still scroll. Lock the document for the dialog lifetime, preserve the scrollbar gutter and original offset, and release on every close or unmount. Keep the lock through nested popovers and draft prompts. Test a static dim layer against the current 3 px backdrop blur with the same sticky header. Vary sticky positioning separately if needed. Treat blur as a hypothesis.
- Record a real Mac trackpad run in Safari and Chrome, including rapid reversals, boundaries and gestures over the backdrop in both themes. Compare video frames and page offsets before and after each isolated change. Keep the flash report open until verified in the affected environment.

### V1.3 candidate · Queue placement

- Evaluate [Pragmatic drag and drop](https://atlassian.design/components/pragmatic-drag-and-drop/accessibility-guidelines/) on a long list for touch initiation, edge scrolling, cancellation, client bundle cost and cleanup. Use a dedicated handle outside the title button. Keep tier selection and arrows for keyboard and [single-pointer operation](https://www.w3.org/WAI/WCAG22/Understanding/dragging-movements.html). Use the same eligibility state as RankedList. Show all three destinations during a drag, including normally hidden empty groups.
- The current move command swaps neighbors and changing tier appends. Add a single versioned placement command with title key, destination tier and next title key, or null to append. Remove the source before resolving the insertion point. Reject stale, watched, self or wrong-tier anchors. Preserve other items’ relative order. Never issue repeated move requests or persist hover state.
- Keep one save in flight. Restore focus by stable title key after re-render. Reuse version checks and conflict feedback in the existing save flow. Retry against the displayed current queue only after fresh user intent.

## Risks / Trade-offs

Wider lines can impede reading. Measure comprehension separately from appearance. An icon-only treatment may lose recognition and present licensing issues. A drag handle can compete with phone scrolling. Keep the row body scrollable and hold the drag release if real touch testing fails. Both phases can ship independently and retain the prior controls as fallback.

### V1.3 implementation decision

The queue uses a dedicated Pointer Events handle. This gives mouse, pen and touch the same six-pixel threshold and lets the rest of each row retain native scrolling. We considered [Pragmatic drag and drop and its optional packages](https://atlassian.design/components/pragmatic-drag-and-drop/optional-packages) for hit testing and scrolling. For this single vertical list the browser implementation gives us explicit cancellation, pointer capture and edge speed without an added dependency. This was a design comparison, not a device benchmark of both approaches.

The summed gzip size of generated JS and CSS chunks grew from 323,630 to 326,360 bytes on the local build, including release notes and styles. This estimates build output, not per-page transfer. Hover changes only the temporary marker and label. A completed drop sends one versioned placement. A changed queue version cancels an active gesture. The server rejects stale positions without writing.

While the one versioned save is pending, apply the same placement, arrow or tier command locally and label the order as saving. Keep the last confirmed snapshot separate. Display newer confirmed versions immediately and clear the provisional order on settlement. Ask the browser to warn on page exit until the save settles.
