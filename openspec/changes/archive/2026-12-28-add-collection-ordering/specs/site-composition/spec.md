# Spec Delta

## ADDED Requirements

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
