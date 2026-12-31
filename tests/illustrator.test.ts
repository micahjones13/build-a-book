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
  const who = { label: "the toy", type: "toy" as const };
  const drawing = await new OpenAIIllustrator(client).drawScene("Bun naps.", [{ who, sheet: Buffer.from("a") }, { who, sheet: Buffer.from("b") }]);

  expect(sent?.url).toMatch(/\/images\/edits$/);
  expect(sent?.type).toContain("application/json");
  expect(sent?.body.store).toBe(false);
  expect(sent?.body.images).toHaveLength(2);
  expect(drawing.png.toString()).toBe("png");
  expect(drawing.costMicros).toBe(100 * 5 + 200 * 8 + 1000 * 30);
});

test("a revision sends the current picture last, and a refusal gets a friendly message", async () => {
  let images: { image_url: string }[] = [];
  const client = (status: number, body: unknown) => new OpenAI({
    apiKey: "test", maxRetries: 0,
    fetch: async (_, init) => { images = JSON.parse(String(init?.body)).images; return Response.json(body, { status }); },
  });
  const cast = [{ who: { label: "the toy", type: "toy" as const }, sheet: Buffer.from("sheet") }];
  const revision = { image: Buffer.from("current"), change: "bluer sky" };
  const ok = client(200, { created: 0, data: [{ b64_json: "cG5n" }] });
  await new OpenAIIllustrator(ok).drawScene("Bun naps.", cast, { revision });
  expect(images.map((i) => Buffer.from(i.image_url.split(",")[1], "base64").toString())).toEqual(["sheet", "current"]);

  const blocked = client(400, { error: { code: "moderation_blocked", message: "no", type: "image_generation_user_error" } });
  await expect(new OpenAIIllustrator(blocked).drawScene("Bun naps.", cast)).rejects.toThrow("turned this one down");
});
