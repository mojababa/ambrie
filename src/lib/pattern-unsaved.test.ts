import { describe, expect, test } from "vitest";

import { hasUnsaved, type PatternWriting } from "./pattern-unsaved";

const saved: PatternWriting = {
  overview: "Floppy ears.\r\nBlue eyes.",
  gauge: "",
  abbreviations: "bob – bobble stitch",
  finishing: "Sew on the ears.",
  links: [
    { url: "https://example.com/bunny", label: "Written notes" },
    { url: "https://youtu.be/dQw4w9WgXcQ", label: "" },
  ],
};
const [notes, video] = saved.links;

describe("hasUnsaved", () => {
  test.for<[string, Partial<PatternWriting>]>([
    ["nothing changed", {}],
    ["a text's box isn't on the page yet", { finishing: undefined }],
    [
      "a text box gives its lines without carriage returns",
      { overview: "Floppy ears.\nBlue eyes." },
    ],
    [
      "only blank lines and spaces around a text were added, which aren't kept",
      { gauge: "  \n", finishing: "\nSew on the ears. \n" },
    ],
    [
      "a blank row was added to the links, which isn't kept",
      { links: [notes, { url: " ", label: "" }, video] },
    ],
    [
      "a link's address is typed shorter than it's kept",
      {
        links: [{ url: "example.com/bunny", label: " Written notes " }, video],
      },
    ],
  ])("is false when %s", ([, typed]) => {
    expect(hasUnsaved({ ...saved, ...typed }, saved)).toBe(false);
  });

  test.for<[string, Partial<PatternWriting>]>([
    ["the notes changed", { overview: "Floppy ears." }],
    ["a gauge was typed", { gauge: "22 sc = 10 cm" }],
    ["the abbreviations were cleared", { abbreviations: "" }],
    ["the finishing changed", { finishing: "Sew on the tail." }],
    ["the first line was indented", { finishing: "  Sew on the ears." }],
    [
      "a link was added",
      { links: [notes, video, { url: "example.com", label: "" }] },
    ],
    [
      "a link has only a label, which is refused",
      { links: [notes, video, { url: "", label: "Video" }] },
    ],
    [
      "a link's address isn't one, which is refused",
      { links: [notes, { url: "nope", label: "" }] },
    ],
    [
      "a link's label changed",
      { links: [{ ...notes, label: "Notes" }, video] },
    ],
    ["a link was removed", { links: [notes] }],
    ["the links were reordered", { links: [video, notes] }],
  ])("is true when %s", ([, typed]) => {
    expect(hasUnsaved({ ...saved, ...typed }, saved)).toBe(true);
  });
});
