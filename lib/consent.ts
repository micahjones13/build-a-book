import type { characterType } from "@/db/schema";

// The exact words people agree to. The browser sends back the words it showed,
// the server checks they are still these, and they are saved word for word.
// Changing them here changes what the next person agrees to, not old records.

export const ADULT_CONSENT = "I’m 18 or older, and I’ve read what Build-a-Book does with my photos and details.";

const SENDING = "I agree to it being sent to OpenAI, an AI service";

const PHOTO_CONSENT: Record<(typeof characterType.enumValues)[number], string> = {
  child: `I’m this child’s parent or legal guardian, or I have permission from one. ${SENDING}, which will use the child’s face and features to draw them as a storybook character.`,
  other: `If this photo shows a person, they’ve agreed to be in this book, or their parent or legal guardian has if they’re under 18. ${SENDING}, which will use their face and features to draw them as a storybook character.`,
  toy: `This photo is mine to use, and nobody can be recognized in it. ${SENDING}, which will draw the toy as a storybook character.`,
  pet: `This photo is mine to use, and nobody can be recognized in it. ${SENDING}, which will draw the pet as a storybook character.`,
};

export const photoConsent = (type: string) => PHOTO_CONSENT[type as keyof typeof PHOTO_CONSENT] as string | undefined;
