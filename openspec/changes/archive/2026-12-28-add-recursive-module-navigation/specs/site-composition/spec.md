# Spec Delta

## ADDED Requirements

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
