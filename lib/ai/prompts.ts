import type { Subject } from "./types";

export const ART_STYLE =
  "Hand-painted children's picture book illustration: warm gouache and colored pencil, soft rounded shapes, " +
  "bright cheerful colors, gentle light. Clearly an illustration, never photorealistic.";

const NO_TEXT = "Do not draw any words, letters, numbers, logos or signatures.";

const describe = ({ label, type, note }: Subject) => `${label}${type === "other" ? " (a person or thing)" : ""}${note ? ` (${note})` : ""}`;

export function sheetPrompt(who: Subject, change?: string) {
  return [
    `Redraw the main subject of this photo as a storybook character: ${describe(who)}.`,
    `Style: ${ART_STYLE}`,
    "Keep what makes them recognizable: face shape, hair, skin tone, coloring, markings and proportions.",
    "Show the same character twice on a plain cream background: full body facing front, and full body from a three-quarter angle.",
    who.type === "child" ? "Dress them in simple, everyday, fully covering clothes." : "",
    "Leave out everyone and everything else in the photo.",
    change ? `Reference image 2 is an earlier attempt. Keep what works and make this change: ${change}` : "",
    NO_TEXT,
  ].filter(Boolean).join("\n");
}

export function scenePrompt(brief: string, cast: Subject[], change?: string) {
  return [
    "Illustrate one full-page scene for a children's picture book.",
    `Scene: ${brief}`,
    `Style: ${ART_STYLE}`,
    ...cast.map((who, i) => `Reference image ${i + 1} is ${describe(who)}. Match this character exactly.`),
    change ? `Reference image ${cast.length + 1} is the current version of this picture. Keep it the same except for this change: ${change}` : "",
    cast.length ? "Each character appears once. The references show two angles of one character, not two characters." : "",
    "Fill the whole square. Keep faces and important details away from the outer edges, which are trimmed in printing.",
    NO_TEXT,
  ].filter(Boolean).join("\n");
}
