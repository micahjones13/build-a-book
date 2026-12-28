import OpenAI from "openai";
import { expect, test } from "vitest";
import { OpenAIIllustrator } from "@/lib/ai/openai-illustrator";

test("sends references as JSON, opts out of storage, and adds up the cost", async () => {
  let sent: { url: string; type: string | null; body: Record<string, unknown> } | undefined;
  const client = new OpenAI({
    apiKey: "test",
    fetch: async (url, init) => {
      sent = { url: String(url), type: new Headers(init?.headers).get("content-type"), body: JSON.parse(String(init?.body)) };
      return Response.json({
        created: 0,
        data: [{ b64_json: Buffer.from("png").toString("base64") }],
        usage: { input_tokens: 300, output_tokens: 1000, total_tokens: 1300, input_tokens_details: { text_tokens: 100, image_tokens: 200 } },
      });
    },
  });
  const who = { name: "Bun", type: "toy" as const };
  const drawing = await new OpenAIIllustrator(client).drawScene("Bun naps.", [{ who, sheet: Buffer.from("a") }, { who, sheet: Buffer.from("b") }]);

  expect(sent?.url).toMatch(/\/images\/edits$/);
  expect(sent?.type).toContain("application/json");
  expect(sent?.body.store).toBe(false);
  expect(sent?.body.images).toHaveLength(2);
  expect(drawing.png.toString()).toBe("png");
  expect(drawing.costMicros).toBe(100 * 5 + 200 * 8 + 1000 * 30);
});
