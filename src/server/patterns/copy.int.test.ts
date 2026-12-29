import { describe, expect } from "vitest";

import { createTestFileStore } from "@tests/integration/file-store";
import { createWorkspace, test as base } from "@tests/integration/fixtures";
import { addVariant, createItem } from "@tests/integration/inventory";
import { patternWith } from "@tests/integration/patterns";

import { fileDownloadUrl, type StorageContext } from "@/server/files/files";
import { archiveCategory, createCategory } from "@/server/inventory/categories";
import { archiveItem } from "@/server/inventory/items";
import { archiveVariant } from "@/server/inventory/variants";
import { createOffer, getOffer } from "@/server/offers/offers";
import {
  createProject,
  getProject,
  getProjectsMadeFrom,
} from "@/server/projects/projects";

import {
  attachUpload,
  getAttachments,
  prepareAttachmentUpload,
  removeAttachment,
  setCover,
} from "./attachments";
import { browsePatterns } from "./browse";
import { copyPattern } from "./copy";
import {
  addPart,
  addRow,
  deleteRow,
  getInstructions,
  movePart,
} from "./instructions";
import {
  addMaterialSlot,
  deleteMaterialSlot,
  getMaterialSlots,
  moveMaterialSlot,
} from "./materials";
import {
  archivePattern,
  deletePattern,
  getPattern,
  updatePatternLinks,
  updatePatternTexts,
} from "./patterns";

const { store, put, get } = createTestFileStore();

const test = base.extend<{ ctx: StorageContext }>({
  ctx: async ({}, provide) => {
    await provide({ ...(await createWorkspace()), files: store });
  },
});

/** Unwraps a result a test expects to succeed. */
function value<T>(
  result: { ok: true; value: T } | { ok: false; error?: string },
) {
  if (!result.ok) throw new Error(result.error);
  return result.value;
}

/** Copies the pattern for a maker who reads English: the copy's id. */
const copyOf = async (ctx: StorageContext, id: string) =>
  value(await copyPattern(ctx, { id, locale: "en" })).id;

/**
 * A tested pattern with something in every section, put in another order
 * than it was added in, and what its requirements refer to.
 */
async function bunnyPattern(ctx: StorageContext) {
  const id = await patternWith(ctx, {
    name: "Sleepy bunny",
    difficulty: "easy",
    estimatedHours: "6.5",
    links: [
      { url: "https://example.com/video", label: "Video" },
      { url: "https://example.com/bunny", label: "" },
    ],
    tested: true,
  });
  value(
    await updatePatternTexts(ctx, {
      id,
      overview: "Soft and round",
      gauge: "22 sc = 10 cm",
      abbreviations: "bob – 5 dc together",
      finishing: "Sew on the ears.",
    }),
  );

  const arm = value(
    await addPart(ctx, { patternId: id, name: "Arm", repeatCount: "2" }),
  );
  const head = value(
    await addPart(ctx, { patternId: id, name: "Head", repeatCount: "" }),
  );
  value(await movePart(ctx, { id: head.id, to: 1 }));
  const rows = [
    [head.id, "6 sc in MR", "6", ""],
    [head.id, "inc x6", "12", "Mark the first stitch"],
    [arm.id, "5 sc in MR", "", ""],
  ];
  for (const [partId, instruction, stitchCount, note] of rows) {
    value(await addRow(ctx, { partId, instruction, stitchCount, note }));
  }

  const yarn = value(await createCategory(ctx, { name: "Yarn", fields: [] }));
  const cotton = value(
    await createItem(ctx, {
      categoryId: yarn.id,
      name: "Cotton DK",
      color: "#ffffff",
      unit: "skein",
    }),
  );
  const rose = value(
    await addVariant(ctx, {
      itemId: cotton.id,
      name: "Rose",
      color: "#d58f9c",
    }),
  );
  const slot = { patternId: id, categoryId: yarn.id, unit: "gram" };
  value(
    await addMaterialSlot(ctx, {
      ...slot,
      label: "Stuffing yarn",
      description: "",
      quantity: "20.5",
      suggestedItemId: "",
      suggestedVariantId: "",
    }),
  );
  const main = value(
    await addMaterialSlot(ctx, {
      ...slot,
      label: "Colour A – main",
      description: "DK cotton",
      quantity: "100",
      suggestedItemId: cotton.id,
      suggestedVariantId: rose.id,
    }),
  );
  value(await moveMaterialSlot(ctx, { id: main.id, to: 1 }));
  return { id, yarnId: yarn.id, cottonId: cotton.id, roseId: rose.id };
}

/** Attaches a file named `name` to the pattern as the browser does: its id. */
async function attach(ctx: StorageContext, patternId: string, name: string) {
  const body = `bytes of ${name}`;
  const prepared = value(
    await prepareAttachmentUpload(ctx, patternId, {
      name,
      contentType: name.endsWith(".pdf") ? "application/pdf" : "image/png",
      size: body.length,
    }),
  );
  await put(prepared, body);
  return value(await attachUpload(ctx, patternId, { key: prepared.key, name }))
    .id;
}

/** A pattern with files, whose cover isn't its first picture. */
async function patternWithFiles(ctx: StorageContext) {
  const id = await patternWith(ctx, { name: "Sleepy bunny" });
  const names = ["Front.png", "Chart.pdf", "Back.png", "Ears.pdf", "Side.png"];
  const files: string[] = [];
  for (const name of names) files.push(await attach(ctx, id, name));
  value(await setCover(ctx, files[2]));
  return { id, files };
}

/** The pattern's files in order, each with what a download of it gives. */
async function filesOf(ctx: StorageContext, id: string) {
  const member = { ...ctx, userId: crypto.randomUUID() };
  return Promise.all(
    (await getAttachments(ctx, id)).map(async (file) => {
      const url = await fileDownloadUrl(member, file.id, { download: false });
      const body = await (await get(url!)).text();
      return `${file.name}${file.cover ? " (cover)" : ""}: ${body}`;
    }),
  );
}

const allFiles = [
  "Front.png: bytes of Front.png",
  "Chart.pdf: bytes of Chart.pdf",
  "Back.png (cover): bytes of Back.png",
  "Ears.pdf: bytes of Ears.pdf",
  "Side.png: bytes of Side.png",
];

/** The names of all the workspace's patterns that aren't tested. */
const inTheMaking = async (ctx: StorageContext) =>
  (await browsePatterns(ctx, { view: "making" })).map(({ name }) => name);

/** All that is written in the pattern, as its page reads it, in order. */
async function written(ctx: StorageContext, id: string) {
  const { links, ...pattern } = (await getPattern(ctx, id))!;
  return {
    ...pattern,
    links: links.map(({ url, label }) => `${label}: ${url}`),
    parts: (await getInstructions(ctx, id)).map(
      ({ name, repeatCount, rows }) => ({
        name,
        repeatCount,
        rows: rows.map(
          (row) =>
            `${row.number}. ${row.instruction} (${row.stitchCount}) ${row.note}`,
        ),
      }),
    ),
    slots: (await getMaterialSlots(ctx, id)).map((slot) => ({
      label: slot.label,
      description: slot.description,
      amount: `${slot.quantity} ${slot.unit}`,
      category: slot.category,
      item: slot.suggestedItem,
      variant: slot.suggestedVariant,
    })),
  };
}

describe("copying a pattern", () => {
  test("gives a second one, not tested, with all that's written in it in order", async ({
    ctx,
  }) => {
    const { id, yarnId, cottonId, roseId } = await bunnyPattern(ctx);

    const copy = await copyOf(ctx, id);

    expect(copy).not.toBe(id);
    const category = { id: yarnId, name: "Yarn", archived: false };
    expect(await written(ctx, copy)).toEqual({
      id: copy,
      name: "Sleepy bunny (copy)",
      difficulty: "easy",
      estimatedHours: 6.5,
      overview: "Soft and round",
      gauge: "22 sc = 10 cm",
      abbreviations: "bob – 5 dc together",
      finishing: "Sew on the ears.",
      tested: false,
      archived: false,
      links: [
        "Video: https://example.com/video",
        ": https://example.com/bunny",
      ],
      parts: [
        {
          name: "Head",
          repeatCount: 1,
          rows: ["1. 6 sc in MR (6) ", "2. inc x6 (12) Mark the first stitch"],
        },
        { name: "Arm", repeatCount: 2, rows: ["1. 5 sc in MR (null) "] },
      ],
      slots: [
        {
          label: "Colour A – main",
          description: "DK cotton",
          amount: "100 gram",
          category,
          item: { id: cottonId, name: "Cotton DK", archived: false },
          variant: { id: roseId, name: "Rose", archived: false },
        },
        {
          label: "Stuffing yarn",
          description: "",
          amount: "20.5 gram",
          category,
          item: null,
          variant: null,
        },
      ],
    });
  });

  test("shares nothing written with the original", async ({ ctx }) => {
    const { id } = await bunnyPattern(ctx);
    const before = await written(ctx, id);
    const copy = await copyOf(ctx, id);
    const [head] = await getInstructions(ctx, copy);
    const [slot] = await getMaterialSlots(ctx, copy);

    value(await updatePatternTexts(ctx, { id: copy, gauge: "20 sc = 10 cm" }));
    value(await updatePatternLinks(ctx, { id: copy, links: [] }));
    value(await deleteRow(ctx, head.rows[0].id));
    value(await deleteMaterialSlot(ctx, slot.id));
    expect(await written(ctx, id)).toEqual(before);

    const changed = await written(ctx, copy);
    value(await deletePattern(ctx, id));
    expect(await written(ctx, copy)).toEqual(changed);
  });

  test("says it's a copy in the maker's language", async ({ ctx }) => {
    const id = await patternWith(ctx, { name: "Pospani zeka" });

    const copy = value(await copyPattern(ctx, { id, locale: "sr-Latn" })).id;

    expect((await getPattern(ctx, copy))?.name).toBe("Pospani zeka (kopija)");
  });

  test("keeps what its requirements suggest, also when that's archived", async ({
    ctx,
  }) => {
    const { id, yarnId, cottonId, roseId } = await bunnyPattern(ctx);
    value(await archiveVariant(ctx, roseId));
    value(await archiveItem(ctx, cottonId));
    value(await archiveCategory(ctx, yarnId));

    const [slot] = await getMaterialSlots(ctx, await copyOf(ctx, id));

    expect(slot).toMatchObject({
      category: { id: yarnId, archived: true },
      suggestedItem: { id: cottonId, archived: true },
      suggestedVariant: { id: roseId, archived: true },
    });
  });

  test("leaves its projects and offers with the original", async ({ ctx }) => {
    const id = await patternWith(ctx, { name: "Sleepy bunny" });
    const project = value(
      await createProject(ctx, {
        name: "Bunny for Mila",
        patternId: id,
        clientName: "",
        dueDate: "",
        agreedPrice: "",
        notes: "",
      }),
    );
    const offer = value(
      await createOffer(ctx, {
        name: "Bunny",
        description: "",
        patternId: id,
        listedPrice: "",
        hourlyRate: "",
        estimatedHours: "",
      }),
    );

    const copy = await copyOf(ctx, id);

    expect(await getProjectsMadeFrom(ctx, copy)).toEqual([]);
    expect((await getProject(ctx, project.id))?.pattern?.id).toBe(id);
    expect((await getOffer(ctx, offer.id))?.pattern?.id).toBe(id);
    // Nothing holds on to the copy, so it can be deleted.
    expect(await deletePattern(ctx, copy)).toEqual({ ok: true });
  });

  test("of an archived one gives an active copy", async ({ ctx }) => {
    const id = await patternWith(ctx, { name: "Sleepy bunny" });
    value(await archivePattern(ctx, id));

    const copy = await copyOf(ctx, id);

    expect((await getPattern(ctx, copy))?.archived).toBe(false);
    expect((await getPattern(ctx, id))?.archived).toBe(true);
  });

  test("of another workspace, or that isn't there, isn't found", async ({
    ctx,
  }) => {
    const other = { ...(await createWorkspace()), files: store };
    const { id: theirs } = await patternWithFiles(other);

    for (const id of [theirs, crypto.randomUUID(), "bunny"]) {
      expect(await copyPattern(ctx, { id, locale: "en" })).toEqual({
        ok: false,
        error: "not-found",
      });
    }
    expect(await inTheMaking(ctx)).toEqual([]);
    expect(await inTheMaking(other)).toEqual(["Sleepy bunny"]);
  });
});

describe("the files of a copied pattern", () => {
  test("are copied in order, with the cover", async ({ ctx }) => {
    const { id } = await patternWithFiles(ctx);

    const copy = await copyOf(ctx, id);

    expect(await filesOf(ctx, copy)).toEqual(allFiles);
    // One added later comes after them, and a copy of the copy is the same.
    await attach(ctx, copy, "Later.pdf");
    expect(await filesOf(ctx, await copyOf(ctx, copy))).toEqual([
      ...allFiles,
      "Later.pdf: bytes of Later.pdf",
    ]);
    expect(await filesOf(ctx, id)).toEqual(allFiles);
  });

  test("stay with the copy when the original changes or goes", async ({
    ctx,
  }) => {
    const { id, files } = await patternWithFiles(ctx);
    const copy = await copyOf(ctx, id);

    value(await removeAttachment(ctx, files[2]));
    expect(await filesOf(ctx, copy)).toEqual(allFiles);
    value(await deletePattern(ctx, id));
    expect(await filesOf(ctx, copy)).toEqual(allFiles);
  });

  test("stay with the original when the copy changes or goes", async ({
    ctx,
  }) => {
    const { id } = await patternWithFiles(ctx);
    const copy = await copyOf(ctx, id);

    value(await removeAttachment(ctx, (await getAttachments(ctx, copy))[2].id));
    expect(await filesOf(ctx, id)).toEqual(allFiles);
    value(await deletePattern(ctx, copy));
    expect(await filesOf(ctx, id)).toEqual(allFiles);
  });
});

describe("a copy that fails", () => {
  /** `ctx` with storage that lists the keys it is asked to copy to. */
  function watched(ctx: StorageContext) {
    const keys: string[] = [];
    const copy: StorageContext["files"]["copy"] = (from, to) => {
      keys.push(to);
      return store.copy(from, to);
    };
    return { keys, ctx: { ...ctx, files: { ...store, copy } } };
  }

  async function expectNothingLeft(ctx: StorageContext, keys: string[]) {
    expect(await inTheMaking(ctx)).toEqual(["Sleepy bunny"]);
    const stored = await Promise.all(keys.map((key) => store.stat(key)));
    expect(stored.filter(Boolean)).toEqual([]);
  }

  test("over a file leaves no pattern and no stored files", async ({ ctx }) => {
    const { id } = await patternWithFiles(ctx);
    const { keys, ctx: watching } = watched(ctx);
    const files = {
      ...watching.files,
      // Storage can fail to answer after it has made the copy.
      async copy(from: string, to: string) {
        await watching.files.copy(from, to);
        if (keys.length === 3) throw new Error("Storage is down");
      },
    };

    await expect(
      copyPattern({ ...ctx, files }, { id, locale: "en" }),
    ).rejects.toThrow("Storage is down");

    expect(keys).toHaveLength(3);
    await expectNothingLeft(ctx, keys);
    expect(await filesOf(ctx, id)).toEqual(allFiles);
  });

  test("as it's saved leaves no pattern and no stored files", async ({
    ctx,
  }) => {
    const { id } = await patternWithFiles(ctx);
    const { keys, ctx: watching } = watched(ctx);
    const db = Object.create(ctx.db) as StorageContext["db"];
    db.transaction = (work, config) =>
      ctx.db.transaction(async (tx) => {
        await work(tx);
        throw new Error("Connection lost");
      }, config);

    await expect(
      copyPattern({ ...watching, db }, { id, locale: "en" }),
    ).rejects.toThrow("Connection lost");

    expect(keys).toHaveLength(5);
    await expectNothingLeft(ctx, keys);
    expect(await filesOf(ctx, id)).toEqual(allFiles);
  });
});
