# Watchlist UX review · December 22, 2026

**Blocked by lost work in the original build.** The list could close an editor as though the last visible note had been saved. The [local retest](2026-12-22-retest.md) covers the fixes. See the [roadmap](../../ROADMAP.md) for release order.

## Scope and method

Codex ran scripted Playwright journeys and inspected screenshots against the [general UX rubric 2.1](https://github.com/newswim/skills-and-workflows/blob/e293422/skills/review-ux/references/rubric.md). The starting point was local commit `2cce7ea` plus the uncommitted TypeScript and Effect work, before the UX changes. A second concurrent-add case was isolated during the repair, before changing that path.

Local Next.js production build, Node 26, Chrome 159 on macOS. Sample data and synthetic connected services only. Desktop 1280 × 850, phone widths 375 and 390, additional checks at 640 and 320 CSS pixels. Light and dark, standard and compact. Keyboard and simulated touch. No screen reader, real-device zoom, human participants, live email or production account data. Automated timings include test overhead and do not measure human effort.

## What happened

| Task                                               | Expected                                                | Observation                                                                                                                                                        |
| -------------------------------------------------- | ------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| T1 · Save the older Dune with a Friday note        | Find the 1984 film alone after reload                   | Both years appeared in about 284 ms. Friday returned the right movie. Opening Add title focused Close. Selection, save and Escape left focus on the document body. |
| T2 · Edit Arrival over a slow connection           | See which draft is being committed                      | Held the write after submitting “First edit”. The form accepted “Later edit”. Releasing the request closed the dialog. Reopening showed only “First edit”.         |
| T3 · Add Arrival in two tabs                       | Preserve both drafts until the person chooses           | One tab saved Saturday. The other saw a conflict, retried with Friday and closed. Reload showed Saturday without explaining the discarded draft.                   |
| T4 · Choose a title to watch without extra payment | Enter country setup or see a usable list                | The row's Set region opened title details. Watch tonight hid the list before a country was selected. A separate country action remained available.                 |
| T5 · Find a series while listings fail             | Distinguish unknown availability from confirmed absence | A coverage warning appeared above a much larger “No matching titles” message. The same screen offered a reorder action with nothing to reorder.                    |
| T6 · Sign in and scan a small screen               | Understand code entry and read the controls             | The focused code input followed instructions to copy the link. At 320 pixels, the saved-search hint was clipped.                                                   |

## Critical checks

| ID  | Check                      | Result | Evidence                                                                                      |
| --- | -------------------------- | ------ | --------------------------------------------------------------------------------------------- |
| K1  | Accurate completion        | fail   | T2 and T3 closed without saving the visible draft.                                            |
| K2  | Accurate output or warning | pass   | T1 returned the correct year. T5 warned about incomplete coverage, though with poor emphasis. |
| K3  | Usable path                | pass   | T1 completed. T4 had a route through the services menu.                                       |

## Ratings

UX 27.5/70 and visual design 19/30 total 46.5/100. The critical failure overrides the letter grade.

| ID  | Criterion          | Rating | Method     | Evidence and limitation                                                                                        | Harder case for 4 |
| --- | ------------------ | ------ | ---------- | -------------------------------------------------------------------------------------------------------------- | ----------------- |
| U1  | Discovery          | 2      | scripted   | T4 required an alternate route to select a country. No first-time participant.                                 | —                 |
| U2  | Trust and recovery | 0      | scripted   | T2 lost accepted input. T3's retry hid the loss.                                                               | —                 |
| U3  | Efficiency         | 2      | scripted   | T1 required refocusing and T4 an extra trip through details.                                                   | —                 |
| U4  | Consistency        | 2      | scripted   | The country prompt and row opened different views in T4.                                                       | —                 |
| U5  | Accessibility      | 2      | scripted   | T1 focus was visible while searching but repeatedly fell out of the task.                                      | —                 |
| U6  | Responsiveness     | 2      | scripted   | T1 search responded promptly. T2 offered no visible pending state.                                             | —                 |
| V1  | Hierarchy          | 2      | inspection | At 390 pixels the empty heading outweighed the coverage warning in T5.                                         | —                 |
| V2  | Typography         | 3      | inspection | Both years and synopses remained distinct in the 375-pixel Dune results.                                       | —                 |
| V3  | Density            | 2      | inspection | Compact mode fit the three high-priority rows, but empty searches offered two redundant reset actions.         | —                 |
| V4  | Color              | 3      | inspection | Included had a check and text in both themes. Rent remained distinct on the same list.                         | —                 |
| V5  | Composition        | 3      | inspection | Provider and reorder controls moved below the main title on the 375-pixel layout without horizontal scrolling. | —                 |
| V6  | Components         | 3      | inspection | The repeated tier selectors, arrows and grouped headings remained aligned across tiers in compact mode.        | —                 |
| V7  | Interaction states | 2      | inspection | T2 save and remove looked available throughout the pending write.                                              | —                 |
| V8  | Finish             | 2      | inspection | T6 clipped the search hint beside Compact at 320 pixels.                                                       | —                 |

## Findings and retest criteria

| ID    | Priority | Change and proof                                                                                              |
| ----- | -------- | ------------------------------------------------------------------------------------------------------------- |
| UX-01 | Critical | Lock edits and explain progress, restore a failed draft and compare concurrent notes. Reopen after T2 and T3. |
| UX-02 | High     | Focus search, selection and the original opener in T1. Complete the flow using the keyboard.                  |
| UX-03 | High     | Route both T4 actions to country setup. Cancel without losing the list. Apply the filter after saving.        |
| UX-04 | High     | Explain missing coverage in T5. Retry into a verified result and distinguish a genuine zero.                  |
| UX-05 | Medium   | Lead with entering the code here and explain where the email link signs in.                                   |
| UX-06 | Medium   | Shorten the hint and clear redundant actions. Check the narrowest supported layout and enlarged content.      |
