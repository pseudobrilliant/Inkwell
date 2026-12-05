import { describe, expect, it, vi } from "vitest";

vi.mock("../src/modals", () => ({
  askForm: vi.fn(async () => ({ title: "Eleven days", minutes: "10" })),
  pick: vi.fn(),
}));

import { createExercise } from "../src/exercise";
import { fakePlugin, FakeApp } from "./helpers/fake-app";

const PROMPT = "01 - Practice/Exercises/Prompts/What happened to a famous mystery author.md";

/** An exercise from a prompt note with the given frontmatter lines; returns the exercise's frontmatter. */
async function exerciseFrom(promptFm: string) {
  const app = new FakeApp().seed({
    [PROMPT]: `---\ntype: prompt\nused: 0\nlast_used: ""\n${promptFm}---\nWhat happened to a famous mystery author?\n`,
  });
  const plugin = fakePlugin(app);
  Object.assign(plugin, { timer: { arm: async () => undefined } });
  const file = await createExercise(plugin, { file: app.file(PROMPT), used: 0, lastUsed: "" });
  return app.fmOfPath(file?.path ?? "");
}

describe("createExercise from a prompt", () => {
  it("an exercise from a prompt with a resource links both", async () => {
    const fm = await exerciseFrom('resource: "[[Eleven Missing Days]]"\n');
    expect(fm).toMatchObject({
      type: "exercise",
      prompt: "[[What happened to a famous mystery author]]",
      resource: "[[Eleven Missing Days]]",
    });
  });

  it("an exercise from a prompt without a resource has no resource field", async () => {
    const fm = await exerciseFrom("");
    expect(fm).toMatchObject({ type: "exercise", prompt: "[[What happened to a famous mystery author]]" });
    expect(fm).not.toHaveProperty("resource");
  });
});
