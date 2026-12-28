# site-composition Specification

## Purpose

Let a site author declare reusable static modules, their content and their relationships without maintaining separate registries.

## Requirements

### Requirement: Resolve an ordered site tree
The site SHALL use zstro.yaml to declare source directories, modules and their template choices. A null parent SHALL place a module on the homepage. A named parent SHALL attach a child in declaration order. Missing or cyclic parents and conflicting or unsafe inputs SHALL fail with identifying diagnostics.

#### Scenario: Catalog belongs to Showcase
- **WHEN** a catalog has Showcase as its parent and Showcase has a null parent
- **THEN** the catalog is reachable from Showcase and only Showcase is a root of that branch

#### Scenario: Reject a cycle
- **WHEN** a descendant is selected as its ancestor's parent
- **THEN** validation fails before rendering and identifies the cycle

### Requirement: Discover indexed content
Modules SHALL support data.yaml, explicit numbered extension directories and bracketed collections with named YAML records and local images. Collection identities SHALL be deterministic and independent of global page position. Ambiguous duplicate entries SHALL fail validation. Only when localization is enabled, a bracketed collection SHALL treat `locale.yaml` as module metadata and exclude it from item discovery.

#### Scenario: Named items and assets
- **WHEN** a bracketed collection includes lettuce.yaml and lettuce.jpg
- **THEN** a single lettuce entry owns that image and retains its identifier after another entry is added

#### Scenario: Explicit extensions
- **WHEN** gallery_2 and gallery_10 are provided
- **THEN** both belong to gallery in numerical order

#### Scenario: A localized collection has a dictionary
- **WHEN** a localized `[gallery]/` contains `data.yaml`, `locale.yaml`, `harbor.yaml` and `harbor.jpg`
- **THEN** only `harbor` is an item and it owns the image in every language

#### Scenario: Preserve the existing filename on legacy sites
- **WHEN** a site without localization has `[gallery]/locale.yaml`
- **THEN** the file remains an item with ID `locale`

### Requirement: Resolve presentation overrides independently
Modules SHALL select standard templates or local implementations and permit independent card, index and body overrides. Global and module styling SHALL be discoverable separately. The mobile suffix SHALL be reserved and have no rendering effect in this version.

#### Scenario: Override one presentation part
- **WHEN** a gallery provides only a custom body
- **THEN** the standard card and index remain in use and a mobile placeholder creates no page

### Requirement: Opt into an ordered list of locales
A site MAY enable localization in `zstro.yaml`. Enabled sites SHALL declare `localization.default` and a nonempty ordered `localization.locales` mapping of language tags to display labels and optional short labels. The default SHALL identify a declared locale. The existing `lang` field alone SHALL retain its current behavior. If supplied alongside localization, it SHALL agree with the default.

#### Scenario: Keep an existing site unchanged
- **WHEN** only `lang: fr` is configured
- **THEN** no translation files are required and braces in ordinary content retain their existing meaning

#### Scenario: Invalid declarations
- **WHEN** a language tag is invalid, duplicates another after normalization, lacks a display label, or the configured default is absent or conflicts with `lang`
- **THEN** validation fails with the offending field and locale before producing any pages

### Requirement: Scope dictionaries by module
The site SHALL read a shared `locale.yaml` beside `zstro.yaml` when localization is enabled. Each module MAY provide one `locale.yaml` in its ordinary or bracketed data directory across all sources. Both files SHALL map declared locale tags to flat string dictionaries. A module's keys SHALL override shared keys in that locale for its own data, named items and numbered extensions only.

#### Scenario: Override a shared word in one module
- **WHEN** a global phrase refers to `{venue}` and the schedule overrides the French venue
- **THEN** the French schedule and its items use that override, while the site title, siblings and child modules retain their own scopes

#### Scenario: A module consists only of numbered extensions
- **WHEN** `notes_1` and `notes_2` share translations from `notes/locale.yaml`
- **THEN** both resolve through the notes dictionary without requiring `notes/data.yaml`

#### Scenario: Ambiguous or invalid dictionary
- **WHEN** multiple files claim the same module dictionary, a dictionary lies in a numbered extension, a file contains duplicate keys, an undeclared locale or a non-string message
- **THEN** validation fails and identifies the offending source and scope

### Requirement: Resolve reusable phrases in the calling scope
For each locale the site SHALL expand `{key}` in the site title and in module and item text before rendering, including strings within lists and mappings. Resolution SHALL apply the same scope at every step, preserve literal text and non-string values, and never change module IDs, item IDs, template selection, relationships or media paths. Translations SHALL be plain text.

#### Scenario: Terms can appear in a translated phrase
- **WHEN** a card's title references `{heading}`, the French heading is `Visiter {venue}`, and the module supplies `le musée` for `venue`
- **THEN** the card and its corresponding body receive `Visiter le musée` even if the heading came from the global dictionary

#### Scenario: Cyclic reference across dictionaries
- **WHEN** a global phrase references a module term that refers back to the phrase
- **THEN** validation fails with the locale, module and reference chain, including direct self-references

#### Scenario: An escaped reference is literal
- **WHEN** the author writes `{{venue}}` in localized text
- **THEN** the result is the literal text `{venue}` without a further lookup

### Requirement: Check every published language
The check command, development server and build SHALL resolve references for every published language. For each key, try the requested module then the requested global dictionary. If neither has it, try the default module then the default global dictionary and warn. Global-only fields SHALL skip both module lookups. A cycle or a key missing after all eligible lookups SHALL fail validation.

#### Scenario: A shared translation suffices
- **WHEN** a French module has no local value but the French global dictionary and the default module both provide the key
- **THEN** the French global value wins without a warning

#### Scenario: A translation is incomplete
- **WHEN** a French title uses a key present only in the default language
- **THEN** the page uses the default module value before the default global value, and validation succeeds with a warning identifying the requested and fallback locales, field, module, key and relative source location

#### Scenario: A nested term is missing
- **WHEN** a French phrase exists but its nested term exists only in the default dictionary
- **THEN** the surrounding phrase stays French, the missing term uses the default value and the warning identifies the full chain of keys

#### Scenario: A fallback phrase contains terms
- **WHEN** a whole phrase comes from the default locale and refers to another term
- **THEN** that term resolves in the default locale with the same module scope, keeping the fallback phrase internally consistent

#### Scenario: No usable translation remains
- **WHEN** a referenced key is absent from both languages in all applicable scopes
- **THEN** the check and build fail with the unresolved key, locale, reference chain and source location

#### Scenario: Reload a shared change
- **WHEN** an author fixes a missing translation in a root or module dictionary during development
- **THEN** the next render shows the new text and clears the warning for the repaired use

### Requirement: Group siblings into scrolling documents
The site SHALL compose one homepage from roots and one document per module with children from its immediate children, in declaration order at every depth. Each module SHALL occur once as a section. Each non-leaf module SHALL also open its own child document. This rule SHALL apply to all sites regardless of sibling count or template.

#### Scenario: Nested groups keep independent orders
- **WHEN** the roots are welcome, guide and contact, guide contains overview, stops and tips, and stops contains map
- **THEN** the three documents contain respectively [welcome, guide, contact], [overview, stops, tips] and [map], with no additional document for a leaf

#### Scenario: Add a sibling to one child
- **WHEN** a second child is added after map under stops
- **THEN** both children share the document opened by stops and map remains its first section with the same address

### Requirement: Choose an entry within the child document
A parent declaration in `zstro.yaml` SHALL accept an optional `entry` naming one direct child by module ID. The primary action SHALL target that child or the beginning of the document when omitted. Choosing an entry SHALL leave all siblings present in the declared order.

#### Scenario: Start in the middle
- **WHEN** guide declares `entry: stops` and stops is its second child after overview and before tips
- **THEN** the primary action targets stops and both surrounding sections remain reachable by scrolling

#### Scenario: Invalid entry
- **WHEN** an entry is malformed, missing from the tree, a grandchild, a different branch or declared on a leaf
- **THEN** validation fails before rendering and identifies the declaring module and entry field

### Requirement: Link to modules by identity
Any module declaration SHALL accept an optional `links` list of distinct module IDs in display order. Each ID SHALL identify that module's section regardless of whether the target has children. Links SHALL allow forward references and cross-branch navigation without changing ancestry, entry selection or section order.

#### Scenario: Offer several choices
- **WHEN** guide declares `entry: stops` and `links: [overview, stops, tips]` before those children are declared
- **THEN** its primary action targets stops and its three explicit destinations remain available in the specified order

#### Scenario: Cross-link parents
- **WHEN** two modules in different branches link to each other
- **THEN** both links resolve to their target sections and their parent relationships remain unchanged

#### Scenario: Reject an invalid link declaration
- **WHEN** links is a scalar or contains a non-string, unknown ID or duplicate ID
- **THEN** validation fails before rendering and identifies the declaring module and links field, including the offending list position where applicable

### Requirement: Name an action destination in content
A top-level `href` mapping in module or item data SHALL contain a required `module` and an optional `item`, both literal string IDs, with no other keys. The module alone SHALL identify its section. An item SHALL identify an existing indexed body in that module. References SHALL work across sources in any discovery order and keep the same identity across languages.

#### Scenario: Target a parent with its own entry
- **WHEN** a note declares `href: { module: plants }` and Plants opens its child Care
- **THEN** the note targets the Plants section and the primary action on Plants still opens Care

#### Scenario: Target an item in a later source
- **WHEN** a record in the first source declares `href: { module: plants, item: tomato }` and the seasonal source contributes the tomato item
- **THEN** the action identifies the tomato body in every locale even if the translated label varies

#### Scenario: Distinguish a section from a dialog
- **WHEN** Notes uses a modal template and has the item `"2"`
- **THEN** a reference to the Notes section is valid and a reference to item `"2"` fails because the dialog has no addressable body

#### Scenario: Reject malformed or missing targets
- **WHEN** an action mapping omits the module, adds an unknown key, supplies a non-string or placeholder ID, or names an unknown module or item
- **THEN** validation fails before rendering and identifies the invalid reference

#### Scenario: Keep application data separate
- **WHEN** a record contains a nested field such as `metadata.href`
- **THEN** its value remains ordinary content outside the action declaration

### Requirement: Order a collection independently of its IDs
Named and numbered item records SHALL accept an optional top-level `order` expressed as a signed safe integer. The merged collection SHALL list ranked items first in ascending order. Equal ranks and unranked items SHALL use the existing numeric-first, then named ID order. Changing a rank SHALL preserve identity, media, links, module order and the same effective sequence across locales.

#### Scenario: Insert a fifth stop in the middle
- **WHEN** four stops have ranks 10, 20, 30 and 40 and Clock Tower changes from 50 to 15
- **THEN** its card and indexed body move from fifth to second in every language while its item fragment remains `#gallery.clock-tower`

#### Scenario: Merge ranks and ties from several sources
- **WHEN** items from two sources have ranks -1, 0 and a tie at 10 between IDs `2`, `10` and `apple`, plus two unranked items
- **THEN** the negative and zero ranks come first, the tie resolves to `2`, `10`, `apple`, then both unranked items follow in ID order regardless of source order

#### Scenario: Preserve unranked sites
- **WHEN** a collection has no item ranks and includes an image-only item, module-level `order` and nested metadata
- **THEN** its sequence is unchanged and those other fields do not affect item positions

#### Scenario: Reject invalid ranks and duplicate IDs
- **WHEN** an item declares a null, boolean, string, translation token, fraction or unsafe integer as its rank
- **THEN** validation rejects the rank before rendering

#### Scenario: Keep identities unique
- **WHEN** two sources provide the same item ID with different ranks
- **THEN** validation still rejects the duplicate ID

### Requirement: Resolve independent image and module policies
A site SHALL accept a `loading` mapping at the root of `zstro.yaml` and in each module declaration. Its optional `images` field accepts `auto`, `lazy` or `eager`. Its optional `modules` field accepts `eager` or `lazy`. The module value SHALL override the site value independently for each field. The defaults SHALL be `images: auto` and `modules: eager`.

#### Scenario: Omit configuration
- **WHEN** an author uses existing template shorthand and omits site loading settings
- **THEN** all sections render eagerly and images use the standard automatic policy

#### Scenario: Override one field
- **WHEN** the site sets `loading: { images: lazy, modules: lazy }` and Welcome overrides only `loading.modules` to `eager`
- **THEN** Welcome renders immediately with lazy images and a sibling using shorthand inherits both lazy choices

#### Scenario: Override the image policy
- **WHEN** a site selects eager images and lazy modules and Gallery sets only `loading.images` to `auto`
- **THEN** Gallery stays lazy, its images use the automatic policy and the settings of its children and siblings remain independent

### Requirement: Validate loading without changing the site tree
Validation SHALL reject unknown keys, non-mapping declarations and unsupported values at either scope, identifying the offending field in `zstro.yaml`. Loading choices SHALL preserve all modules, item identities, order, translations, links and resolved media in the site plan across all sources and languages.

#### Scenario: Find an invalid override
- **WHEN** an author supplies `modules.gallery.loading.modules: auto`, a boolean for `loading.images`, a null mapping or an unknown loading key
- **THEN** check and inspection reject the declaration, agree on the field and identify the module where applicable without rendering a view

#### Scenario: Discover a deferred collection
- **WHEN** a localized gallery with multiple sources, an ordered set of items and a custom view is marked lazy
- **THEN** inspection and build-time collection lookups still see the same complete ordered records and all named destinations validate as before
