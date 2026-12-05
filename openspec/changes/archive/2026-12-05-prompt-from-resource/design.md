# Design

## Context

- `exerciseFromResource` (`src/resources.ts`) already finds the resource (the open note if `isResource`, else `pick` over `listResources`) and reads Try This with `sectionText(…)` and a `%% … %%` strip, inline.
- `newPrompt` (`src/prompts.ts`) asks for text and tags with `askForm` and writes `type`, `tags`, `used`, `last_used`, `created`. It takes no arguments beyond the plugin.
- `createExercise` (`src/exercise.ts`) takes a `Prompt` (file, used, lastUsed) and an optional `resource` file, and writes `resource:` only from that option. Every path that starts an exercise from a prompt (New exercise, Random prompt, the `inkwell-prompt` block) goes through it.
- The resource template (`src/templates.ts`) ends with `## Try This` and its hint. `Prompts.base` is written once by "Open prompts table" and never overwritten.
- `promptText` reads a prompt's first non-empty body line, so a prompt is one line in practice.

## Goals / Non-Goals

**Goals:**
- One shared way to find the resource and read its Try This, used by both commands.
- `resource:` reaches the exercise without each caller passing it.

**Non-Goals:**
- Changing `Prompt` ranking or `listPrompts`' shape beyond what the exercise needs.
- Backfilling the Prompts section into existing resource notes or existing `Prompts.base` files.

## Decisions

**1. A pure `tryThisText(noteText): string` in `src/resources.ts`.** It wraps `sectionText(text, "Try This")`, strips `%% … %%` and trims, returning `""` when empty. `exerciseFromResource` switches to it, so the two commands can't drift. The prompt form gets `oneLine(tryThis)` (whitespace runs, including newlines, collapsed to one space), because `promptText` only ever shows a prompt's first line: a multi-line prompt would lose everything after its first line in Random prompt and Prompt of the day. The exercise keeps the multi-line text, as today.

**2. `pickResource(plugin, placeholder)` shared by both commands.** It is the find-or-pick code lifted out of `exerciseFromResource`, including the "No resources yet" notice. Returns the file or null.

**3. `newPrompt(plugin, opts?: { text?: string; resource?: TFile })`.** The command "Prompt from a resource" is `pickResource` then `newPrompt(plugin, { text: oneLine(tryThisText(…)), resource })`. One function writes prompt notes, so a hand-made prompt and one from a resource differ only by the `resource:` field (written only when there is a resource, so hand-made prompts' frontmatter doesn't change). `newPrompt` returns the created file (or null) so tests can check it. The form's title is "Prompt from <resource>" when a resource is given, so the writer sees where it will link.

*Alternative considered:* make "New prompt" link the open resource automatically. Rejected: it changes what an existing command does depending on what's open, and gives no pick when no resource is open.

**4. The exercise reads the prompt's `resource:` itself.** In `createExercise`, when `opts.resource` isn't given and `prompt` is, the exercise's `resource:` is the prompt's `resource:` value (`fmStr` of its frontmatter), copied as the link text it already is. This covers New exercise, Random prompt and the prompt block in one place, and needs no change to the `Prompt` interface or to `listPrompts`.

*Alternative considered:* add `resource` to `Prompt` in `listPrompts`. Rejected: it reads every prompt's link to use one of them, and callers that build a `Prompt` by hand would need to fill it.

**5. The resource lists its prompts with an embedded Bases table, not a written list.** The resource template gains, after Try This:

~~~
## Prompts
%% Prompts made from this resource with "Prompt from a resource". %%
```base
filters:
  and:
    - type == "prompt"
    - resource == this
views:
  - type: table
    name: Prompts
    order: [file.name, used, last_used]
```
~~~

Bases keeps it current, it works on mobile, and the resource note is never rewritten when a prompt is made (safe by default). It sits in the template, not in `RESOURCE_SECTIONS`, because every kind gets it and it isn't a section the writer fills in. A `Resource - <Kind>.md` override template doesn't get it unless the writer adds it, which is the override's point. Obsidian's backlinks pane lists the prompts too, for resource notes made before this change.

*Alternative considered:* append a link to the resource's Prompts section each time a prompt is made. Rejected: it rewrites the resource note, can conflict with sync, and goes stale when a prompt is renamed or deleted.

**6. `Prompts.base` gets a `resource` column** in its `order`, after `tags`.

## Mobile and sync

- The command is a `pick` and an `askForm`, both already used on mobile. Bases embeds render on mobile.
- Nothing device-local: the prompt note and its `resource:` link sync like any note. The resource note isn't written, so there is nothing to conflict.

## Testing

- Pure: `tryThisText` and `oneLine` in `tests/resources.test.ts`.
- Against the fake vault (with `src/modals` mocked, as in `tests/became.test.ts`, and `workspace.getActiveFile` returning the resource): Prompt from a resource (text filled in, empty Try This, cancel, frontmatter written, resource unchanged), Exercise from a resource, and the new resource note's Prompts section, in `tests/resources.test.ts`. The exercise's inherited `resource:` in a new `tests/exercise.test.ts`. The `Prompts.base` column in a new `tests/prompts.test.ts`.
- By hand in `test-vault/`: the embedded Prompts table lists a prompt made from the resource, on desktop and phone.

## Risks / Trade-offs

- [The embedded table's link filter depends on how Bases matches a frontmatter link against the embedding note] → settled from Obsidian's Bases docs (see Open Questions) and checked by hand in task 5.3. The spec only says the table lists prompts that link to the note, so the filter's form can change without changing the spec.
- [Prompts made from older resources don't show in a Prompts section, because those notes don't have one] → backlinks still show them, and the writer can paste the section in. Existing notes aren't rewritten on purpose.
- [A Try This written as several lines becomes one line in the prompt form] → the writer sees and can edit it before saving; a one-line prompt is what Random prompt and Prompt of the day show anyway.

## Open Questions

None left. The link filter is `resource == this`: Obsidian's Bases syntax says "Links can be compared to files such as `file` or `this`. They will equate if the link resolves to the file", and in an embedded base `this` is the embedding note. `file.hasLink(this.file)` was the other candidate, but it matches a prompt that mentions the resource anywhere, not only through `resource:`. The table is checked by hand in Obsidian in task 5.3.
