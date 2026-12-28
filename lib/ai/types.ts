export type CharacterType = "child" | "toy" | "pet" | "other";
export type Quality = "low" | "medium" | "high";

export type Drawing = { png: Buffer; model: string; costMicros: number };
export type CastMember = { name: string; type: CharacterType; note?: string };

export type DrawOptions = {
  /** Edge length in pixels; a multiple of 16. */
  size?: number;
  quality?: Quality;
  /** An opaque id for the person asking. Never an email or a name. */
  safetyId?: string;
};

export interface Illustrator {
  /** Turns one photo into a reference sheet in the book's art style. */
  drawSheet(photo: Buffer, who: CastMember, options?: DrawOptions): Promise<Drawing>;
  /** Draws a scene using approved sheets, in the same order as the cast. */
  drawScene(brief: string, cast: { who: CastMember; sheet: Buffer }[], options?: DrawOptions): Promise<Drawing>;
}
