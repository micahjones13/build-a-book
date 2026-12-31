export type CharacterType = "child" | "toy" | "pet" | "other";
export type Quality = "low" | "medium" | "high";

export type Drawing = { png: Buffer; model: string; costMicros: number };
export type CastMember = { name: string; type: CharacterType; note?: string };

/** A character as the illustrator knows it: never by name. See ./nameless. */
export type Subject = { label: string; type: CharacterType; note?: string };

export type DrawOptions = {
  /** Edge length in pixels; a multiple of 16. */
  size?: number;
  quality?: Quality;
  /** An opaque id for the person asking. Never an email or a name. */
  safetyId?: string;
  /** The earlier attempt and what to change about it. */
  revision?: { image: Buffer; change: string };
};

export interface Illustrator {
  /** Turns one photo into a reference sheet in the book's art style. */
  drawSheet(photo: Buffer, who: Subject, options?: DrawOptions): Promise<Drawing>;
  /** Draws a scene using approved sheets, in the same order as the cast. */
  drawScene(brief: string, cast: { who: Subject; sheet: Buffer }[], options?: DrawOptions): Promise<Drawing>;
}

/* ---- Words ---- */

export type StoryCharacter = CastMember & { pronouns: string };

export type StoryRequest = {
  cast: StoryCharacter[];
  theme: string;
  ageRange: string;
  /** How much text each page should have. */
  pageLength: string;
  idea?: string;
};

/** Characters are positions in the request's cast. */
export type Picture = { brief: string; cast: number[] };
export type Scene = Picture & { text: string };
export type Story = { title: string; cover: Picture; scenes: Scene[] };

export interface StoryWriter {
  write(request: StoryRequest): Promise<Story>;
  reviseStory(request: StoryRequest, story: Story, change: string): Promise<Story>;
  /** Pages are numbered from 1. */
  revisePage(request: StoryRequest, story: Story, page: number, change: string): Promise<Scene>;
  /** New picture descriptions for pages whose words were edited by hand. */
  describePictures(request: StoryRequest, story: Story, pages: number[]): Promise<Map<number, Picture>>;
}

export interface SafetyChecker {
  /** Whether this belongs in a book for young children. */
  isSuitable(text: string): Promise<boolean>;
}

/** Called after every paid request, including ones that fail afterwards. */
export type RecordCost = (cost: { kind: string; model: string; costMicros: number }) => Promise<void>;
