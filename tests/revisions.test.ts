import { beforeEach, describe, expect, it } from "vitest";
import { Notice } from "./helpers/obsidian";
import { draftRevisions, keepDraftRevision, showDraftRevision } from "../src/revisions";
import { storyFromFolder } from "../src/stories";
import { findBlocks, localDay } from "../src/writingblocks";
import { fakePlugin, FakeApp } from "./helpers/fake-app";

const STORY = "02 - Stories/Tide";
const DRAFT = `${STORY}/Tide - Draft.md`;
const kept = [
  "",
  "%% writing-block shows current %%",
  "%% writing-block revision 1 2026-11-12",
  "The boat.",
  "%%",
  "%% writing-block revision 2 2026-11-20 Tighter ending",
  "The boat sat still.",
  "%%",
].join("\n");

function story(body: string) {
  const app = new FakeApp().seed({
    [`${STORY}/Tide.md`]: "---\ntype: story\nstatus: drafting\n---\n",
    [DRAFT]: `---\ntype: draft\nproject: "[[Tide]]"\n---\n${body}\n`,
  });
  const plugin = fakePlugin(app);
  // The story panel acts through the block host, whose revision hook goes to the timer.
  const firsts: string[] = [];
  Object.assign(plugin, { timer: { tool: { id: "timer", render: () => undefined }, revisionKept: async (path: string) => void firsts.push(path) } });
  return { app, plugin, firsts, s: storyFromFolder(plugin, app.folder(STORY)) };
}

describe("a story's revisions", () => {
  beforeEach(() => {
    Notice.messages = [];
  });

  it("a story's revisions are its draft block's revisions", async () => {
    const { app } = story(`> [!writing|revision]\n> The boat sat still, and the sea came back.\n${kept}`);
    expect(await draftRevisions(app as never, app.file(DRAFT))).toEqual([
      { index: 0, number: 1, label: "Revision 1 · 2026-11-12", words: 2, shown: false },
      { index: 1, number: 2, label: "Revision 2 · 2026-11-20 · Tighter ending", words: 4, shown: false },
      { index: "current", number: 3, label: "Revision 3 · current", words: 9, shown: true },
    ]);
  });

  it("new revision keeps the draft's text as a revision", async () => {
    const { app, plugin, firsts, s } = story("> [!writing|revision]\n> The boat sat.");
    expect(await keepDraftRevision(plugin, s)).toBe(true);
    const [b] = findBlocks(app.textOf(DRAFT) ?? "");
    expect(b?.revisions).toMatchObject([{ number: 1, date: localDay(), text: "The boat sat." }]);
    expect(b?.text).toBe("The boat sat.");
    expect(firsts).toEqual([DRAFT]);
    // A row in the panel shows that revision in the draft's block.
    expect(await showDraftRevision(plugin, s, 0)).toBe(true);
    expect(findBlocks(app.textOf(DRAFT) ?? "")[0]?.shows).toBe(0);
  });

  it("a draft with no revision block has no revisions", async () => {
    const { app, plugin, s } = story("Plain paragraphs, from before blocks.");
    expect(await draftRevisions(app as never, app.file(DRAFT))).toEqual([]);
    expect(await keepDraftRevision(plugin, s)).toBe(false);
    expect(app.textOf(DRAFT)).toContain("Plain paragraphs, from before blocks.\n");
    expect(Notice.messages.at(-1)).toMatch(/no revision block/);
  });
});
