# Watch availability

## Purpose

Help people find regional viewing options and identify titles they can likely watch without an extra payment.

## ADDED Requirements

### Requirement: Regional preferences
The app SHALL let users select a supported country and zero or more services available there, and save those choices to their account.

#### Scenario: No country yet
- **WHEN** a user has no country selected
- **THEN** the app prompts for a country before showing offers and still permits saving and ranking titles

#### Scenario: Change country
- **WHEN** a user switches countries
- **THEN** the app replaces prior offers with local results and clears incompatible service selections with notice

### Requirement: Explain viewing options
The app SHALL group reported providers by subscription, free, ad-supported, rental and purchase for each movie or series in the selected country, identify selected services, credit JustWatch and expose the supplied viewing guide link when available.

#### Scenario: Multiple offers
- **WHEN** the same service lists rental and subscription options
- **THEN** both modes appear separately and the user can distinguish the subscription match

#### Scenario: Series coverage
- **WHEN** viewing a series listing
- **THEN** the user sees that available seasons and subscription plans can vary

### Requirement: Watch tonight
The app SHALL filter the ranked list to titles with a selected subscription offer or a free or ad-supported offer, show the qualifying provider and access mode, and preserve relative order.

#### Scenario: Choose without paying extra
- **WHEN** ranked titles A through D respectively offer rental only on a selected service, free with ads, subscription on a selected service, and subscription only on an unselected service
- **THEN** Watch tonight shows B then C once each
- **AND** clearing the filter restores A through D

#### Scenario: No subscriptions
- **WHEN** the user selects no services
- **THEN** only free and ad-supported listings qualify and an empty result offers a way to review preferences or see all titles

### Requirement: Missing or outdated listings
The app SHALL distinguish an empty regional result from a failed lookup and exclude unverified or expired offers from Watch tonight.

#### Scenario: No listings
- **WHEN** a successful lookup returns no regional offers
- **THEN** the saved title shows “No listings found” for that country

#### Scenario: Partial outage
- **WHEN** some lookups fail without fresh results
- **THEN** the full list identifies those titles as unverified and offers retry
- **AND** Watch tonight reports incomplete coverage while showing verified matches
