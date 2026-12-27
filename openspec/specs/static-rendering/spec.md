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
For multiple languages, automatic routing SHALL generate a homepage and every child page under each lower-case locale prefix, including the default. Each page SHALL set the corresponding HTML language tag, render localized text, preserve stable anchors, and keep internal navigation under the configured base path and current locale. With zero or one language enabled, the existing unprefixed route layout SHALL remain.

#### Scenario: Two languages share a nested page
- **WHEN** English and French are enabled under `/guide/` and a root module links to a child named `gallery`
- **THEN** `/guide/en/gallery/` and `/guide/fr/gallery/` share the same item anchors, use their own translated titles and link back to their respective homepages

#### Scenario: A regional locale has a predictable URL
- **WHEN** the site declares `pt-BR` among several locales
- **THEN** its homepage uses the prefix `pt-br/` and declares `lang="pt-BR"`

#### Scenario: Existing single-language site
- **WHEN** the site declares only `lang: fr`
- **THEN** it renders the original paths and layout with French document metadata and no language picker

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
- **WHEN** the visitor opens the selector on `/en/gallery/?view=grid#gallery.harbor` and chooses French with scripting enabled
- **THEN** the target is `/fr/gallery/?view=grid#gallery.harbor` and the selected item is visible below the bar

#### Scenario: Choose by keyboard
- **WHEN** the visitor opens the selector and presses Escape
- **THEN** the menu closes, focus returns to its trigger, and the current language remains marked in the list

#### Scenario: Use a small screen
- **WHEN** the visitor scrolls on a narrow screen or opens the navigation
- **THEN** the language control remains reachable, the menu fits the viewport, and its links carry each language's own label and language metadata

#### Scenario: Switch without scripting
- **WHEN** a visitor opens the language selector with scripting unavailable
- **THEN** ordinary links reach the corresponding localized page without depending on a client-side router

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
