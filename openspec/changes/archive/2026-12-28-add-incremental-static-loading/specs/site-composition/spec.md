# Spec Delta

## ADDED Requirements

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
