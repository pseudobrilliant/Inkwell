# Proposal

## Why

Reading a resource often leaves a question worth writing from later. An article on Agatha Christie's eleven missing days gives "What happened to a famous mystery author after being missing for 11 days?" Today the writer can keep that question with **New prompt** or a `prompt` capture, but neither links back to the resource, so when it comes up weeks later in Random prompt or Prompt of the day nothing leads back to where it came from. That breaks "moving up always keeps a link back". **Exercise from a resource** keeps the link (`resource:`), but only makes today's exercise, not a reusable prompt. This change picks up option 1 of the `prompt-from-resource` idea, which was written but never committed; its Why and constraints are carried here, and option 2 is kept under Out of scope.

## What Changes

- **New command "Prompt from a resource"** (also in the **New…** picker). It works on the open resource note, or asks the writer to pick one, the same way Exercise from a resource does.
- **The prompt text is filled in from Try This** when the resource's Try This section has text (the template's `%% … %%` hints stripped, put on one line). The writer can change it, or type their own when Try This is empty. Tags are optional, as in New prompt.
- **The prompt note links back:** it is a normal `type: prompt` note in the prompts folder, with `resource: [[<resource>]]` in its frontmatter.
- **Exercises carry the link on:** an exercise started from a prompt that has `resource:` gets the same `resource:`, so it links to both the prompt and the resource. This holds wherever the exercise starts: New exercise, Random prompt, Prompt of the day.
- **The resource lists its prompts:** new resource notes get a short **Prompts** section with an embedded Bases table of the prompts that link to it. The Prompts table gets a `resource` column. Obsidian's backlinks also show them, for resources made before this change.

Out of scope:
- **Captures remember where they came from** (option 2 of the idea: `from:` on every capture kind, kept through triage). It stays an idea.
- **Triage's "Save as prompt note"** doesn't change. A capture has no resource to keep.
- **Prompt ranking** (least used, oldest first) doesn't change, and prompts from resources aren't ranked differently.
- **No weight on Capture.** Capturing a resource asks for nothing new; the Prompts section is part of the template and fills itself. No new `type:`.
- **Existing resource notes are not rewritten** to add the Prompts section.

## Capabilities

### New Capabilities
- `resources`: how resources feed Practice: Exercise from a resource, Prompt from a resource, the `resource:` link on prompts and exercises, and the resource's list of its prompts. The rest of the resources behaviour (capture fields, kinds, sections) is still described in CLAUDE.md and can join this spec later.

### Modified Capabilities
None.

## Impact

- **Constitution:** serves core theme 3 (feed the well) and theme 1 (practice is the work): what a writer reads becomes reusable practice. Tenets: plain notes (a frontmatter link and a Bases embed), build what's core and integrate the rest (Bases lists the prompts), each mode as light as its purpose (nothing new to fill in when capturing or when making a prompt by hand), mobile from day one (a command, a form and a Bases view), safe by default (no note is moved or rewritten; the resource note isn't touched).
- **ADRs:** none touched, and no new one: a frontmatter link and a template section are easy to reverse.
- **Code:** `src/resources.ts` (the command; a pure helper for the Try This text, shared with Exercise from a resource; the template's Prompts section), `src/prompts.ts` (`newPrompt` takes a resource and pre-filled text; the Prompts table's `resource` column), `src/exercise.ts` (an exercise from a prompt inherits its `resource:`), `src/templates.ts` (resource template), `src/main.ts` (command and New… entry).
- **Tests:** `tests/resources.test.ts`, a new `tests/prompts.test.ts`, `tests/exercise.test.ts` (new), against the fake vault.
- **Docs:** README (Resources and Practice), CLAUDE.md (Capture tools, data model: `resource` on `prompt`), the ideas README.
