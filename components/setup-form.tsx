"use client";

import type { FormEvent } from "react";
import { writeStory } from "@/app/(app)/create/actions";
import { AGE_RANGES, LIMITS, THEMES } from "@/lib/books/options";
import { ErrorText, fieldClass } from "./ui";
import { useAction } from "./use-action";

type Saved = { theme: string | null; ageRange: string | null; idea: string | null; dedication: string | null };

export function SetupForm({ bookId, saved }: { bookId: string; saved: Saved }) {
  const { busy, error, run } = useAction();

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const data = new FormData(event.currentTarget);
    run(() => writeStory(bookId, data));
  }

  return (
    <form onSubmit={submit} className="space-y-8">
      <fieldset>
        <legend className="font-display text-2xl font-semibold">Pick a theme</legend>
        <div className="mt-3 grid gap-4 sm:grid-cols-2 md:grid-cols-4">
          {Object.entries(THEMES).map(([value, { label, hint }]) => (
            <label key={value} className="cursor-pointer rounded-2xl border-3 border-ink bg-paper p-4 has-checked:bg-yellow has-focus-visible:outline-3 has-focus-visible:outline-offset-2 has-focus-visible:outline-blue">
              <input type="radio" name="theme" value={value} required defaultChecked={saved.theme === value} className="sr-only" />
              <span className="block font-display text-lg font-semibold">{label}</span>
              <span>{hint}</span>
            </label>
          ))}
        </div>
      </fieldset>
      <fieldset>
        <legend className="font-display text-2xl font-semibold">How old is the reader?</legend>
        <div className="mt-3 flex flex-wrap gap-4">
          {Object.entries(AGE_RANGES).map(([value, { label }]) => (
            <label key={value} className="flex min-h-12 cursor-pointer items-center rounded-2xl border-3 border-ink bg-paper px-5 font-semibold has-checked:bg-yellow has-focus-visible:outline-3 has-focus-visible:outline-offset-2 has-focus-visible:outline-blue">
              <input type="radio" name="ageRange" value={value} required defaultChecked={saved.ageRange === value} className="sr-only" />
              {label}
            </label>
          ))}
        </div>
      </fieldset>
      <label className="block font-semibold">Your own idea (optional)
        <textarea name="idea" rows={3} maxLength={LIMITS.idea} defaultValue={saved.idea ?? ""} placeholder="They find a tiny door behind the bookshelf" className={fieldClass} />
      </label>
      <label className="block font-semibold">Dedication (optional)
        <input name="dedication" maxLength={LIMITS.dedication} defaultValue={saved.dedication ?? ""} placeholder="For Maya, with love from Grandpa" className={fieldClass} />
      </label>
      <div>
        <button className="btn" disabled={busy}>{busy ? "Writing your story…" : "Write the story"}</button>
        <p role="status" className="mt-3 text-muted">{busy ? "This can take a minute or two. Please keep this page open." : ""}</p>
        <ErrorText>{error}</ErrorText>
      </div>
    </form>
  );
}
