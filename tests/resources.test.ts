import { beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("../src/modals", () => ({ askForm: vi.fn(), pick: vi.fn() }));

import { Notice } from "./helpers/obsidian";
import { askForm, pick } from "../src/modals";
import {
  createResource,
  exerciseFromResource,
  oneLine,
  parseResource,
  promptFromResource,
  RESOURCE_KINDS,
  RESOURCE_SECTIONS,
  resourceKind,
  resourceSections,
  resourceValues,
  tryThisText,
} from "../src/resources";
import { fakePlugin, FakeApp } from "./helpers/fake-app";

const RES = "05 - Resources/Eleven Missing Days.md";
const HINT = "%% An exercise this gives you. Exercise from a resource uses it as the prompt. %%";
const resourceNote = (tryThis: string) =>
  `---\ntype: resource\nkind: article\nstatus: to-do\nauthor: Ann Lee\n---\n## Source\n- **Author:** Ann Lee\n\n## Try This\n${HINT}\n${tryThis}\n`;

/** A plugin on a fake vault holding one resource, open in the editor. */
function withOpenResource(tryThis: string) {
  const app = new FakeApp().seed({ [RES]: resourceNote(tryThis) });
  const plugin = fakePlugin(app);
  Object.assign(app.workspace, { getActiveFile: () => app.file(RES) });
  Object.assign(plugin, { timer: { arm: async () => undefined } });
  return { app, plugin };
}

beforeEach(() => {
  vi.mocked(askForm).mockReset();
  vi.mocked(pick).mockReset();
});

describe("parseResource", () => {
  it("splits 'Title by Author'", () => {
    expect(parseResource("The Fish by Elizabeth Bishop")).toEqual({ title: "The Fish", author: "Elizabeth Bishop", url: "" });
  });

  it("splits on the last ' by ', so titles may contain 'by'", () => {
    expect(parseResource("Stand by Me by Stephen King").author).toBe("Stephen King");
  });

  it("splits 'Title — Author' with a dash", () => {
    expect(parseResource("Bird by Bird — Anne Lamott").title).toBe("Bird");
    expect(parseResource("Wild Geese — Mary Oliver")).toMatchObject({ title: "Wild Geese", author: "Mary Oliver" });
  });

  it("finds a URL anywhere and trims trailing punctuation", () => {
    expect(parseResource("Great read: https://example.com/post.").url).toBe("https://example.com/post");
  });

  it("names a resource from a bare URL", () => {
    expect(parseResource("https://example.com/blog/the-art-of-revision.html")).toEqual({
      title: "The art of revision",
      author: "",
      url: "https://example.com/blog/the-art-of-revision.html",
    });
    expect(parseResource("https://www.example.com/").title).toBe("example.com");
  });

  it("strips quotes around a title", () => {
    expect(parseResource("“Hills Like White Elephants” by Hemingway").title).toBe("Hills Like White Elephants");
  });
});

describe("resourceValues", () => {
  it("fills an empty author from 'Title by Author'", () => {
    const v = resourceValues("poem", { title: "The Fish by Elizabeth Bishop" });
    expect(v).toMatchObject({ title: "The Fish", author: "Elizabeth Bishop" });
  });

  it("keeps an author that was typed in", () => {
    expect(resourceValues("book", { title: "Bird by Anne", author: "Anne Lamott" }).author).toBe("Anne Lamott");
  });

  it("fills a class's teacher, not an author", () => {
    const v = resourceValues("class", { title: "Poetry Workshop by Ada Limón" });
    expect(v).toMatchObject({ title: "Poetry Workshop", teacher: "Ada Limón", author: "" });
  });

  it("moves a link pasted as the title to the link field", () => {
    const v = resourceValues("article", { title: "https://example.com/craft/show-dont-tell" });
    expect(v).toMatchObject({ title: "Show dont tell", url: "https://example.com/craft/show-dont-tell" });
  });

  it("keeps 'by' in the title for a kind with no person field", () => {
    const fields = resourceValues("book", { title: "x" });
    expect(fields.teacher).toBe("");
  });

  it("drops fields the kind doesn't ask for", () => {
    const v = resourceValues("book", { title: "Book", url: "https://x.y", where: "Somewhere", text: "poem" });
    expect(v).toMatchObject({ url: "", where: "", text: "" });
  });
});

describe("resource kinds", () => {
  it("reads older kinds as aliases", () => {
    expect(resourceKind("course")).toBe("class");
    expect(resourceKind("craft-book")).toBe("book");
    for (const k of ["link", "website", "video", "podcast", "tool"]) expect(resourceKind(k)).toBe("other");
    expect(resourceKind("poem")).toBe("poem");
    expect(resourceKind("nonsense")).toBeNull();
    expect(resourceKind(["poem"])).toBeNull();
  });

  it("gives every kind its sections as headings, with hints as hidden comments", () => {
    for (const k of RESOURCE_KINDS) {
      const md = resourceSections(k);
      for (const h of RESOURCE_SECTIONS[k]) expect(md).toContain(`## ${h}\n`);
    }
    expect(resourceSections("article")).toContain("## What I'll Use\n%% ");
    expect(resourceSections("class")).toContain("## Sessions\n### Session 1\n");
  });
});

describe("Try This", () => {
  it("Try This text drops the template's hints", () => {
    expect(tryThisText(resourceNote("Write the eleven days from her side."))).toBe("Write the eleven days from her side.");
    expect(tryThisText("## Try This\nOne %% aside %%two.\n## Prompts\nNot this.")).toBe("One two.");
  });

  it("Try This with only a hint is empty", () => {
    expect(tryThisText(resourceNote(""))).toBe("");
    expect(tryThisText("## Source\nNo Try This here.")).toBe("");
  });

  it("puts text on one line", () => {
    expect(oneLine("  What happened to a famous mystery author\nafter being missing   for 11 days?\n")).toBe(
      "What happened to a famous mystery author after being missing for 11 days?"
    );
  });
});

describe("exerciseFromResource", () => {
  it("exercise from the open resource uses its Try This and links back", async () => {
    const { app, plugin } = withOpenResource("Write the eleven days from her side.");
    vi.mocked(askForm).mockResolvedValue({ title: "After Eleven Missing Days", minutes: "10" });
    await exerciseFromResource(plugin);

    expect(pick).not.toHaveBeenCalled();
    const ex = app.paths().find((p) => p.startsWith(plugin.settings.folders.writings));
    expect(ex).toBeDefined();
    expect(app.fmOfPath(ex ?? "")).toMatchObject({ type: "exercise", resource: "[[Eleven Missing Days]]" });
    expect(app.textOf(ex ?? "")).toContain("Write the eleven days from her side.\n\nFrom [[Eleven Missing Days]] by Ann Lee");
  });
});

describe("pickResource", () => {
  it("with no resources, shows a notice and creates nothing", async () => {
    const app = new FakeApp().seed({ "Notes/Other.md": "---\ntype: journal\n---\nText\n" });
    const plugin = fakePlugin(app);
    const before = app.paths();
    Notice.messages = [];
    await exerciseFromResource(plugin);
    expect(Notice.messages).toEqual(['No resources yet. Use "Inkwell: Capture a resource" to add one.']);
    expect(pick).not.toHaveBeenCalled();
    expect(askForm).not.toHaveBeenCalled();
    expect(app.paths()).toEqual(before);
  });

  it("with no resource open, asks for one: in progress first, then to-do, then newest", async () => {
    const res = (status: string) => `---\ntype: resource\nkind: book\nstatus: ${status}\nauthor: A\n---\n## Try This\n`;
    const app = new FakeApp().seed({
      "05 - Resources/Done.md": res("done"),
      "05 - Resources/Older to-do.md": res("to-do"),
      "05 - Resources/Newer to-do.md": res("to-do"),
      "05 - Resources/Reading.md": res("in-progress"),
    });
    const plugin = fakePlugin(app);
    vi.mocked(pick).mockResolvedValue(null);
    await promptFromResource(plugin);
    const [, items, label, placeholder] = vi.mocked(pick).mock.calls[0] ?? [];
    expect(placeholder).toBe("Pick a resource");
    expect((items as { basename: string }[]).map((f) => f.basename)).toEqual(["Reading", "Newer to-do", "Older to-do", "Done"]);
    expect((label as (f: unknown) => string)((items as unknown[])[0])).toBe("Reading · A · Book");
  });
});

describe("promptFromResource", () => {
  const question = "What happened to a famous mystery author after being missing for 11 days?";
  /** The form's fields as Inkwell offered them, from the last askForm call. */
  const formFields = () => vi.mocked(askForm).mock.calls.at(-1)?.[2] ?? [];

  it("prompt from a resource fills the text from Try This on one line", async () => {
    const { plugin } = withOpenResource("What happened to a famous mystery author\nafter being missing for 11 days?");
    vi.mocked(askForm).mockResolvedValue(null);
    await promptFromResource(plugin);
    expect(vi.mocked(askForm).mock.calls.at(-1)?.[1]).toBe("Prompt from Eleven Missing Days");
    expect(formFields().find((f) => f.key === "text")?.value).toBe(question);
  });

  it("prompt from a resource with an empty Try This leaves the text empty", async () => {
    const { plugin } = withOpenResource("");
    vi.mocked(askForm).mockResolvedValue(null);
    await promptFromResource(plugin);
    expect(formFields().find((f) => f.key === "text")?.value).toBe("");
  });

  it("cancelling prompt from a resource creates nothing", async () => {
    const { app, plugin } = withOpenResource("Write the eleven days from her side.");
    const before = app.paths();
    vi.mocked(askForm).mockResolvedValue(null);
    expect(await promptFromResource(plugin)).toBeNull();

    // Not open, and the pick is closed: no form, nothing written.
    Object.assign(app.workspace, { getActiveFile: () => null });
    vi.mocked(pick).mockResolvedValue(null);
    vi.mocked(askForm).mockClear();
    expect(await promptFromResource(plugin)).toBeNull();
    expect(askForm).not.toHaveBeenCalled();
    expect(app.paths()).toEqual(before);
  });

  it("prompt from a resource writes a prompt note with resource: and leaves the resource alone", async () => {
    const { app, plugin } = withOpenResource("Write the eleven days from her side.");
    const resourceBefore = app.textOf(RES);
    vi.mocked(askForm).mockResolvedValue({ text: question, tags: "#mystery, " });
    const file = await promptFromResource(plugin);

    expect(file?.path.startsWith(plugin.settings.folders.prompts + "/")).toBe(true);
    expect(app.fmOfPath(file?.path ?? "")).toMatchObject({
      type: "prompt",
      tags: ["mystery"],
      used: 0,
      last_used: "",
      resource: "[[Eleven Missing Days]]",
    });
    expect(app.textOf(file?.path ?? "")?.replace(/^---[\s\S]*?---\n/, "")).toBe(question + "\n");
    expect(app.textOf(RES)).toBe(resourceBefore);
  });
});

describe("a resource's prompts", () => {
  it("a new resource note ends with a Prompts section that lists its prompts", async () => {
    for (const kind of RESOURCE_KINDS) {
      const app = new FakeApp();
      const file = await createResource(fakePlugin(app), kind, { title: `A ${kind}` });
      const text = app.textOf(file.path) ?? "";
      expect(text).toMatch(/## Try This\n[\s\S]*\n## Prompts\n%% [^\n]* %%\n```base\n[\s\S]*\n```\n$/);
      const base = text.slice(text.indexOf("```base"));
      expect(base).toContain('- type == "prompt"');
      expect(base).toContain("- resource == this");
      // Try This still ends where Prompts begins, so the table never becomes an exercise's prompt.
      expect(tryThisText(text)).toBe("");
    }
  });
});
