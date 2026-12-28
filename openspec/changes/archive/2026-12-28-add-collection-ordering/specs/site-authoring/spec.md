# Spec Delta

## ADDED Requirements

### Requirement: Inspect and repair collection order
Inspection SHALL list items in their effective order and include the numeric `order` field only for explicitly ranked items. JSON check and inspection SHALL agree on invalid ranks, identifying the declaring module, item, source file and field. The authoring instructions SHALL demonstrate how to move an item without renaming files.

#### Scenario: Find a gap between records
- **WHEN** the author inspects items ranked 10 and 20 along with an unranked image-only record
- **THEN** the first two entries include their ranks, the last omits `order` and the existing file and image paths remain usable

#### Scenario: Diagnose a quoted number
- **WHEN** a numbered item in `src/notes_02/data.yaml` has `order: "15"`
- **THEN** both JSON commands fail with `invalid_site` identifying that file, module `notes`, item `"2"` and field `order`, and no partial inventory is returned

#### Scenario: Author the fifth stop
- **WHEN** an agent follows the City walks example in the wiki or packaged skill
- **THEN** the instructions use a stable name such as `clock-tower` and an explicit rank to position the record, and verify its position and direct link
