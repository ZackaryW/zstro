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
Modules SHALL support data.yaml, explicit numbered extension directories and bracketed collections with named YAML records and local images. Collection identities SHALL be deterministic and independent of global page position. Ambiguous duplicate entries SHALL fail validation.

#### Scenario: Named items and assets
- **WHEN** a bracketed collection includes lettuce.yaml and lettuce.jpg
- **THEN** a single lettuce entry owns that image and retains its identifier after another entry is added

#### Scenario: Explicit extensions
- **WHEN** gallery_2 and gallery_10 are provided
- **THEN** both belong to gallery in numerical order

### Requirement: Resolve presentation overrides independently
Modules SHALL select standard templates or local implementations and permit independent card, index and body overrides. Global and module styling SHALL be discoverable separately. The mobile suffix SHALL be reserved and have no rendering effect in this version.

#### Scenario: Override one presentation part
- **WHEN** a gallery provides only a custom body
- **THEN** the standard card and index remain in use and a mobile placeholder creates no page
