# Spec Delta

## ADDED Requirements

### Requirement: Render named actions as native links
Where a standard body displays an action, automatic pages SHALL resolve its named destination using the same section, item fragment, locale and deployment base rules as links from custom views. The action SHALL work without JavaScript and retain its localized label. Literal string URLs SHALL retain their existing translation, filtering and rendering behavior.

#### Scenario: Reparent a section without editing its callers
- **WHEN** a garden note links to Care by ID and Care moves from Plants to Introduction in a clean build
- **THEN** the unchanged action in the note links to `/introduction/#care` instead of `/introduction/plants/#care`, the custom profile link agrees and the visitor can follow the note and return to `/#notes` without scripting

#### Scenario: Link to an encoded item from an indexed body
- **WHEN** an item body links to item `港 2` in Gallery under Welcome on the French version of a multilingual site at base `/tour/`
- **THEN** the action shows the French label and links to `/tour/fr/welcome/#gallery.%E6%B8%AF~2`, while the source card still links to its own body

#### Scenario: Keep authored URL strings
- **WHEN** ordinary actions contain an HTTPS address, a relative URL, a fragment or a disallowed script URL
- **THEN** the first three remain literal links and the last produces no action link

### Requirement: Let hosts resolve named actions
With automatic routing disabled, the host SHALL retain control of action URLs. A host rendering a standard body with a named action SHALL be able to supply its own destination resolver. Rendering such an action without a resolver SHALL fail with guidance identifying the missing input.

#### Scenario: Supply a host destination
- **WHEN** a host renders a standard action targeting Care and supplies `/handbook/pots/` as its destination
- **THEN** the action uses that URL and Zstro generates no additional page

#### Scenario: Omit a required resolver
- **WHEN** a host renders a standard body with a named action and supplies no resolver
- **THEN** rendering reports that the host must provide `hrefFor`, while bodies with only literal links continue to work without it
