# Spec Delta

## ADDED Requirements

### Requirement: Diagnose invalid named actions at their source
Read-only check and inspection SHALL reject invalid named actions without executing views. Both JSON commands SHALL return the same `invalid_site` diagnostic with the site-relative source file, declaring module, declaring item when applicable, offending field and a message identifying the problem. A failed inspection SHALL omit the inventory.

#### Scenario: Repair a note after a module is deleted
- **WHEN** item `"3"` in Notes contains `href: { module: care }` in `src/notes_3/data.yaml` and Care no longer exists
- **THEN** both JSON commands exit unsuccessfully and identify that file, `notes`, `"3"`, `href.module` and the missing target `care`

#### Scenario: Repair a reference to a removed item
- **WHEN** Contact's data file links to the missing tomato item in Plants
- **THEN** the error identifies the Contact file, its declaring module and `href.item`, names the missing destination and leaves the source item absent

### Requirement: Teach authors to choose and verify actions
The guide and packaged authoring skill SHALL show how to select a section or item using inspection IDs, distinguish named actions from literal URLs and verify a target after changing its parent. They SHALL explain that a successful check does not establish the availability of literal URLs.

#### Scenario: Move a garden section
- **WHEN** an author follows the walkthrough to move Care out of Plants
- **THEN** the instructions cover updating the parent and obsolete entry, checking the new section in inspection, and following the unchanged named action and its return link in a fresh build
