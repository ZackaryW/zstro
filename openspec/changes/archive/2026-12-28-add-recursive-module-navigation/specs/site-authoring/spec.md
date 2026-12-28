# Spec Delta

## ADDED Requirements

### Requirement: Inspect module navigation
Successful JSON inspection SHALL include `navigation` for each module with `section` (the module's location), `open` (the primary destination or null), `entry` (the configured child ID or null) and `links` (explicit target IDs in order, empty by default). Locations SHALL be site-root-relative URLs before deployment base and locale prefixes. The report SHALL retain its existing schema version and read-only behavior.

#### Scenario: Inspect a parent link and its alternatives
- **WHEN** guide appears on the homepage, declares entry stops and links to overview, stops and tips
- **THEN** inspection reports `section: "/#guide"`, `open: "/guide/#stops"`, `entry: "stops"` and `links: ["overview", "stops", "tips"]`

#### Scenario: Distinguish a branch and a leaf
- **WHEN** stops is a child of guide with one child map and neither declares navigation options
- **THEN** stops reports section `/guide/#stops` and open `/guide/stops/`, map reports section `/guide/stops/#map` and null open, and both report null entry and empty links

#### Scenario: Repair an invalid destination
- **WHEN** the second explicit target of guide names an unknown module
- **THEN** JSON check and inspection fail with matching diagnostics identifying `zstro.yaml`, guide and the second links field, and inspection emits no partial inventory

### Requirement: Guide authors through recursive navigation
The authoring guide and distributed skill SHALL explain the single parent-based routing rule, distinguish primary actions from explicit links and show how to verify the new destinations in inspection and built output. They SHALL identify URLs that change and explain how to update authored links.

#### Scenario: Update a public walkthrough
- **WHEN** a reader follows the City walks instructions to visit a stop and open its map
- **THEN** the walkthrough uses the gallery section on the welcome document, reaches the map in the gallery document and links back to the intended stop in the current language
