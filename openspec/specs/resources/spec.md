# resources Specification

## Purpose

How what a writer reads feeds their practice: a resource (`type: resource`) can start an exercise or become a reusable prompt, and both keep a `resource:` link back to it, so practice that grew from reading always leads back to what was read. The rest of the resources behaviour (capture fields, kinds, sections) is still described in CLAUDE.md.

## Requirements

### Requirement: Try This gives the prompt
WHEN Inkwell fills in a prompt from a resource, it SHALL use the text of the resource's `## Try This` section without the template's `%% … %%` hints. IF the section is missing or holds only hints and blank lines, THEN Inkwell SHALL treat Try This as empty.

#### Scenario: Try This has text
- **GIVEN** a resource whose Try This section reads "%% An exercise this gives you. %%" then "Write the eleven days from her side."
- **WHEN** Inkwell reads its Try This
- **THEN** it gets "Write the eleven days from her side."

Test: tests/resources.test.ts › "Try This text drops the template's hints"

#### Scenario: Try This is untouched
- **GIVEN** a resource whose Try This section holds only the template's hint
- **WHEN** Inkwell reads its Try This
- **THEN** it treats Try This as empty

Test: tests/resources.test.ts › "Try This with only a hint is empty"

### Requirement: Exercise from a resource
WHEN the writer runs "Exercise from a resource", Inkwell SHALL use the open note if it is a resource, or else ask the writer to pick one, and SHALL start a timed exercise whose prompt is the resource's Try This text followed by "From [[<resource>]] by <author>", or "Respond to or imitate [[<resource>]] by <author>." when Try This is empty. The exercise SHALL have `resource: [[<resource>]]`.

#### Scenario: From the open resource with Try This filled in
- **GIVEN** the open note is the resource "Eleven Missing Days" by Ann Lee, whose Try This reads "Write the eleven days from her side."
- **WHEN** the writer runs "Exercise from a resource"
- **THEN** a new exercise has `resource: [[Eleven Missing Days]]`
- **AND** its prompt reads "Write the eleven days from her side." then "From [[Eleven Missing Days]] by Ann Lee"

Test: tests/resources.test.ts › "exercise from the open resource uses its Try This and links back"

#### Scenario: No resources yet
- **GIVEN** no note in the vault is a resource
- **WHEN** the writer runs "Exercise from a resource" with no resource open
- **THEN** Inkwell shows a notice that there are no resources yet, and creates nothing

Test: tests/resources.test.ts › "with no resources, shows a notice and creates nothing"

### Requirement: Prompt from a resource
WHEN the writer runs "Prompt from a resource" (a command, and an entry in the **New…** picker), Inkwell SHALL use the open note if it is a resource, or else ask the writer to pick one, then ask for the prompt text and optional tags. The text SHALL be filled in with the resource's Try This text on one line when Try This has text, and left empty otherwise. The prompt text is required.

#### Scenario: Prompt text filled in from Try This
- **GIVEN** the open note is a resource whose Try This reads "What happened to a famous mystery author" and, on the next line, "after being missing for 11 days?"
- **WHEN** the writer runs "Prompt from a resource"
- **THEN** the form's prompt text reads "What happened to a famous mystery author after being missing for 11 days?"

Test: tests/resources.test.ts › "prompt from a resource fills the text from Try This on one line"

#### Scenario: Try This is empty
- **GIVEN** the open note is a resource whose Try This holds only the template's hint
- **WHEN** the writer runs "Prompt from a resource"
- **THEN** the form's prompt text is empty, for the writer to type their own

Test: tests/resources.test.ts › "prompt from a resource with an empty Try This leaves the text empty"

#### Scenario: No resource open
- **GIVEN** the open note is not a resource, and the vault has resources
- **WHEN** the writer runs "Prompt from a resource"
- **THEN** Inkwell asks the writer to pick a resource, in progress first, then to-do, then newest

Test: tests/resources.test.ts › "with no resource open, asks for one: in progress first, then to-do, then newest"

#### Scenario: The writer cancels
- **WHEN** the writer closes the pick or the form without saving
- **THEN** no prompt note is created

Test: tests/resources.test.ts › "cancelling prompt from a resource creates nothing"

### Requirement: A prompt links back to its resource
WHEN the writer saves a prompt from a resource, Inkwell SHALL create a prompt note in the prompts folder (setting `folders.prompts`) with the prompt text as its body and frontmatter `type: prompt`, `tags`, `used: 0`, `last_used: ""`, `created` (today, `YYYY-MM-DD`) and `resource: [[<resource>]]`. The resource note SHALL NOT be changed.

#### Scenario: Saving the prompt
- **GIVEN** the resource "Eleven Missing Days"
- **WHEN** the writer saves the prompt "What happened to a famous mystery author after being missing for 11 days?" with tags "mystery"
- **THEN** a note in the prompts folder holds that text, with `type: prompt`, `tags: [mystery]`, `used: 0` and `resource: [[Eleven Missing Days]]`
- **AND** the resource note's text is unchanged

Test: tests/resources.test.ts › "prompt from a resource writes a prompt note with resource: and leaves the resource alone"

### Requirement: An exercise from a prompt keeps its resource
WHEN Inkwell creates an exercise from a prompt that has `resource:` (from New exercise, Random prompt or Prompt of the day), it SHALL give the exercise the same `resource:` as well as `prompt: [[<prompt>]]`. An exercise from a prompt without `resource:` SHALL have no `resource:` field.

#### Scenario: Prompt of the day came from a resource
- **GIVEN** a prompt with `resource: [[Eleven Missing Days]]`
- **WHEN** the writer starts an exercise from it
- **THEN** the exercise has `prompt:` linking the prompt and `resource: [[Eleven Missing Days]]`

Test: tests/exercise.test.ts › "an exercise from a prompt with a resource links both"

#### Scenario: A prompt typed by hand
- **GIVEN** a prompt with no `resource:`
- **WHEN** the writer starts an exercise from it
- **THEN** the exercise has `prompt:` and no `resource:` field

Test: tests/exercise.test.ts › "an exercise from a prompt without a resource has no resource field"

### Requirement: A resource lists its prompts
Inkwell SHALL give new resource notes a `## Prompts` section, after Try This, holding an embedded Bases table of the prompts whose `resource:` links to that note. The Prompts table (the "Open prompts table" command's `Prompts.base`) SHALL show a `resource` column.

#### Scenario: A new resource
- **WHEN** the writer captures a resource of any kind
- **THEN** its note ends with a Prompts section holding an embedded table of prompts that link to it

Test: tests/resources.test.ts › "a new resource note ends with a Prompts section that lists its prompts"

#### Scenario: The resource shows a prompt made from it
- **GIVEN** a resource made after this change, and a prompt made from it
- **WHEN** the writer opens the resource note
- **THEN** its Prompts table lists that prompt

Test: none yet (checked by hand in Obsidian: Bases has no test stand-in)

#### Scenario: The Prompts table
- **WHEN** the writer runs "Open prompts table" for the first time
- **THEN** the table's columns include `resource`

Test: tests/prompts.test.ts › "the prompts table shows the resource column"
