# Proposal

## Why

A site should be able to declare content, relationships and presentation once and use the same plan for rendering and validation.

## What Changes

- Ship one TypeScript package with a declarative site loader, Astro integration and standalone commands.
- Compose standard, indexed and modal experiences from local YAML, assets and independently replaceable templates. Reserve mobile folders for later.
- Exercise standalone and host-controlled routing with self-contained examples.

## Capabilities

### New Capabilities
- `site-composition` resolves trusted site sources, module trees, data, templates and styles into a validated site plan.
- `static-rendering` publishes the plan through standalone commands or an Astro host.

### Modified Capabilities

None.

## Impact

Adds the framework, public examples, tests and documentation. Publication and deployment are outside the change.
