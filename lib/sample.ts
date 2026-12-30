/** The sample book anyone can read. `npm run make:sample` draws its pictures into public/sample. */
export const SAMPLE = {
  title: "Nora and Pickle Catch a Star",
  dedication: "For everyone who still checks under the bed.",
  cast: [
    { name: "Nora", type: "child", note: "about 5, curly dark brown hair in two puffs, brown skin, round red glasses, yellow raincoat, blue rain boots" },
    { name: "Pickle", type: "toy", note: "a knitted green dinosaur with orange felt spikes, black button eyes and a patched tummy" },
  ],
  cover: { brief: "Nora stands on a grassy hill at night holding Pickle up high toward one big friendly glowing star. Deep blue sky.", cast: [0, 1] },
  pages: [
    { text: "Nora could not sleep, and neither could Pickle.\n\nSomething small and bright had just gone bump in the garden.", brief: "Night bedroom. Nora sits up in bed in her raincoat, Pickle beside her, both looking at a golden glow coming through the window.", cast: [0, 1] },
    { text: "They tiptoed down the stairs. They tiptoed past the cat.\n\nThe cat opened one eye and decided not to ask.", brief: "Middle of the night, dark window with stars, soft lamplight. Nora tiptoes down a wooden staircase hugging Pickle, past a sleepy orange cat curled on the bottom step with one eye open.", cast: [0, 1] },
    { text: "There, in the tomato patch, sat a very little star.\n\n“I fell,” it sniffed. “I leaned out too far to look at your tomatoes.”", brief: "A small round glowing star with a simple worried face sits among tomato plants at night. Nora crouches next to it with Pickle in her arms.", cast: [0, 1] },
    { text: "“We’ll get you home,” said Nora.\n\nPickle nodded so hard that his spikes wobbled.", brief: "Night, dark blue starry sky, a moonlit tomato garden behind. Close view of Nora smiling kindly with the little glowing star in her cupped hands, Pickle sitting on her shoulder.", cast: [0, 1] },
    { text: "First they tried the ladder.\n\nIt was a good ladder, but the sky was a great deal taller.", brief: "Nora stands near the top of a garden ladder that leans on a small shed, holding the star up at arm’s length. Pickle waits on the shed roof. Huge starry sky above.", cast: [0, 1] },
    { text: "Then they tried the kite.\n\nIt was a good kite, but the wind had gone to bed.", brief: "Night, dark blue starry sky and moonlight. Nora sits on the garden grass looking at a limp red kite that has flopped over her knees. Pickle is tangled in the kite’s tail. The little star giggles.", cast: [0, 1] },
    { text: "Pickle looked at the washing basket. Pickle looked at the bedsheet.\n\nPickle had an idea.", brief: "Pickle stands proudly on top of a wicker laundry basket beside a white bedsheet hanging on a clothesline, one arm pointing up. Garden at night.", cast: [1] },
    { text: "The little star puffed itself up, warm as toast, and the sheet filled like a sail.\n\nUp went the basket. Up went everybody.", brief: "Deep night, dark blue starry sky, no sunset. A homemade hot air balloon, a plain white bedsheet with thin blue stripes at the hem, tied by ropes to a wicker laundry basket with no flags, rises over the rooftops with the glowing star under the sheet as its flame. Nora and Pickle ride in the basket, amazed.", cast: [0, 1] },
    { text: "Past the chimneys and past the clouds, a whole sky of stars was waiting.\n\n“There you are!” they cried. “We saved your spot.”", brief: "Deep night, dark blue sky above soft moonlit clouds. Many small smiling stars gather around a homemade hot air balloon, a plain white bedsheet with thin blue stripes at the hem, tied by ropes to a wicker laundry basket with no flags, as Nora lifts the little star up to join them. Pickle waves.", cast: [0, 1] },
    { text: "Now, every night, one star twinkles twice.\n\nOnce for Nora, and once for Pickle.", brief: "Nora asleep in bed cuddling Pickle, her glasses on the bedside table and yellow raincoat hanging on a hook. One bright star shines through the window.", cast: [0, 1] },
  ],
} as const;

export const samplePicture = (page: number) => `/sample/page-${page}.webp`;
