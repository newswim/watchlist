## ADDED Requirements

### Requirement: Personal viewing records

The app SHALL keep independent optional dates, private post-watch notes and integer ratings from one to five for movies and whole series.

#### Scenario: Log and revisit

- **WHEN** a viewer logs the same title twice and reloads
- **THEN** Watched shows one title with two distinct viewings, each independently editable and searchable by note

#### Scenario: Preserve existing data

- **WHEN** a legacy title with an unknown date is rated or watched again
- **THEN** its first viewing, title note, recommendation and priority survive, and private feedback stays out of film exports

#### Scenario: Correct a mistake

- **WHEN** a viewer removes one viewing
- **THEN** only that record disappears and the title returns to the queue only when no viewings remain

#### Scenario: Protect drafts

- **WHEN** another session edits a viewing during a local edit
- **THEN** preserve the draft and require resolution before replacing competing feedback
