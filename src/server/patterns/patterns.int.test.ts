import { describe, expect } from "vitest";

import { createWorkspace, test } from "@tests/integration/fixtures";
import { createTestFileStore } from "@tests/integration/file-store";

import type { WorkspaceContext } from "@/server/context";
import { createOffer } from "@/server/offers/offers";

import {
  archivePattern,
  createPattern,
  deletePattern,
  getPattern,
  restorePattern,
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
  test("keeps its details, overview and links in order", async ({ ctx }) => {
    const created = await createPattern(ctx, bunny);
    if (!created.ok) throw new Error(created.error);

    expect(await getPattern(ctx, created.value.id)).toMatchObject({
      name: "Sleepy bunny",
      difficulty: "easy",
      estimatedHours: 6.5,
      overview: "A floppy-eared bunny, 20 cm tall.\nGauge: 6 sc = 2 cm.",
      archived: false,
      links: [
        { url: "https://www.youtube.com/watch?v=dQw4w9WgXcQ", label: "Video" },
        { url: "https://example.com/bunny", label: "" },
      ],
    });
  });

  test("needs only a name", async ({ ctx }) => {
    const created = await createPattern(ctx, {
      name: "  Granny square  ",
      difficulty: "",
      estimatedHours: " ",
      overview: "",
      links: [],
    });
    if (!created.ok) throw new Error(created.error);

    expect(await getPattern(ctx, created.value.id)).toMatchObject({
      name: "Granny square",
      difficulty: null,
      estimatedHours: null,
      overview: "",
      links: [],
    });
  });

  test("reads hours as typed in the user's language", async ({ ctx }) => {
    const created = await createPattern(ctx, {
      ...bunny,
      estimatedHours: "2,5",
      typedIn: "sr-Latn",
    });
    if (!created.ok) throw new Error(created.error);

    expect(await getPattern(ctx, created.value.id)).toMatchObject({
      estimatedHours: 2.5,
    });
  });

  test("keeps a link typed without https:// as a web address", async ({
    ctx,
  }) => {
    const created = await createPattern(ctx, {
      ...bunny,
      links: [{ url: "youtu.be/dQw4w9WgXcQ", label: " Part 1 " }],
    });
    if (!created.ok) throw new Error(created.error);

    expect(await getPattern(ctx, created.value.id)).toMatchObject({
      links: [{ url: "https://youtu.be/dQw4w9WgXcQ", label: "Part 1" }],
    });
  });

  test.for([
    ["without a name", { name: " " }, { name: "name-required" }],
    [
      "taking no time",
      { estimatedHours: "0" },
      { estimatedHours: "invalid-hours" },
    ],
    [
      "taking a time that isn't a number",
      { estimatedHours: "a day" },
      { estimatedHours: "invalid-hours" },
    ],
    [
      "with a link that isn't a web address",
      { links: [{ url: "javascript:alert(1)", label: "" }] },
      { "linkUrl.0": "invalid-link" },
    ],
  ] as const)("refuses one %s", async ([, change, fieldErrors], { ctx }) => {
    expect(await createPattern(ctx, { ...bunny, ...change })).toEqual({
      ok: false,
      fieldErrors,
    });
  });

  test("refuses an unknown difficulty for the whole form", async ({ ctx }) => {
    expect(await createPattern(ctx, { ...bunny, difficulty: "hard" })).toEqual({
      ok: false,
      error: "invalid-difficulty",
    });
  });

  test("refuses every wrong input at once, each link by its place", async ({
    ctx,
  }) => {
    expect(
      await createPattern(ctx, {
        ...bunny,
        name: "",
        difficulty: "hard",
        estimatedHours: "six",
        links: [
          { url: "https://example.com/bunny", label: "Notes" },
          { url: "", label: "Video" },
          { url: "not a link", label: "" },
        ],
      }),
    ).toEqual({
      ok: false,
      error: "invalid-difficulty",
      fieldErrors: {
        name: "name-required",
        estimatedHours: "invalid-hours",
        "linkUrl.1": "link-required",
        "linkUrl.2": "invalid-link",
      },
    });
  });
});

/** The bunny added to the workspace of `ctx`: its id. */
async function addBunny(ctx: WorkspaceContext) {
  const created = await createPattern(ctx, bunny);
  if (!created.ok) throw new Error(created.error);
  return created.value.id;
}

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
      estimatedHours: "",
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
  test("a new pattern has none but its notes", async ({ ctx }) => {
    const id = await addBunny(ctx);

    expect(await getPattern(ctx, id)).toMatchObject({
      gauge: "",
      abbreviations: "",
      finishing: "",
    });
  });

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

// A pattern that history (a project or offer) refers to can only be
// archived; the rest can be deleted.
describe("archiving and deleting a pattern", () => {
  test("one no history refers to is deleted with its links", async ({
    ctx,
  }) => {
    const created = await createPattern(ctx, bunny);
    if (!created.ok) throw new Error(created.error);

    const result = await deletePattern(
      { ...ctx, files: store },
      created.value.id,
    );

    expect(result).toEqual({ ok: true, value: undefined });
    expect(await getPattern(ctx, created.value.id)).toBeUndefined();
  });

  test("one history refers to can't be deleted, only archived", async ({
    ctx,
  }) => {
    const created = await createPattern(ctx, bunny);
    if (!created.ok) throw new Error(created.error);
    await createOffer(ctx, {
      name: "Sleepy bunny",
      description: "",
      patternId: created.value.id,
      listedPrice: "",
      hourlyRate: "",
      estimatedHours: "",
    });

    const deleted = await deletePattern(
      { ...ctx, files: store },
      created.value.id,
    );
    const archived = await archivePattern(ctx, created.value.id);

    expect(deleted).toEqual({ ok: false, error: "in-history" });
    expect(archived).toEqual({ ok: true, value: undefined });
    expect(await getPattern(ctx, created.value.id)).toMatchObject({
      archived: true,
      links: [{ label: "Video" }, { label: "" }],
    });
  });

  test("an archived one can be restored", async ({ ctx }) => {
    const created = await createPattern(ctx, bunny);
    if (!created.ok) throw new Error(created.error);
    await archivePattern(ctx, created.value.id);

    const result = await restorePattern(ctx, created.value.id);

    expect(result).toEqual({ ok: true, value: undefined });
    expect(await getPattern(ctx, created.value.id)).toMatchObject({
      archived: false,
    });
  });

  test("another workspace's can't be deleted or archived", async ({ ctx }) => {
    const other = await createWorkspace();
    const theirs = await createPattern(other, bunny);
    if (!theirs.ok) throw new Error(theirs.error);

    expect(
      await deletePattern({ ...ctx, files: store }, theirs.value.id),
    ).toEqual({
      ok: false,
      error: "not-found",
    });
    expect(await archivePattern(ctx, theirs.value.id)).toEqual({
      ok: false,
      error: "not-found",
    });
    expect(await getPattern(other, theirs.value.id)).toMatchObject({
      archived: false,
    });
  });
});
