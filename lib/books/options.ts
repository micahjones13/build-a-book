export const THEMES = {
  space: { label: "Space adventure", hint: "Rockets, moons and friendly stars" },
  sea: { label: "Under the sea", hint: "Whales, shipwrecks and hidden coves" },
  forest: { label: "Enchanted forest", hint: "Talking trees and secret paths" },
  dinosaurs: { label: "Dinosaur day", hint: "Big footprints, gentle giants" },
  school: { label: "First day of school", hint: "New faces and brave first steps" },
  kindness: { label: "Everyday heroes", hint: "Small kind acts that matter" },
  birthday: { label: "Birthday surprise", hint: "Cake, clues and a party" },
  bedtime: { label: "Bedtime journey", hint: "A sleepy trip to dreamland" },
} as const;

export const AGE_RANGES = {
  "2-4": { label: "2 to 4", length: "one or two very short sentences, at most 20 words" },
  "4-6": { label: "4 to 6", length: "two or three simple sentences, at most 40 words" },
  "6-8": { label: "6 to 8", length: "three to five sentences, at most 70 words" },
} as const;

export const CHARACTER_TYPES = { child: "Child", toy: "Toy", pet: "Pet", other: "Someone else" } as const;
export const PRONOUNS = ["she/her", "he/him", "they/them", "it/its"] as const;

export const SCENE_COUNT = 10;
/** Drawn before anyone pays: the cover and the first two pages. */
export const FREE_PICTURES = 3;

/** Redraws per book: some free, more when it's bought, and more again for a small price. */
export const FREE_REDRAWS = 2;
export const BOUGHT_REDRAWS = 5;
export const EXTRA_REDRAWS = { count: 10, cents: 200 } as const;
/** Times AI may write or rewrite one book's words. Typing changes is never limited. */
export const MAX_REWRITES = 20;
export const MAX_CHARACTERS = 4;
export const LIMITS = { name: 30, note: 200, idea: 500, dedication: 200, title: 80, pageText: 600, request: 300 } as const;
