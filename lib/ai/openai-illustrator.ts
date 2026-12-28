import OpenAI from "openai";
import { scenePrompt, sheetPrompt } from "./prompts";
import type { DrawOptions, Drawing, Illustrator } from "./types";

export const IMAGE_MODEL = "gpt-image-2.6-sunburst";

// Dollars per million tokens, which equals millionths of a dollar per token.
// https://developers.openai.com/api/docs/pricing (checked December 2026)
const RATES = { text: 5, imageIn: 8, imageOut: 30 };

const dataUrl = (image: Buffer, type: "jpeg" | "png") => `data:image/${type};base64,${image.toString("base64")}`;

export class OpenAIIllustrator implements Illustrator {
  constructor(private client = new OpenAI({ timeout: 280_000, maxRetries: 2 })) {}

  drawSheet: Illustrator["drawSheet"] = (photo, who, options) =>
    this.draw(sheetPrompt(who), [dataUrl(photo, "jpeg")], options);

  drawScene: Illustrator["drawScene"] = (brief, cast, options) =>
    this.draw(scenePrompt(brief, cast.map((c) => c.who)), cast.map((c) => dataUrl(c.sheet, "png")), options);

  private async draw(
    prompt: string,
    references: string[],
    { size = 1024, quality = "medium", safetyId }: DrawOptions = {},
  ): Promise<Drawing> {
    const result = await this.client.images.edit({
      model: IMAGE_MODEL,
      prompt,
      images: references.map((image_url) => ({ image_url })),
      size: `${size}x${size}`,
      quality,
      output_format: "png",
      // This model can keep edits, including the input photos, for 30 days
      // by default. These may be photos of children, so opt out.
      store: false,
      safety_identifier: safetyId,
    });

    const image = result.data?.[0]?.b64_json;
    if (!image) throw new Error("The image service returned no image");
    const { usage } = result;
    const costMicros = usage
      ? usage.input_tokens_details.text_tokens * RATES.text +
        usage.input_tokens_details.image_tokens * RATES.imageIn +
        usage.output_tokens * RATES.imageOut
      : 0;
    return { png: Buffer.from(image, "base64"), model: IMAGE_MODEL, costMicros };
  }
}
