import "server-only";
import { env } from "@/lib/env";
import { ClaudeStoryteller } from "./claude";
import { FakeIllustrator, FakeStoryteller } from "./fake";
import { OpenAIIllustrator } from "./openai-illustrator";
import type { Illustrator, RecordCost, SafetyChecker, StoryWriter } from "./types";

export function storyteller(record: RecordCost): StoryWriter & SafetyChecker {
  return env.AI_MODE === "fake" ? new FakeStoryteller() : new ClaudeStoryteller(record);
}

export function illustrator(): Illustrator {
  return env.AI_MODE === "fake" ? new FakeIllustrator() : new OpenAIIllustrator();
}
