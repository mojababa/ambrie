import { describe, expect } from "vitest";

import { createWorkspace, test } from "@tests/integration/fixtures";
import { createTestFileStore } from "@tests/integration/file-store";
import { patternWith } from "@tests/integration/patterns";

import type { WorkspaceContext } from "@/server/context";
import { createOffer } from "@/server/offers/offers";

import {
  archivePattern,
  createPattern,
  deletePattern,
  getPattern,
  restorePattern,
  setPatternTested,
  updatePatternDetails,
  updatePatternLinks,
  updatePatternTexts,
} from "./patterns";

const { store } = createTestFileStore();

const bunny = {
  name: "Sleepy bunny",
  difficulty: "easy",
  estimatedHours: "6.5",
  overview: "A floppy-eared bunny, 20 cm tall.\nGauge: 6 sc = 2 cm.",
  links: [
    { url: "https://www.youtube.com/watch?v=dQw4w9WgXcQ", label: "Video" },
    { url: "https://example.com/bunny", label: "" },
  ],
};

describe("creating a pattern", () => {
  test("takes a name, and leaves everything else to add later", async ({
    ctx,
  }) => {
    const created = await createPattern(ctx, { name: "  Granny square  " });

    if (!created.ok) throw new Error(created.error);
    expect(await getPattern(ctx, created.value.id)).toEqual({
      id: created.value.id,
      name: "Granny square",
      difficulty: null,
      estimatedHours: null,
      overview: "",
      gauge: "",
      abbreviations: "",
      finishing: "",
      tested: false,
      archived: false,
      links: [],
    });
  });

  test("is refused without a name", async ({ ctx }) => {
    expect(await createPattern(ctx, { name: " " })).toEqual({
      ok: false,
      fieldErrors: { name: "name-required" },
    });
  });
});

/** The bunny added to the workspace of `ctx`: its id. */
const addBunny = (ctx: WorkspaceContext) => patternWith(ctx, bunny);

describe("saving a pattern's details", () => {
  test("changes its name, difficulty and hours, and nothing else", async ({
    ctx,
  }) => {
    const id = await addBunny(ctx);
    const before = await getPattern(ctx, id);

    const result = await updatePatternDetails(ctx, {
      id,
      name: " Wide-awake bunny ",
      difficulty: "intermediate",
      estimatedHours: "2,5",
      typedIn: "sr-Latn",
    });

    expect(result).toEqual({ ok: true, value: undefined });
    expect(await getPattern(ctx, id)).toEqual({
      ...before,
      name: "Wide-awake bunny",
      difficulty: "intermediate",
      estimatedHours: 2.5,
    });
  });

  test("can leave out the difficulty and hours", async ({ ctx }) => {
    const id = await addBunny(ctx);

    await updatePatternDetails(ctx, {
      id,
      name: "Sleepy bunny",
      difficulty: "",
      estimatedHours: " ",
    });

    expect(await getPattern(ctx, id)).toMatchObject({
      difficulty: null,
      estimatedHours: null,
    });
  });

  test("refuses every wrong input at once and keeps the pattern as it was", async ({
    ctx,
  }) => {
    const id = await addBunny(ctx);
    const before = await getPattern(ctx, id);

    const result = await updatePatternDetails(ctx, {
      id,
      name: " ",
      difficulty: "hard",
      estimatedHours: "six",
    });

    expect(result).toEqual({
      ok: false,
      error: "invalid-difficulty",
      fieldErrors: { name: "name-required", estimatedHours: "invalid-hours" },
    });
    expect(await getPattern(ctx, id)).toEqual(before);
  });

  test.for([
    ["no time", "0"],
    ["a time that isn't a number", "a day"],
  ] as const)("refuses %s", async ([, estimatedHours], { ctx }) => {
    const id = await addBunny(ctx);

    expect(
      await updatePatternDetails(ctx, {
        id,
        name: "Sleepy bunny",
        difficulty: "easy",
        estimatedHours,
      }),
    ).toEqual({
      ok: false,
      fieldErrors: { estimatedHours: "invalid-hours" },
    });
  });

  test("refuses an unknown difficulty for the whole form", async ({ ctx }) => {
    const id = await addBunny(ctx);

    expect(
      await updatePatternDetails(ctx, {
        id,
        name: "Sleepy bunny",
        difficulty: "hard",
        estimatedHours: "",
      }),
    ).toEqual({ ok: false, error: "invalid-difficulty" });
  });

  test("another workspace's can't be changed or read", async ({ ctx }) => {
    const other = await createWorkspace();
    const theirs = await addBunny(other);
    const before = await getPattern(other, theirs);

    const result = await updatePatternDetails(ctx, {
      id: theirs,
      name: "Mine now",
      difficulty: "",
      estimatedHours: "",
    });

    expect(result).toEqual({ ok: false, error: "not-found" });
    expect(await getPattern(ctx, theirs)).toBeUndefined();
    expect(await getPattern(other, theirs)).toEqual(before);
  });
});

describe("saving a pattern's links", () => {
  test("adds, edits, reorders and removes them, and changes nothing else", async ({
    ctx,
  }) => {
    const id = await addBunny(ctx);
    const before = await getPattern(ctx, id);

    const result = await updatePatternLinks(ctx, {
      id,
      links: [
        { url: "https://example.com/bunny", label: "Written notes" },
        { url: "youtu.be/dQw4w9WgXcQ", label: " Ears " },
      ],
    });

    const saved = [
      {
        id: expect.any(String),
        url: "https://example.com/bunny",
        label: "Written notes",
      },
      {
        id: expect.any(String),
        url: "https://youtu.be/dQw4w9WgXcQ",
        label: "Ears",
      },
    ];
    expect(await getPattern(ctx, id)).toEqual({ ...before, links: saved });
    // It says how they were saved, for the form to go on from.
    expect(result).toEqual({ ok: true, value: saved });
  });

  test("can remove them all", async ({ ctx }) => {
    const id = await addBunny(ctx);

    expect(await updatePatternLinks(ctx, { id, links: [] })).toEqual({
      ok: true,
      value: [],
    });

    expect(await getPattern(ctx, id)).toMatchObject({ links: [] });
  });

  test("refuses every wrong address by its place and keeps the links as they were", async ({
    ctx,
  }) => {
    const id = await addBunny(ctx);
    const before = await getPattern(ctx, id);

    const result = await updatePatternLinks(ctx, {
      id,
      links: [
        { url: "https://example.com/bunny", label: "Notes" },
        { url: "", label: "Video" },
        { url: "not a link", label: "" },
      ],
    });

    expect(result).toEqual({
      ok: false,
      fieldErrors: {
        "linkUrl.1": "link-required",
        "linkUrl.2": "invalid-link",
      },
    });
    expect(await getPattern(ctx, id)).toEqual(before);
  });

  test("refuses an address that isn't of a web page", async ({ ctx }) => {
    const id = await addBunny(ctx);

    expect(
      await updatePatternLinks(ctx, {
        id,
        links: [{ url: "javascript:alert(1)", label: "" }],
      }),
    ).toEqual({ ok: false, fieldErrors: { "linkUrl.0": "invalid-link" } });
  });

  test("another workspace's can't be changed", async ({ ctx }) => {
    const other = await createWorkspace();
    const theirs = await addBunny(other);
    const before = await getPattern(other, theirs);

    const result = await updatePatternLinks(ctx, {
      id: theirs,
      links: [{ url: "https://example.com/mine", label: "" }],
    });

    expect(result).toEqual({ ok: false, error: "not-found" });
    expect(await getPattern(other, theirs)).toEqual(before);
  });
});

describe("saving a pattern's texts", () => {
  describe.for([
    ["notes", "overview"],
    ["gauge", "gauge"],
    ["own abbreviations", "abbreviations"],
    ["finishing", "finishing"],
  ] as const)("its %s", ([, text]) => {
    test("change alone, without the blank lines around them", async ({
      ctx,
    }) => {
      const id = await addBunny(ctx);
      await updatePatternTexts(ctx, {
        id,
        overview: "Floppy ears.",
        gauge: "22 sc × 24 rounds = 10 cm",
        abbreviations: "bobble – 5 dc together",
        finishing: "Weave in the ends.",
      });
      const before = await getPattern(ctx, id);

      const result = await updatePatternTexts(ctx, {
        id,
        [text]: "\n  Now with a carrot.\nEars: pink.\n\n",
      });

      expect(result).toEqual({ ok: true, value: undefined });
      expect(await getPattern(ctx, id)).toEqual({
        ...before,
        [text]: "  Now with a carrot.\nEars: pink.",
      });
    });

    test("can be cleared", async ({ ctx }) => {
      const id = await addBunny(ctx);
      await updatePatternTexts(ctx, { id, [text]: "Ears: pink." });

      await updatePatternTexts(ctx, { id, [text]: "  \n" });

      expect(await getPattern(ctx, id)).toMatchObject({ [text]: "" });
    });

    test("can't be changed in another workspace's pattern", async ({ ctx }) => {
      const other = await createWorkspace();
      const theirs = await addBunny(other);
      const before = await getPattern(other, theirs);

      const result = await updatePatternTexts(ctx, {
        id: theirs,
        [text]: "Mine now",
      });

      expect(result).toEqual({ ok: false, error: "not-found" });
      expect(await getPattern(other, theirs)).toEqual(before);
    });
  });
});

describe("marking a pattern Tested", () => {
  test("switches it on and off again, and changes nothing else", async ({
    ctx,
  }) => {
    const id = await addBunny(ctx);
    const before = await getPattern(ctx, id);

    const on = await setPatternTested(ctx, { id, tested: true });

    expect(on).toEqual({ ok: true, value: undefined });
    expect(await getPattern(ctx, id)).toEqual({ ...before, tested: true });

    const off = await setPatternTested(ctx, { id, tested: false });

    expect(off).toEqual({ ok: true, value: undefined });
    expect(await getPattern(ctx, id)).toEqual(before);
  });

  test.for([[true], [false]] as const)(
    "stays as it was (%s) through archiving and restoring",
    async ([tested], { ctx }) => {
      const id = await addBunny(ctx);
      await setPatternTested(ctx, { id, tested });

      await archivePattern(ctx, id);
      expect(await getPattern(ctx, id)).toMatchObject({
        archived: true,
        tested,
      });

      await restorePattern(ctx, id);
      expect(await getPattern(ctx, id)).toMatchObject({
        archived: false,
        tested,
      });
    },
  );

  test("another workspace's can't be changed", async ({ ctx }) => {
    const other = await createWorkspace();
    const theirs = await addBunny(other);

    expect(await setPatternTested(ctx, { id: theirs, tested: true })).toEqual({
      ok: false,
      error: "not-found",
    });
    expect(await getPattern(other, theirs)).toMatchObject({ tested: false });
  });
});

// A pattern that history (a project or offer) refers to can only be
// archived; the rest can be deleted.
describe("archiving and deleting a pattern", () => {
  test("one no history refers to is deleted with its links", async ({
    ctx,
  }) => {
    const id = await addBunny(ctx);

    const result = await deletePattern({ ...ctx, files: store }, id);

    expect(result).toEqual({ ok: true, value: undefined });
    expect(await getPattern(ctx, id)).toBeUndefined();
  });

  test("one history refers to can't be deleted, only archived", async ({
    ctx,
  }) => {
    const id = await addBunny(ctx);
    await createOffer(ctx, {
      name: "Sleepy bunny",
      description: "",
      patternId: id,
      listedPrice: "",
      hourlyRate: "",
      estimatedHours: "",
    });

    const deleted = await deletePattern({ ...ctx, files: store }, id);
    const archived = await archivePattern(ctx, id);

    expect(deleted).toEqual({ ok: false, error: "in-history" });
    expect(archived).toEqual({ ok: true, value: undefined });
    expect(await getPattern(ctx, id)).toMatchObject({
      archived: true,
      links: [{ label: "Video" }, { label: "" }],
    });
  });

  test("an archived one can be restored", async ({ ctx }) => {
    const id = await addBunny(ctx);
    await archivePattern(ctx, id);

    const result = await restorePattern(ctx, id);

    expect(result).toEqual({ ok: true, value: undefined });
    expect(await getPattern(ctx, id)).toMatchObject({
      archived: false,
    });
  });

  test("another workspace's can't be deleted or archived", async ({ ctx }) => {
    const other = await createWorkspace();
    const theirs = await addBunny(other);

    expect(await deletePattern({ ...ctx, files: store }, theirs)).toEqual({
      ok: false,
      error: "not-found",
    });
    expect(await archivePattern(ctx, theirs)).toEqual({
      ok: false,
      error: "not-found",
    });
    expect(await getPattern(other, theirs)).toMatchObject({
      archived: false,
    });
  });
});
