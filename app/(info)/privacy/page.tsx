import type { Metadata } from "next";

export const metadata: Metadata = { title: "Privacy", description: "What Build-a-Book does with your photos and details." };

const sections: [string, string[]][] = [
  ["Your photos", [
    "Photos go to OpenAI, which draws your characters from them. We swap your characters’ names for words like “the child” in what we send with them. We ask OpenAI not to store the pictures. It may keep records for up to 30 days to check for misuse.",
    "Before we save a photo, we remove hidden details such as where it was taken.",
    "We delete original photos 30 days after you upload them. The drawings stay until you delete the book.",
    "Only you can see your photos and books. You need to be signed in to open them.",
  ]],
  ["What you agree to", [
    "You need to be 18 or older to have an account. We ask you to confirm it.",
    "Each time you add a photo, we ask you to confirm that you may use it and that it can be sent to OpenAI. We keep the words you agreed to and the date. We delete them with your account.",
    "To draw someone, the AI looks at their face and features in the photo. We don’t use photos to identify anyone, and we don’t sell or share them for anything else.",
  ]],
  ["Your story", [
    "Anthropic’s Claude writes the story. It gets the names, pronouns, notes and ideas you type, and it never gets photos. Anthropic keeps these requests for 30 days.",
    "Only upload photos of your own children, or of people who have said yes.",
  ]],
  ["Your orders", [
    "Orders are a demo. Please use the test card shown at checkout, never a real one.",
    "Your address and phone number go to Lulu, the printer, to work out shipping. Your email address goes to Stripe, which runs the payment page.",
  ]],
  ["Deleting things", [
    "Deleting a book removes its photos and pictures right away. Deleting your account removes everything, including your orders. You can do both yourself, from My books and Account.",
  ]],
  ["Cookies", ["We use one kind of cookie, to keep you signed in. There are no ads and no tracking."]],
];

export default function PrivacyPage() {
  return (
    <div className="max-w-2xl">
      <h1 className="text-4xl font-bold">What happens to your photos</h1>
      <p className="mt-3 text-lg">Build-a-Book is for adults making books for children. This is what we collect and where it goes.</p>
      {sections.map(([title, lines]) => (
        <section key={title} className="mt-8">
          <h2 className="text-2xl font-semibold">{title}</h2>
          {lines.map((line) => <p key={line} className="mt-2 text-lg">{line}</p>)}
        </section>
      ))}
      <p className="mt-8 text-lg">Questions about your photos or details? Email <a href="mailto:hello@build-a-book.store" className="font-semibold text-blue underline">hello@build-a-book.store</a>.</p>
    </div>
  );
}
