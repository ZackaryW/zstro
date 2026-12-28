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
When automatic routes are disabled the integration SHALL expose the site plan and template bindings to Astro without generating pages. For localized sites it SHALL retain the default plan, provide access to the other localized plans, and let the host explicitly render the language control with its own alternate URLs. It SHALL NOT inject a header or redirect visitors on host-controlled pages.

#### Scenario: Build a host-owned page
- **WHEN** an Astro host provides its own page and disables automatic routing
- **THEN** only the host page is generated and its local templates render in the declared order

#### Scenario: Opt into localized data
- **WHEN** the host renders a French plan on a custom path and does not request a selector
- **THEN** the content is French, the default plan stays unchanged, and no generated routes, redirects or selector appear

#### Scenario: Opt into the control
- **WHEN** the host explicitly supplies alternate page URLs to the built-in language control
- **THEN** the control uses those URLs without applying the automatic route convention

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

### Requirement: Enter a multilingual site
For automatic routes with multiple languages, the unprefixed base URL SHALL provide static links to all localized homepages. When scripting is available it SHALL select a matching browser language or the configured default. A direct localized URL SHALL always take precedence over browser preferences.

#### Scenario: Enter with a language preference
- **WHEN** a browser requests `/guide/` preferring `fr-CA` and the published languages are `en` and `fr`
- **THEN** the visitor reaches `/guide/fr/`

#### Scenario: Open a shared link
- **WHEN** a browser preferring English opens a French gallery link directly
- **THEN** the visitor remains on that French page

#### Scenario: Unavailable preference or scripting
- **WHEN** no browser language matches
- **THEN** automatic selection uses the configured default and the entry page still provides usable locale links without JavaScript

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

### Requirement: Localize framework labels
The generated layout and built-in views SHALL resolve visible text and accessible labels in the active language. The selector's accessible name and the modal close label SHALL use the global dictionary when localization is enabled.

#### Scenario: Use a localized dialog
- **WHEN** a French page contains a modal and the global French dictionary supplies the selector and close strings
- **THEN** the language control and dialog close button have those French accessible names

### Requirement: Reveal fallback text during development
Development pages and explicitly requested debug builds SHALL automatically highlight each affected field in red and provide a non-color warning indicator with a popover. It SHALL identify the missing key chain, requested and fallback languages, and the field's relative source location. Normal production builds SHALL keep the fallback text and build warning while excluding diagnostic styling, metadata and popovers.

#### Scenario: Inspect a fallback
- **WHEN** a localized card or body renders a phrase containing a fallback
- **THEN** the affected text is visibly red with an additional marker, and hovering, focusing or tapping its warning reveals an explanation without triggering the card action

#### Scenario: Accessible dismissal
- **WHEN** the keyboard user dismisses an open warning with Escape
- **THEN** the warning closes and focus remains on or returns to its trigger

#### Scenario: A nonvisible field needs translation
- **WHEN** an image description or accessible button label falls back
- **THEN** a red marker appears by the associated image or control while its accessible text contains only the resolved translation

#### Scenario: Remove an obsolete warning
- **WHEN** a valid requested-language translation replaces a fallback during development
- **THEN** the affected field returns to its normal presentation and its popover disappears

#### Scenario: Publish the same site
- **WHEN** a normal build encounters a recoverable fallback after a debug build
- **THEN** the published page contains the fallback wording with ordinary styling and no warning markup, debug-only assets or diagnostic source paths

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

### Requirement: Read another module's collection in a custom view
Automatic index, card and body views SHALL receive an `itemsFor(moduleId)` lookup providing read-only access to the complete ordered records of the named module in the active language. Each record SHALL retain its ID, source module's localized data, resolved media and available warnings. Reading a collection SHALL NOT render another module, duplicate the inventory or change any route.

#### Scenario: Read from a different translation scope
- **WHEN** a French map reads a gallery whose dictionary overrides a shared phrase differently from the map
- **THEN** each record contains the same French phrase, localized label and media URLs as the gallery itself

#### Scenario: Read all records in site order
- **WHEN** a custom view reads a collection whose entire index is not visible at once
- **THEN** the view receives every record in inspection order, including items from later sources, without requiring browser requests

#### Scenario: Resolve an empty or unknown module
- **WHEN** an author requests a declared module that has no items
- **THEN** the view receives an empty collection

#### Scenario: Diagnose a mistyped module
- **WHEN** a view requests an undeclared module or a name inherited from an object prototype
- **THEN** the build fails and names the unknown module

#### Scenario: Keep hosts in control
- **WHEN** a host disables automatic routing and reads a localized module's items from its selected plan
- **THEN** it retains the complete ordered data and its own rendering and URLs without additional generated routes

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
