import { describe, expect, it } from "vitest";
import { createPromptsBase } from "../src/prompts";
import { fakePlugin, FakeApp } from "./helpers/fake-app";

describe("prompts table", () => {
  it("the prompts table shows the resource column", async () => {
    const app = new FakeApp();
    const plugin = fakePlugin(app);
    await createPromptsBase(plugin);
    const base = app.textOf(`${plugin.settings.folders.prompts}/Prompts.base`) ?? "";
    expect(base).toMatch(/order:\n\s+- file\.name\n\s+- tags\n\s+- resource\n\s+- used\n\s+- last_used\n/);
  });
});
