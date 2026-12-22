# Proposal

## Why

A recommendation saved on a phone is easy to forget by movie night. A shared list across personal devices should answer two questions at a glance. What do I most want to watch, and which of those titles can I watch tonight without paying extra?

## What Changes

- Sign in on a phone or computer to open the same private, responsive watchlist.
- Search movies and series, distinguish remakes, save a title with an optional reminder, and find it later by title or note.
- Group titles by High, Medium and Low priority. Choose the exact order within each group.
- Select a country and streaming subscriptions. Show all reported viewing options and offer a “Watch tonight” filter that preserves personal ranking and explains why each match qualifies.

## Capabilities

### New Capabilities

- `personal-watchlist` covers account access, discovery, recall, saved notes, removal and synchronized ranking.
- `watch-availability` covers regional provider listings, subscription preferences and filtering by access.

### Modified Capabilities

## Impact

This new app needs authentication, persistent account storage and an external catalog with regional availability. A provider outage should leave the saved list usable. The first version tracks whole series and leaves episode progress, social sharing and playback outside scope.
