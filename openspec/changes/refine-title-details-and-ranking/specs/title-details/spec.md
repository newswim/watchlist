# Title details

## Purpose

Help readers find ratings and viewing options quickly and keep their place in the queue.

## ADDED Requirements

### Requirement: Readable title details

Title details SHALL use at least 600 CSS px of width when space permits, fit smaller screens and clearly separate metadata, scores, synopsis, viewing options and edits.

#### Scenario: Desktop reading

- **WHEN** a user opens details at 1280 × 720 with default text size
- **THEN** the dialog is 600–680 CSS px wide, prose is at least 16 CSS px with 1.5 line spacing, and source labels and essential metadata are at least 14 CSS px
- **AND** normal text meets 4.5 to 1 contrast in both themes

#### Scenario: Narrow or enlarged content

- **WHEN** a long title and multiple offers appear at 320 CSS px or with 200% text
- **THEN** all information and actions remain reachable without horizontal scrolling, clipping or focus hidden by the header

### Requirement: Recognizable sources

Each rating link SHALL identify its source and available score visually and to assistive technology without requiring hover.

#### Scenario: Partial ratings

- **WHEN** one or both scores are missing or icons cannot render
- **THEN** available source links remain identifiable by name, absent values never appear as zero and series omit Letterboxd
- **AND** the settings control remains separate from the links

### Requirement: Stable scrolling

The page behind title details SHALL remain stationary and continuously dimmed without a flash throughout scrolling.

#### Scenario: Momentum and dismissal

- **WHEN** wheel, trackpad or touch input reaches either scroll boundary or crosses onto the backdrop
- **THEN** the queue retains its scroll offset, background position and dimming, and scrolling alone never closes details
- **AND** cancelling dismissal preserves drafts and the scroll lock
- **AND** closing restores page scrolling and focus to the opener without a jump
