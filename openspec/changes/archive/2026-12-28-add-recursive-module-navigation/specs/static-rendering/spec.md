# Spec Delta

## MODIFIED Requirements

### Requirement: Generate one page per locale and route
Automatic routing SHALL generate the homepage and one static document per parent at its full ancestor path including its own ID. Every document SHALL use the configured base, localized text and HTML language tag. Multiple languages SHALL prefix every document with the lower-case locale including the default. Sites with zero or one language SHALL omit the prefix. The build SHALL emit no extra child routes, legacy aliases or redirects for displaced paths.

#### Scenario: Two languages share a nested page
- **WHEN** English and French are enabled under `/guide/` and the root `welcome` contains the child `gallery`
- **THEN** `/guide/en/welcome/` and `/guide/fr/welcome/` share item anchors including `#gallery.harbor`, use localized titles and link back to `#welcome` on their respective homepages

#### Scenario: A regional locale has a predictable URL
- **WHEN** the site declares `pt-BR` among several locales
- **THEN** its homepage uses the prefix `pt-br/` and declares `lang="pt-BR"`

#### Scenario: Existing single-language site
- **WHEN** the site declares only `lang: fr`
- **THEN** it renders the recursive documents under the base without a locale prefix, with French document metadata and no language picker

#### Scenario: Replace per-child pages
- **WHEN** welcome contains gallery and gallery contains map in a single-language site at the root
- **THEN** its only documents are `/`, `/welcome/` and `/welcome/gallery/`, with map at `/welcome/gallery/#map` and no files serving the former `/gallery/` or `/gallery/map/` routes

### Requirement: Provide a fixed language selector
Multilingual automatic pages SHALL present one built-in top bar outside the module tree. It SHALL remain visible during scrolling, display the active language, expose alternate languages in declaration order, and reserve enough space for page content and fragment targets. It SHALL work with keyboard and touch input and be omitted as a selector for a single language.

#### Scenario: Switch from a deep link
- **WHEN** the visitor opens the selector on `/en/welcome/?view=grid#gallery.harbor` and chooses French with scripting enabled
- **THEN** the target is `/fr/welcome/?view=grid#gallery.harbor` and the selected item is visible below the bar

#### Scenario: Choose by keyboard
- **WHEN** the visitor opens the selector and presses Escape
- **THEN** the menu closes, focus returns to its trigger, and the current language remains marked in the list

#### Scenario: Use a small screen
- **WHEN** the visitor scrolls on a narrow screen or opens the navigation
- **THEN** the language control remains reachable, the menu fits the viewport, and its links carry each language's own label and language metadata

#### Scenario: Switch without scripting
- **WHEN** a visitor opens the language selector with scripting unavailable
- **THEN** ordinary links reach the corresponding localized page without depending on a client-side router

#### Scenario: Switch after free scrolling
- **WHEN** a reader scrolls from stops to tips at `/en/guide/?tour=1#stops` and immediately selects French
- **THEN** the French link reaches `/fr/guide/?tour=1#tips` with tips visible below the bar

## ADDED Requirements

### Requirement: Navigate a complete document through native links
Each automatic document SHALL render all its sections in order with their module IDs as anchors and navigation to those sections. The primary action on a parent SHALL open its child document at the declared entry if present. Explicit links SHALL use target section anchors and localized titles in declared link order. Return links SHALL lead to the parent section. Navigation SHALL work without scripting.

#### Scenario: Open a middle section without scripting
- **WHEN** a reader activates guide with entry stops on the homepage without JavaScript
- **THEN** the link opens `/guide/#stops` with overview above and tips below in the same HTML, and the return link targets `/#guide`

#### Scenario: Open at the beginning
- **WHEN** a parent named guide has children and no entry
- **THEN** its primary link opens `/guide/` without a fragment

#### Scenario: Choose a different section
- **WHEN** guide has entry stops and explicit links to overview, stops and tips, and the reader chooses tips
- **THEN** the three labeled links appear in that order, the URL reaches `/guide/#tips` and the entry does not redirect the reader

#### Scenario: Enter a deeper branch and return
- **WHEN** stops is a gallery inside guide and has a child map
- **THEN** a link to stops targets `/guide/#stops`, its primary action opens `/guide/stops/`, the map document links back to `/guide/#stops`, and gallery cards still reach their item bodies

### Requirement: Resolve links from custom views
Automatic pages SHALL provide custom views a way to link by module ID and optionally by indexed body ID, with the same base, locale, path and fragment encoding as standard links. A missing module or requested body SHALL produce an actionable build error. Host-controlled routes SHALL remain free of automatic navigation and scroll tracking.

#### Scenario: Link from a map to a record
- **WHEN** a custom map in the French guide under base `/demo/` links to the harbor item in stops
- **THEN** the link resolves to `/demo/fr/guide/#stops.harbor` even when rendered from a deeper document

#### Scenario: Catch an obsolete custom link
- **WHEN** a custom view requests a body that no longer exists
- **THEN** the build identifies the requested module and item instead of emitting a broken link

### Requirement: Follow the reader during free scrolling
On automatic pages with scripting, scrolling SHALL update the active navigation link and current fragment as the reader moves between sections in either direction. Updates SHALL retain the path, query and history state, refresh language links, and avoid new history entries, forced scrolling, scroll snapping or focus changes. Direct fragments and browser history restoration SHALL take precedence over tracking.

#### Scenario: Scroll across several sections
- **WHEN** a visitor opens the middle of a single-language guide and scrolls up to overview and down to tips
- **THEN** the active link marks each current location, the URL follows the visible section and one Back action returns to the previous document

#### Scenario: Preserve a specific item
- **WHEN** a visitor opens `/guide/#stops.harbor` and the item remains visible
- **THEN** stops is active and its section fragment does not replace the item fragment, including when later images finish loading

#### Scenario: Reach a short final section
- **WHEN** a reader reaches the end of a scrollable document whose last section is shorter than the viewport
- **THEN** the final section becomes active and its fragment can be shared

#### Scenario: Restore history
- **WHEN** the reader goes Back or Forward to a previously visited section
- **THEN** the browser can restore that location without a forced jump to the configured entry
