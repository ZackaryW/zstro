# Spec Delta

## MODIFIED Requirements

### Requirement: Navigate a complete document through native links
Every automatic document SHALL include all section anchors in order and navigation to them. Eager sections SHALL contain their full markup. Lazy sections SHALL provide native links to their static content and addressable bodies. Primary actions SHALL open child documents at the declared entry if set. Explicit links SHALL use ordered localized section links. Return links SHALL lead to the parent section. Navigation SHALL work without scripting.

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

#### Scenario: Reach a deferred item without JavaScript
- **WHEN** a reader opens `/guide/#stops.harbor` without scripting and Stops is lazy
- **THEN** the initial document includes a target for Harbor with a native link to that body in the localized static resource, a route back to the containing document and access to surrounding sections

## ADDED Requirements

### Requirement: Apply native image loading independently
Standard views SHALL render native image loading hints. In `auto` only the first image of a standard hero is eager and the other standard images are lazy. Explicit `lazy` or `eager` SHALL apply to every image produced by that module's standard views. Custom views SHALL receive the effective image policy. Image settings alone SHALL require no loading script.

#### Scenario: Apply automatic defaults
- **WHEN** an unchanged page has a hero with two images, a preview card and an item body
- **THEN** only the first hero image requests eager loading and the page contains every section in full

#### Scenario: Combine independent strategies
- **WHEN** an eager hero overrides its images to lazy and a deferred gallery requests eager images
- **THEN** both hero images use lazy hints immediately and the gallery uses eager hints when its content arrives

#### Scenario: Render a custom view
- **WHEN** a local card overrides a standard card while inheriting lazy images
- **THEN** it receives the lazy policy and can apply it without reading configuration files

### Requirement: Defer whole localized modules on static hosts
For each lazy section Zstro SHALL supply a prebuilt HTML resource containing the whole module, including applicable index, cards and bodies. The initial document SHALL omit that content while retaining its position, identity and fallback links. Development and production SHALL agree on base paths, localization, styles, actions and media. Hosts that disable automatic routes SHALL receive no automatic fragments or loader.

#### Scenario: Ship less initial markup
- **WHEN** a French document under `/tour/` has an eager introduction, a lazy gallery and a lazy article
- **THEN** the introduction is inline, the gallery and article have distinct French resources under the base, and neither deferred body nor the gallery's card grid is shipped inline or hidden in the document

#### Scenario: Preserve behavior after insertion
- **WHEN** a deferred module includes custom markup, scoped styling, a modal or a translation fallback
- **THEN** the mounted content retains its actions, presentation and keyboard behavior, debug warnings work once per affected field and production exposes no warning metadata

#### Scenario: Keep eager and host-owned output lean
- **WHEN** all sections are eager or a host disables automatic routes
- **THEN** no module loader or module resources are added and the complete site data stays available to the host

### Requirement: Load sections without interrupting navigation
On scripted automatic pages Zstro SHALL fetch nearby lazy sections as readers approach from either direction, prioritize explicit destinations, coalesce concurrent requests and keep loaded content available. A load SHALL preserve focus, history, URL and reading position. Errors SHALL retain native links and provide an accessible retry in the current language.

#### Scenario: Jump to an item before other modules load
- **WHEN** a reader follows an encoded item link into a distant lazy section, selects a language or restores that link through Back or Forward
- **THEN** the requested section loads without waiting for intervening sections, the correct item appears below the header and tracking preserves the requested fragment and query

#### Scenario: Scroll freely in either direction
- **WHEN** a reader opens a middle entry, scrolls past a pending section to a short final sibling and scrolls back
- **THEN** late arrivals do not pull the reader back, the final sibling remains reachable, navigation tracks the visible section and loaded modules are reused without adding history entries

#### Scenario: Concurrent requests and retry
- **WHEN** a visibility trigger and a keyboard activation request the same module and the response fails or identifies the wrong module or language
- **THEN** only one request runs, no invalid content is inserted, native links remain usable and a deliberate retry can load the module once without taking focus from the reader
