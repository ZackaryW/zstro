# site-authoring Specification

## Purpose

Let authors and coding agents locate the files behind a Zstro site, verify edits across languages and follow a repeatable authoring workflow.

## Requirements

### Requirement: Read-only JSON commands
`zstro inspect [directory] --json` and `zstro check [directory] --json` SHALL use the same site validation as ordinary `check`, defaulting to the current directory. Each SHALL emit one JSON object on stdout with `schemaVersion: 1`, `valid`, `warnings` and `errors`. Valid sites SHALL exit 0, including with warnings. Invalid sites SHALL exit 1. Neither command SHALL write files, start a server or execute site components.

#### Scenario: Inspect a site from another directory
- **WHEN** an author inspects a site by directory and again from its root, with a local component that would throw if executed
- **THEN** the reports match, no component executes and the site tree is unchanged

#### Scenario: Check a clean site
- **WHEN** an author checks a valid site with complete translations using JSON output
- **THEN** the report contains `valid: true` and empty warning and error arrays, with no site inventory or surrounding console text

#### Scenario: Reject invalid inputs
- **WHEN** a site has a duplicate item or an unreadable declaration
- **THEN** both JSON commands exit 1 with `valid: false` and a structured error, and inspection omits the incomplete site inventory

### Requirement: Describe the editable site
A successful inspection SHALL include the default-language `title`, `defaultLanguage`, ordered `languages`, shared `translations` path, ordered `roots` and `modules` keyed by ID. Each module SHALL report its template, parent, ordered children, contributing content folders, data file, local dictionary, overridden views and ordered items. Reports SHALL omit content bodies and dictionary contents.

#### Scenario: Find the City walks gallery
- **WHEN** a coding agent inspects City walks
- **THEN** languages are `en`, `fr`, `pt-BR` in order, the gallery has parent `welcome`, child `map`, template `std/carousel`, dictionary `src/[gallery]/locale.yaml` and index override `src/mod_gallery/index.astro`

#### Scenario: Inspect a site without localization
- **WHEN** a site uses only `lang: fr` and contains `[gallery]/locale.yaml`
- **THEN** inspection lists only French, reports null dictionary paths and preserves the item named `locale`

### Requirement: Locate contributing files
Inspection SHALL identify each item's ID, actual YAML file or null, and ordered image paths. Module `sources` SHALL list the contributing content directories in source and discovery order. Paths SHALL use forward slashes relative to the site root. The report SHALL preserve discovered filenames and item order without inventing files or exposing absolute filesystem paths.

#### Scenario: Locate seasonal content
- **WHEN** an agent inspects Kitchen garden
- **THEN** the plant sources include `src/[plants]` and `season/[plants]`, and the tomato points to `season/[plants]/tomato.yaml` with the cover followed by both album images

#### Scenario: Preserve nonstandard records
- **WHEN** a site has numbered extensions `notes_10` and `notes_02` and an image-only gallery item
- **THEN** inspection reports notes IDs `2` then `10` with the original folder names in their paths, and the image-only item has a null data file and its image path

### Requirement: Diagnose authoring problems
Both JSON commands SHALL report the same diagnostics for the same site. Each diagnostic SHALL include a stable code and a readable message, with site-relative file, field, module and item where known. Translation diagnostics SHALL identify the requested locale, failing key and ordered reference chain. A fallback SHALL also identify the supplying locale. Validation SHALL return the first fatal error and preserve any earlier warnings.

#### Scenario: Repair a fallback
- **WHEN** French `heading` uses `{venue}` in a gallery title and only English supplies `venue`
- **THEN** the report stays valid with a `missing_translation` warning identifying `fr`, fallback `en`, the title's file and field, and the chain `["heading", "venue"]`

#### Scenario: Detect a fatal translation error in another language
- **WHEN** a reference in a non-default language is missing after fallback or forms a cycle
- **THEN** validation fails with `unresolved_translation` or `translation_cycle` respectively and identifies the affected locale, source and chain

#### Scenario: Keep each use identifiable
- **WHEN** two distinct fields use the same fallback phrase and a shared UI label also falls back
- **THEN** the report identifies each affected field separately and attributes the UI warning to the global dictionary without assigning a module

### Requirement: Preserve human-readable behavior
The existing text `check`, `dev` and `build` commands SHALL retain their existing output modes and exit behavior. Requesting JSON on an unsupported command SHALL fail before starting a server or build.

#### Scenario: Run an existing script
- **WHEN** a script runs `zstro check` without `--json` on a site with a recoverable translation fallback
- **THEN** stdout still contains the site title and module count, the warning goes to stderr and the exit status is 0

#### Scenario: Avoid accidentally starting a server
- **WHEN** an agent invokes `zstro dev --json`
- **THEN** the command reports a usage error and exits unsuccessfully without starting a server

### Requirement: Distribute portable authoring guidance
The distributed package SHALL include a self-contained `zstro-author` skill with a concise entry point and separate references for modules, localization and customization. It SHALL guide agents to inspect inputs, edit source files, verify related site content, resolve diagnostics and build the result. Installing the package SHALL leave agent settings untouched.

#### Scenario: Use the skill outside the framework repository
- **WHEN** an author installs the package in a new project
- **THEN** the skill and its three linked references are available locally and usable without a framework checkout or a provider-specific service

#### Scenario: Add a stop to an existing itinerary
- **WHEN** an agent follows the skill to extend City walks
- **THEN** the guidance covers one gallery record with its image, translations and coordinates, review of authored counts and directions, JSON validation and verification that the carousel, map pins and list reflect that record without maintaining a second stop list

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

### Requirement: Diagnose invalid named actions at their source
Read-only check and inspection SHALL reject invalid named actions without executing views. Both JSON commands SHALL return the same `invalid_site` diagnostic with the site-relative source file, declaring module, declaring item when applicable, offending field and a message identifying the problem. A failed inspection SHALL omit the inventory.

#### Scenario: Repair a note after a module is deleted
- **WHEN** item `"3"` in Notes contains `href: { module: care }` in `src/notes_3/data.yaml` and Care no longer exists
- **THEN** both JSON commands exit unsuccessfully and identify that file, `notes`, `"3"`, `href.module` and the missing target `care`

#### Scenario: Repair a reference to a removed item
- **WHEN** Contact's data file links to the missing tomato item in Plants
- **THEN** the error identifies the Contact file, its declaring module and `href.item`, names the missing destination and leaves the source item absent

### Requirement: Teach authors to choose and verify actions
The guide and packaged authoring skill SHALL show how to select a section or item using inspection IDs, distinguish named actions from literal URLs and verify a target after changing its parent. They SHALL explain that a successful check does not establish the availability of literal URLs.

#### Scenario: Move a garden section
- **WHEN** an author follows the walkthrough to move Care out of Plants
- **THEN** the instructions cover updating the parent and obsolete entry, checking the new section in inspection, and following the unchanged named action and its return link in a fresh build

### Requirement: Inspect and repair collection order
Inspection SHALL list items in their effective order and include the numeric `order` field only for explicitly ranked items. JSON check and inspection SHALL agree on invalid ranks, identifying the declaring module, item, source file and field. The authoring instructions SHALL demonstrate how to move an item without renaming files.

#### Scenario: Find a gap between records
- **WHEN** the author inspects items ranked 10 and 20 along with an unranked image-only record
- **THEN** the first two entries include their ranks, the last omits `order` and the existing file and image paths remain usable

#### Scenario: Diagnose a quoted number
- **WHEN** a numbered item in `src/notes_02/data.yaml` has `order: "15"`
- **THEN** both JSON commands fail with `invalid_site` identifying that file, module `notes`, item `"2"` and field `order`, and no partial inventory is returned

#### Scenario: Author the fifth stop
- **WHEN** an agent follows the City walks example in the wiki or packaged skill
- **THEN** the instructions use a stable name such as `clock-tower` and an explicit rank to position the record, and verify its position and direct link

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
