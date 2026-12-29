import "server-only";
import { env } from "@/lib/env";
import { ClaudeStoryteller } from "./claude";
import { FakeStoryteller } from "./fake";
import type { RecordCost, SafetyChecker, StoryWriter } from "./types";

export function storyteller(record: RecordCost): StoryWriter & SafetyChecker {
  return env.AI_MODE === "fake" ? new FakeStoryteller() : new ClaudeStoryteller(record);
}
