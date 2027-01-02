import Link from "next/link";

/** A box that must be ticked. It sends the words themselves, so what was shown is what is saved. */
export function ConsentBox({ name, words }: { name: string; words: string }) {
  return (
    <div className="rounded-xl border-2 border-ink bg-cream p-4">
      <label className="flex gap-3">
        <input type="checkbox" name={name} value={words} required className="mt-1 size-6 shrink-0" />
        <span>{words}</span>
      </label>
      <p className="mt-2 pl-9"><Link href="/privacy" target="_blank" className="font-semibold text-blue underline">What happens to your photos</Link></p>
    </div>
  );
}
