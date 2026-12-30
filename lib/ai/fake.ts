import sharp from "sharp";
import { SCENE_COUNT } from "@/lib/books/options";
import type { Drawing, Illustrator, SafetyChecker, Story, StoryRequest, StoryWriter } from "./types";

/** Canned answers for development and tests. Free, instant and predictable. */
export class FakeStoryteller implements StoryWriter, SafetyChecker {
  async write({ cast, theme }: StoryRequest): Promise<Story> {
    const everyone = cast.map((_, i) => i);
    const names = cast.map((c) => c.name).join(" and ");
    return {
      title: `${cast[0].name}'s Big Day`,
      cover: { brief: `${names} wave hello. Theme: ${theme}.`, cast: everyone },
      scenes: Array.from({ length: SCENE_COUNT }, (_, i) => ({
        text: `Page ${i + 1}. ${names} took one more step together.`,
        brief: `${names} on step ${i + 1} of their walk.`,
        cast: everyone,
      })),
    };
  }

  async reviseStory(_: StoryRequest, story: Story, change: string): Promise<Story> {
    return { ...story, scenes: story.scenes.map((s) => ({ ...s, text: `${s.text} (${change})` })) };
  }

  async revisePage(_: StoryRequest, story: Story, page: number, change: string) {
    const scene = story.scenes[page - 1];
    return { ...scene, text: `${scene.text} (${change})`, brief: `Revised: ${change}` };
  }

  async describePictures(_: StoryRequest, story: Story, pages: number[]) {
    return new Map(pages.map((p) => [p, { brief: `Shows: ${story.scenes[p - 1].text}`, cast: story.scenes[p - 1].cast }]));
  }

  async isSuitable(text: string) {
    return !text.includes("UNSUITABLE");
  }
}

/** Draws a colored circle instead of calling an image service. */
export class FakeIllustrator implements Illustrator {
  drawSheet = async () => this.draw();
  drawScene = async () => this.draw();

  private async draw(): Promise<Drawing> {
    const hue = Math.floor(Math.random() * 360);
    const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="1024" height="1024"><rect width="1024" height="1024" fill="hsl(${hue} 70% 85%)"/><circle cx="512" cy="512" r="280" fill="hsl(${hue} 60% 50%)"/></svg>`;
    return { png: await sharp(Buffer.from(svg)).png().toBuffer(), model: "fake", costMicros: 0 };
  }
}
