# Queue placement

## Purpose

Let users move a title directly to an exact position within or between priority tiers.

## ADDED Requirements

### Requirement: Direct placement

The full, unfiltered My priorities queue SHALL support handle dragging within and across High, Medium and Low, with a visible insertion point and a single saved change per successful move.

#### Scenario: Place between titles

- **WHEN** High contains A and B and the user drops Medium title C between them
- **THEN** High contains A, C, B and Medium loses C, including after reload and on another signed-in device
- **AND** moving A after B produces C, B, A with all notes, sources, dates and history intact

#### Scenario: Empty destination

- **WHEN** the user drags the last Low item to an empty Medium tier
- **THEN** Medium offers a visible drop target and the item becomes its first entry

#### Scenario: Browsing another view

- **WHEN** search, a filter, Watch tonight, another sort, history or a pending save prevents manual ordering
- **THEN** dragging cannot change the queue
- **AND** filtered and alternatively sorted queues retain the route back to the full manual order

### Requirement: Accessible and safe moves

Users SHALL be able to achieve the same placement with keyboard and single-pointer controls without dragging, in compact and comfortable views.

#### Scenario: Non-drag placement

- **WHEN** a user changes tier and uses the move arrows
- **THEN** the tier change appends as before, arrows adjust within that tier, focus follows the title and the final tier and position are announced

#### Scenario: Cancel or scroll

- **WHEN** the user presses Escape, drops outside a target, returns to the same slot or scrolls from the row body
- **THEN** no write occurs and no detail dialog opens as a side effect

#### Scenario: Conflicting or failed save

- **WHEN** a move conflicts with a newer queue or the save fails
- **THEN** the app shows the newest confirmed order available, explains the failure and offers a retry without overwriting intervening changes

#### Scenario: Optimistic order

- **WHEN** a drag, arrow or priority change is awaiting confirmation
- **THEN** show the new order immediately, indicate saving and allow only one write at a time
- **AND** return to the latest confirmed snapshot on rejection and warn before leaving where supported

#### Scenario: Repeated arrow moves

- **WHEN** a user activates a move button repeatedly while an earlier arrow move is saving
- **THEN** apply each step to the same title immediately, keeping keyboard focus on the active arrow until its boundary
- **AND** combine outstanding steps into the latest destination after confirmation, skipping redundant writes and stopping on rejection
- **AND** leave unrelated titles locked during the save and avoid moving focus to the priority menu after a drag
