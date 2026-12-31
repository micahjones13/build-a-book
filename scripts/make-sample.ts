/**
 * Draws the public sample book with the same code that draws real ones.
 * Costs about $1. Finished pictures are kept in .spike/sample, so running it
 * again only draws what is missing; delete one there to redraw it.
 */
import { existsSync } from "node:fs";
import { mkdir, readFile, writeFile } from "node:fs/promises";
import OpenAI from "openai";
import sharp from "sharp";
import { nameless } from "@/lib/ai/nameless";
import { IMAGE_MODEL, OpenAIIllustrator } from "@/lib/ai/openai-illustrator";
import { ART_STYLE } from "@/lib/ai/prompts";
import type { CastMember } from "@/lib/ai/types";
import { SAMPLE } from "@/lib/sample";

const LIMIT_USD = 1.5;
const work = ".spike/sample";
const out = "public/sample";
await Promise.all([mkdir(work, { recursive: true }), mkdir(out, { recursive: true })]);

const illustrator = new OpenAIIllustrator();
const openai = new OpenAI({ timeout: 240_000, maxRetries: 0 });
let spent = 0;

async function once(name: string, draw: () => Promise<{ png: Buffer; costMicros: number }>) {
  const file = `${work}/${name}.png`;
  if (existsSync(file)) return readFile(file);
  // Four run at a time, so stop early enough to cover the ones in flight.
  if (spent > LIMIT_USD - 0.3) throw new Error("Stopped at the spending limit");
  const { png, costMicros } = await draw();
  spent += costMicros / 1e6;
  await writeFile(file, png);
  console.log(`${name}, $${spent.toFixed(2)} so far`);
  return png;
}

/** Stand-ins for the photos a parent would upload. */
async function standIn(who: CastMember) {
  const prompt = who.type === "child"
    ? `Full-body portrait of an invented storybook child, fully clothed, plain background: ${who.note}. Style: ${ART_STYLE}`
    : `A casual phone photo of a well-loved handmade toy sitting on a wooden floor in daylight: ${who.note}. No people.`;
  const result = await openai.images.generate({ model: IMAGE_MODEL, prompt, size: "1024x1024", quality: "medium", output_format: "png" });
  return { png: Buffer.from(result.data![0].b64_json!, "base64"), costMicros: (result.usage?.output_tokens ?? 0) * 30 + (result.usage?.input_tokens ?? 0) * 5 };
}

const { subjects, hide } = nameless([...SAMPLE.cast]);
const cast = await Promise.all(SAMPLE.cast.map(async (who, i) => {
  const photo = await once(`photo-${who.name}`, () => standIn(who));
  const jpeg = await sharp(photo).jpeg().toBuffer();
  return { who: subjects[i], sheet: await once(`sheet-${who.name}`, () => illustrator.drawSheet(jpeg, subjects[i])) };
}));

const scenes = [SAMPLE.cover, ...SAMPLE.pages].map((scene, number) => ({ ...scene, number }));
let failed = 0;
async function worker() {
  for (let scene = scenes.shift(); scene; scene = scenes.shift()) {
    const { number, brief, cast: who } = scene;
    await once(`page-${number}`, () => illustrator.drawScene(hide(brief), who.map((i) => cast[i])))
      .catch((error) => { failed++; console.error(`page-${number} failed: ${error.message}`); });
  }
}
await Promise.all([1, 2, 3, 4].map(worker));

for (const name of ["photo-Pickle", "sheet-Pickle", ...Array.from({ length: SAMPLE.pages.length + 1 }, (_, i) => `page-${i}`)]) {
  const file = `${work}/${name}.png`;
  if (existsSync(file)) await sharp(file).resize(1000).webp({ quality: 82 }).toFile(`${out}/${name.toLowerCase()}.webp`);
}
// The picture shown when someone shares a link.
if (existsSync(`${work}/page-0.png`)) await sharp(`${work}/page-0.png`).resize(1200, 630, { position: "top" }).jpeg({ quality: 85 }).toFile("app/opengraph-image.jpg");
console.log(failed ? `${failed} failed. Run again to retry them.` : `Done. Spent $${spent.toFixed(2)}.`);
