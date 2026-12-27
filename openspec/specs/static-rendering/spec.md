# static-rendering Specification

## Purpose

Publish a static site from the same validated composition in standalone projects and existing Astro applications.

## Requirements

### Requirement: Build through either entry point
The package SHALL provide standalone development and build commands and an Astro integration. Both SHALL consume the same site plan. The built-in templates SHALL support continuous cards, indexed cards with navigable bodies, and modal presentations. Standard sites SHALL work without custom application code.

#### Scenario: Publish a YAML site
- **WHEN** an author builds a site containing a gallery and a contact card
- **THEN** static HTML includes the contact card, gallery links and reachable item bodies with working local media

#### Scenario: Open a modal
- **WHEN** a visitor opens a story and closes it with Escape
- **THEN** focus returns to the trigger and the visitor stays on the same page

#### Scenario: Visit without scripting
- **WHEN** scripting is unavailable
- **THEN** modal content remains accessible from the page

### Requirement: Respect host-controlled routing
When automatic routes are disabled the integration SHALL expose the site plan and template bindings to Astro without generating pages.

#### Scenario: Build a host-owned page
- **WHEN** an Astro host provides its own page and disables automatic routing
- **THEN** only the host page is generated and its local templates render in the declared order
