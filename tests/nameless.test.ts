import { expect, test } from "vitest";
import { nameless } from "@/lib/ai/nameless";
import type { CastMember } from "@/lib/ai/types";

const child = (name: string, note?: string): CastMember => ({ name, type: "child", note });
const toy = (name: string): CastMember => ({ name, type: "toy" });

test("swaps names for labels, wherever they appear", () => {
  const { subjects, hide } = nameless([child("Nora", "nora has curly hair"), toy("Pickle")]);
  expect(subjects).toEqual([
    { label: "the child", type: "child", note: "the child has curly hair" },
    { label: "the toy", type: "toy", note: undefined },
  ]);
  expect(hide("Nora hugs Pickle in Nora’s room. NORA laughs.")).toBe("the child hugs the toy in the child's room. the child laughs.");
  expect(hide("Honora waves.")).toBe("Honora waves.");
});

test("tells apart characters of the same kind", () => {
  const { hide } = nameless([child("Ana"), toy("Bun"), child("Ana Lucia")]);
  expect(hide("Ana Lucia chases Ana and Bun.")).toBe("the second child chases the first child and the toy.");
});

test("catches parts of a longer name, and names shared by two people", () => {
  const { hide } = nameless([child("Nora Jones"), child("Sam Jones"), toy("The Great Bun")]);
  expect(hide("Nora and Sam reach the Jones house. The moon rises over Bun.")).toBe("the first child and the second child reach the family house. The moon rises over the toy.");
});

test("everyday words survive in descriptions, but lowercase names in the parent's own words do not", () => {
  const { hide } = nameless([child("Rose"), toy("Bear")]);
  expect(hide("Rose picks a rose beside a bear.")).toBe("the child picks a rose beside a bear.");
  expect(hide("make rose smile at the bear", { typed: true })).toBe("make the child smile at the toy");
});

test("handles accents, symbols, labels used as names, and an empty cast", () => {
  expect(nameless([child("Zoë")]).hide("Zoe\u0308 jumps.")).toBe("the child jumps.");
  expect(nameless([toy("Mr. B (old)")]).hide("Mr. B (old) naps.")).toBe("the toy naps.");
  expect(nameless([toy("Child"), child("Max")]).hide("Max holds Child.")).toBe("the child holds the toy.");
  expect(nameless([]).hide("A quiet hill.")).toBe("A quiet hill.");
});
