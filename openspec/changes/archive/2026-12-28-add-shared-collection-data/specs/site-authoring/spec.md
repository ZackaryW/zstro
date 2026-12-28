# Spec Delta

## MODIFIED Requirements

### Requirement: Distribute portable authoring guidance
The distributed package SHALL include a self-contained `zstro-author` skill with a concise entry point and separate references for modules, localization and customization. It SHALL guide agents to inspect inputs, edit source files, verify related site content, resolve diagnostics and build the result. Installing the package SHALL leave agent settings untouched.

#### Scenario: Use the skill outside the framework repository
- **WHEN** an author installs the package in a new project
- **THEN** the skill and its three linked references are available locally and usable without a framework checkout or a provider-specific service

#### Scenario: Add a stop to an existing itinerary
- **WHEN** an agent follows the skill to extend City walks
- **THEN** the guidance covers one gallery record with its image, translations and coordinates, review of authored counts and directions, JSON validation and verification that the carousel, map pins and list reflect that record without maintaining a second stop list

## ADDED Requirements

### Requirement: Maintain a single City walks stop sequence
The public City walks example SHALL derive the route line, numbered pins and list from the same ordered gallery items as the carousel. Each map control SHALL reach the matching body in the active language. Map-specific labels SHALL be able to differ from gallery titles. Invalid or missing coordinates SHALL cause a build error identifying the stop.

#### Scenario: Add and move a stop
- **WHEN** the author adds Clock Tower to the gallery with coordinates and translations, then changes its rank from fifth to second
- **THEN** each language shows five cards, pins and list entries in matching order, the line visits the points in that order, and both second controls lead to `#gallery.clock-tower` without JavaScript

#### Scenario: Preserve a distinct place name
- **WHEN** the English gallery calls the first stop “The harbor” and the map label is “Pilot Pier”
- **THEN** the map keeps the pier label and links to the Harbor record while a stop without an override uses its own localized title

#### Scenario: Catch missing geometry at build time
- **WHEN** a stop lacks one coordinate or contains an out-of-range value
- **THEN** the map build identifies the offending stop and coordinate without requiring read-only inspection to execute the view
