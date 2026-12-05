# Tasks

## 1. Reading a resource (pure helpers and the shared pick)

- [ ] 1.1 Add the pure `tryThisText(noteText)` and `oneLine(text)` to `src/resources.ts` (design decision 1), and switch `exerciseFromResource` to `tryThisText`. Test in `tests/resources.test.ts`: "Try This text drops the template's hints", "Try This with only a hint is empty", and a `oneLine` test. Verify `npm test` passes.
- [ ] 1.2 Lift the find-or-pick code out of `exerciseFromResource` into `pickResource(plugin, placeholder)` (design decision 2), keeping the "No resources yet" notice. Test Exercise from a resource against the fake vault (mock `src/modals`, active file = the resource): "exercise from the open resource uses its Try This and links back". Verify `npm test` passes.

## 2. Prompt from a resource

- [ ] 2.1 Change `newPrompt` to take `{ text?, resource? }` and return the created file or null (design decision 3): pre-fill the form's text, title the form "Prompt from <resource>" when there's a resource, and write `resource: [[<resource>]]` only then. Hand-made prompts' frontmatter stays as it is. Verify `npm run build` passes.
- [ ] 2.2 Add `promptFromResource(plugin)` in `src/resources.ts` (`pickResource`, then `newPrompt` with `oneLine(tryThisText(…))`), the "Prompt from a resource" command in `src/main.ts`, and a "Prompt from a resource" entry in the **New…** picker after "Prompt". Test against the fake vault in `tests/resources.test.ts`: "prompt from a resource fills the text from Try This on one line", "prompt from a resource with an empty Try This leaves the text empty", "cancelling prompt from a resource creates nothing", "prompt from a resource writes a prompt note with resource: and leaves the resource alone". Verify `npm test` and `npm run lint` pass (sentence-case command name).

## 3. Exercises keep the prompt's resource

- [ ] 3.1 In `createExercise` (`src/exercise.ts`), when no `resource` option is given and there is a prompt, copy the prompt's `resource:` to the exercise (design decision 4); write no `resource:` field when the prompt has none. Test against the fake vault in a new `tests/exercise.test.ts` (mock `src/modals`; stub `plugin.timer.arm`): "an exercise from a prompt with a resource links both", "an exercise from a prompt without a resource has no resource field". Verify `npm test` passes.

## 4. The resource lists its prompts

- [ ] 4.1 Add the `## Prompts` section with its hint and embedded Bases table to the resource template in `src/templates.ts`, after Try This (design decision 5). Settle the link filter by hand in `test-vault/` (design Open Questions): make a resource, make a prompt from it, and check the table lists it and lists no other prompt. Test in `tests/resources.test.ts`: "a new resource note ends with a Prompts section that lists its prompts" (the section and a `type == "prompt"` base block are in the created note). Verify `npm test` passes.
- [ ] 4.2 Add `resource` after `tags` in `Prompts.base`'s `order` (`createPromptsBase`, design decision 6). Test in a new `tests/prompts.test.ts`: "the prompts table shows the resource column". Verify `npm test` passes.

## 5. Docs and checks

- [ ] 5.1 Update the README: "Prompt from a resource" under Feeding the well, the Prompts section of a resource note, and that an exercise from such a prompt links its resource (Practice). Update CLAUDE.md: Capture's tools and "Resources feed Practice", the Practice tools, the data model's `prompt` row (`resource` link) and `exercise` row, and the resource template description (Source, sections, Try This, Prompts). In `openspec/ideas/README.md`, change the "None right now" line to say the last idea (`prompt-from-resource`) became this change, and that its option 2 (captures remember `from:`) can come back as an idea of its own. Verify `npm run spec` passes.
- [ ] 5.2 Set every scenario's `Test:` line in the change's spec to the test that covers it; the ones left `none yet` are "No resources yet", "No resource open" and "The resource shows a prompt made from it" (Bases, checked by hand). Run `npm run check` and verify it passes with zero lint errors.
- [ ] 5.3 Run `npm run deploy:test` and check by hand, on desktop and on a phone: Prompt from a resource from an open resource and from the pick, the filled-in text, the new prompt in Random prompt and Prompt of the day, an exercise from it linking both prompt and resource, and the resource's Prompts table.

## Workflow follow-up

- No new ADR in this change, so nothing to add to `openspec/decisions/README.md`.
- Archive once built: `npx openspec archive prompt-from-resource`.
