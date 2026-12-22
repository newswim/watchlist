## ADDED Requirements

### Requirement: Watched history
The app SHALL support searchable watched movies and series, editable optional dates, undo and rewatch without losing notes or priority.

#### Scenario: Undo completion
- **WHEN** someone marks a ranked movie watched and undoes it
- **THEN** the movie returns to its queue position with its private note

#### Scenario: Search history
- **WHEN** someone marks a series watched and searches by note after refresh
- **THEN** the series is in history and outside the active queue

### Requirement: Film transfer
The app SHALL preview Letterboxd CSV matches, skip duplicates and unsupported rows, export separate film lists without notes and offer film links.

#### Scenario: Review before writing
- **WHEN** an import includes a matched film, a duplicate and a series
- **THEN** only the matched film is eligible and no change occurs before confirmation

### Requirement: Ratings and release information
The app SHALL show available ratings next to the year, identify external sources and provide a version and changelog in the footer.

#### Scenario: Missing metadata
- **WHEN** a provider is unavailable
- **THEN** the user can still edit a title and no fabricated score appears

#### Scenario: Region and score
- **WHEN** a saved title has a classification in the selected country and TMDB votes
- **THEN** show the local classification and the TMDB average out of ten beside its year

#### Scenario: Personal scores
- **WHEN** a user provides a personal MDBList key and opens a film
- **THEN** show available Letterboxd and Rotten Tomatoes ratings with attribution and source links, keeping the key out of storage, database writes and exports

#### Scenario: Release identification
- **WHEN** a signed-in or signed-out user opens the changelog in the footer
- **THEN** show the release number and changes for that release
