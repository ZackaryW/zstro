# Spec Delta

## ADDED Requirements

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
