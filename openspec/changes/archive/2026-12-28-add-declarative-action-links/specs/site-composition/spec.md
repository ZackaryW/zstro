# Spec Delta

## ADDED Requirements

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
