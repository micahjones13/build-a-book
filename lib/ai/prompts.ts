import type { CastMember } from "./types";

export const ART_STYLE =
  "Hand-painted children's picture book illustration: warm gouache and colored pencil, soft rounded shapes, " +
  "bright cheerful colors, gentle light. Clearly an illustration, never photorealistic.";

const NO_TEXT = "Do not draw any words, letters, numbers, logos or signatures.";

const describe = ({ name, type, note }: CastMember) => `${name} (${type}${note ? `; ${note}` : ""})`;

export function sheetPrompt(who: CastMember) {
  return [
    `Redraw the main subject of this photo as a storybook character: ${describe(who)}.`,
    `Style: ${ART_STYLE}`,
    "Keep what makes them recognizable: face shape, hair, skin tone, coloring, markings and proportions.",
    "Show the same character twice on a plain cream background: full body facing front, and full body from a three-quarter angle.",
    who.type === "child" ? "Dress them in simple, everyday, fully covering clothes." : "",
    "Leave out everyone and everything else in the photo.",
    NO_TEXT,
  ].filter(Boolean).join("\n");
}

export function scenePrompt(brief: string, cast: CastMember[]) {
  return [
    "Illustrate one full-page scene for a children's picture book.",
    `Scene: ${brief}`,
    `Style: ${ART_STYLE}`,
    ...cast.map((who, i) => `Reference image ${i + 1} is ${describe(who)}. Match this character exactly.`),
    "Each character appears once. The references show two angles of one character, not two characters.",
    "Fill the whole square. Keep faces and important details away from the outer edges, which are trimmed in printing.",
    NO_TEXT,
  ].join("\n");
}
