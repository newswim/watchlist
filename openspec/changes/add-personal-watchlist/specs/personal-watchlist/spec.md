# Personal watchlist

## Purpose

Help people remember recommendations and choose what to watch from one private, ordered list across devices.

## ADDED Requirements

### Requirement: Private access across devices
The app SHALL require sign-in for account data and load the latest saved list and viewing preferences on sign-in, refresh and return to the app.

#### Scenario: Switch devices
- **WHEN** a user saves a ranked movie, note and viewing preferences on a phone and signs in on a computer
- **THEN** the computer shows the same saved data and order

#### Scenario: Protect another account
- **WHEN** a signed-out visitor or another account requests or attempts to change private entries or preferences
- **THEN** the app denies access and leaves the data unchanged

#### Scenario: Sign out
- **WHEN** a user signs out and navigates back
- **THEN** private data stays hidden until the owner signs in again

### Requirement: Find and save a title
The app SHALL search movies and series together, show title and type plus year, poster and synopsis when available, and save each distinct title once per account with an optional note.

#### Scenario: Distinguish similar titles
- **WHEN** a search returns a film, a remake and a series with the same name
- **THEN** the user can save them separately and each appears once

#### Scenario: Add twice
- **WHEN** the user selects a saved title again
- **THEN** the app points to its existing entry and preserves its note and position

#### Scenario: Search fails
- **WHEN** the catalog cannot respond
- **THEN** the app offers retry and keeps saved titles searchable

### Requirement: Recall and maintain recommendations
The app SHALL support case-insensitive substring search across saved titles and editable notes, and allow removal from the list.

#### Scenario: Remember the recommender
- **WHEN** the user adds “Sam recommended this” to a saved entry and searches for “sam”
- **THEN** the entry appears even if its title lacks that text

#### Scenario: Remove a title
- **WHEN** the user removes a title and reloads
- **THEN** it is absent and the relative order of remaining titles is unchanged

### Requirement: Priority and manual ordering
The app SHALL display High, Medium and Low in that order, append new entries to Medium by default, and support changing tier and moving up or down within a tier using touch and keyboard controls on phone and desktop layouts.

#### Scenario: Promote a movie
- **WHEN** High contains A then B and the user promotes C to High
- **THEN** the order becomes A, B, C
- **AND** moving C up once produces A, C, B after reload

#### Scenario: Concurrent changes
- **WHEN** a device submits a reorder based on a list changed on another device
- **THEN** the app preserves the newer list, displays it and asks the user to retry
