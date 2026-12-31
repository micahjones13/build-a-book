/**
 * Phase 0: does an uploaded photo survive as a consistent storybook character?
 *
 *   npm run try:images -- <photo> <name> <child|toy|pet|other> [<photo> <name> <type> ...]
 *
 * Draws one sheet per photo, three scenes, and one scene again at print size.
 * This spends real money (well under a dollar) and sends the photos to OpenAI.
 */
import { mkdir, readFile, writeFile } from "node:fs/promises";
import path from "node:path";
import sharp from "sharp";
import { nameless } from "@/lib/ai/nameless";
import { OpenAIIllustrator } from "@/lib/ai/openai-illustrator";
import type { CharacterType, Drawing } from "@/lib/ai/types";
import { cleanPhoto } from "@/lib/books/photo";
import { PRINT_PIXELS } from "@/lib/print/format";

const TYPES = ["child", "toy", "pet", "other"];
const args = process.argv.slice(2);
if (args.length === 0 || args.length % 3 || args.length > 12) {
  console.error("Usage: npm run try:images -- <photo> <name> <child|toy|pet|other> [up to 4 characters]");
  process.exit(1);
}
const cast = [];
for (let i = 0; i < args.length; i += 3) {
  const [file, name, type] = args.slice(i, i + 3);
  if (!TYPES.includes(type)) throw new Error(`"${type}" should be one of ${TYPES.join(", ")}`);
  cast.push({ photo: await cleanPhoto(await readFile(file)), who: { name, type: type as CharacterType } });
}

const names = cast.map((c) => c.who.name).join(" and ");
const SCENES = [
  `${names} climb a grassy hill at sunrise, waving hello, seen from the front.`,
  `${names} sail a cardboard-box boat across a sparkling pond, seen from the side, laughing.`,
  `${names} sit by a tiny campfire under the stars, sleepy and cozy, in warm firelight.`,
];

const out = path.resolve(".spike", new Date().toISOString().replace(/[:.]/g, "-"));
await mkdir(out, { recursive: true });
const illustrator = new OpenAIIllustrator();
const cells: string[] = [];
let total = 0;

async function step(label: string, file: string, work: () => Promise<Drawing>) {
  const start = Date.now();
  const drawing = await work();
  await writeFile(path.join(out, file), drawing.png);
  total += drawing.costMicros;
  const caption = `${label}: $${(drawing.costMicros / 1e6).toFixed(4)}, ${((Date.now() - start) / 1000).toFixed(0)}s`;
  console.log(caption);
  cells.push(`<figure><img src="${file}"><figcaption>${caption}</figcaption></figure>`);
  return drawing;
}

const { subjects, hide } = nameless(cast.map((c) => c.who));
const sheets = await Promise.all(cast.map(async ({ photo }, i) => {
  await writeFile(path.join(out, `photo-${i + 1}.jpg`), photo);
  cells.push(`<figure><img src="photo-${i + 1}.jpg"><figcaption>Photo ${i + 1}</figcaption></figure>`);
  const drawing = await step(`Sheet ${i + 1}`, `sheet-${i + 1}.png`, () => illustrator.drawSheet(photo, subjects[i]));
  return { who: subjects[i], sheet: drawing.png };
}));

const [first] = await Promise.all([
  ...SCENES.map((scene, i) => step(`Scene ${i + 1}`, `scene-${i + 1}.png`, () => illustrator.drawScene(hide(scene), sheets))),
  step("Scene 1 at print size", "print-native.png", () => illustrator.drawScene(hide(SCENES[0]), sheets, { size: PRINT_PIXELS })),
]);
await sharp(first.png).resize(PRINT_PIXELS, PRINT_PIXELS, { kernel: "lanczos3" }).toFile(path.join(out, "print-upscaled.png"));
cells.push(`<figure><img src="print-upscaled.png"><figcaption>Scene 1, enlarged to print size (free)</figcaption></figure>`);

await writeFile(path.join(out, "index.html"),
  `<!doctype html><meta charset="utf-8"><title>Likeness test</title><style>body{font:16px system-ui;display:grid;grid-template-columns:repeat(auto-fit,minmax(320px,1fr));gap:16px;margin:24px}img{width:100%}figure{margin:0}</style>${cells.join("")}`);
console.log(`\nTotal: $${(total / 1e6).toFixed(3)}\nOpen ${path.join(out, "index.html")}`);
