# Tasks

## 1. V1.2.2 candidate · Readability and scrolling

- [ ] 1.1 Capture Mac Safari and Chrome trackpad baselines at both scroll boundaries and over the backdrop. Record browser versions, theme, video and queue offset.
- [ ] 1.2 Isolate document scrolling and test blur and sticky header separately. Verify close, Escape, nested settings, dirty drafts and unmount restore scrolling and focus. Record flash and background motion separately.
- [x] 1.3 Prototype the 640 px title-only layout with larger text and clear grouping. Measure contrast, long titles, dense listings, both themes, 320 px reflow and 200% text.
- [ ] 1.4 Compare source labels and eligible icon treatments with readers. Check score recognition, asset permissions, compressed size, fallback, focus and touch behavior. Keep readable labels if evidence is inconclusive.
- [ ] 1.5 Add browser regressions for background offsets and layout. Repeat Mac checks and document remaining limitations before release.

[Local retest](../../../docs/quality/2026-12-23-v1.2.2.md) covers the implementation and automated checks. Remaining work for 1.1, 1.2 and 1.5 is the physical trackpad comparison with isolated blur and header variants. Task 1.4 still needs reader observation.

## 2. V1.3 · Priority placement

- [ ] 2.1 Evaluate Pragmatic drag and drop on compact and comfortable lists with 200 items. Record added bundle size, real phone scrolling and pointer cancellation before adopting it.
- [x] 2.2 Add and validate one atomic placement command in preview and connected mode. Test both directions, tier changes, first and last positions, empty tiers, invalid targets and preserved history.
- [x] 2.3 Add handles, insertion markers, empty targets and edge scrolling. Disable placement when filtered, sorted differently, viewing history or saving. Preserve row clicks and scrolling.
- [ ] 2.4 Verify equivalent arrow and tier controls with keyboard, tap and screen reader. Restore focus and announce position.
- [x] 2.5 Exercise cancellation, no-op drops, failed writes, two-device conflicts, reload and sync. Verify one write per accepted move and none on cancellation.

[Queue UX review](../../../docs/quality/2026-12-23-v1.3.md) records the local evidence. For 2.1, the implementation uses Pointer Events. Both densities passed 200-title Chrome touch simulation. Real phone scrolling remains open. For 2.4, keyboard, tap, focus and status text passed. Screen-reader speech remains open.
