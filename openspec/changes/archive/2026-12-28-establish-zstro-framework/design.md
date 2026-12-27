# Design

## Context

A content-only site and an existing Astro project need the same module discovery and validation. Each may have different routing needs.

## Goals / Non-Goals

Support both project types with one package. Leave the host in charge of its URLs and layout when it opts out of automatic routes. Reserve mobile specialization for a future iteration.

## Decisions

- Parse configuration, local files and ordered module relationships into a plain typed plan before loading any Astro component. Reject conflicting declarations, unsafe paths and invalid parentage. Use the declaration key as identity.
- Allow per-module template overrides, local media and scoped styling. Pair files by stem. Use deterministic item identifiers and distinguish collection membership from its presentation. Keep native links and disclosures accessible before dialog enhancement.
- Use a build-time Astro integration to bind selected components to the plan. Provide automatic static pages plus a host-controlled rendering mode for existing layouts. Use the same integration from standalone commands. This avoids a separate bundler or router.
- Build an independent Astro fixture using the packed package. Verify that reordering declarations reorders the rendered modules and that the host controls its routes.

## Risks / Trade-offs

- Local template code is trusted. YAML content selects declared templates and never supplies executable paths.
- Astro and Node have distinct module loaders. Defer importing Astro components to Vite.

## Migration Plan

A host can enable the integration with automatic routes disabled and consume the module plan from an existing page.
