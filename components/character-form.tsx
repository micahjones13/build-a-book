"use client";

import { useRef, useState, type FormEvent } from "react";
import { addCharacter } from "@/app/(app)/create/actions";
import { CHARACTER_TYPES, LIMITS, PRONOUNS } from "@/lib/books/options";
import { photoConsent } from "@/lib/consent";
import { ConsentBox } from "./consent-box";
import { shrinkPhoto } from "./shrink-photo";
import { ErrorText, fieldClass } from "./ui";
import { useAction } from "./use-action";

export function CharacterForm({ bookId }: { bookId: string }) {
  const form = useRef<HTMLFormElement>(null);
  const { busy, error, run } = useAction();
  const [type, setType] = useState("");
  const words = photoConsent(type);

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const data = new FormData(event.currentTarget);
    run(async () => {
      try {
        data.set("photo", await shrinkPhoto(data.get("photo") as File), "photo.jpg");
      } catch {
        return { error: "We couldn't read that file. Please use a JPEG, PNG or WebP photo." };
      }
      return addCharacter(bookId, data);
    }, () => { form.current?.reset(); setType(""); });
  }

  return (
    <form ref={form} onSubmit={submit} className="toy-box space-y-5 p-6">
      <h2 className="text-2xl font-semibold">Add a character</h2>
      <label className="block font-semibold">Photo
        {/* Leaving HEIC out makes iPhones convert to JPEG for us. */}
        <input type="file" name="photo" accept="image/jpeg,image/png,image/webp" required
          className="mt-1 block w-full font-normal file:mr-4 file:min-h-12 file:cursor-pointer file:rounded-xl file:border-2 file:border-solid file:border-ink file:bg-yellow file:px-4 file:font-semibold" />
        <span className="mt-1 block font-normal text-muted">One clear subject, with the face visible, works best.</span>
      </label>
      <div className="grid gap-5 sm:grid-cols-3">
        <label className="block font-semibold">Name
          <input name="name" required maxLength={LIMITS.name} autoComplete="off" className={fieldClass} />
        </label>
        <label className="block font-semibold">Who is it?
          <select name="type" required defaultValue="" onChange={(e) => setType(e.target.value)} className={fieldClass}>
            <option value="" disabled>Choose</option>
            {Object.entries(CHARACTER_TYPES).map(([value, label]) => <option key={value} value={value}>{label}</option>)}
          </select>
        </label>
        <label className="block font-semibold">Pronouns
          <select name="pronouns" required defaultValue="" className={fieldClass}>
            <option value="" disabled>Choose</option>
            {PRONOUNS.map((p) => <option key={p}>{p}</option>)}
          </select>
        </label>
      </div>
      <label className="block font-semibold">Anything the story should know? (optional)
        <input name="note" maxLength={LIMITS.note} placeholder="Loves puddles, never without a red hat" className={fieldClass} />
      </label>
      {/* A new key clears the tick when the words change. */}
      {words && <ConsentBox key={type} name="consent" words={words} />}
      <ErrorText>{error}</ErrorText>
      <button className="btn" disabled={busy}>{busy ? "Adding…" : "Add to the cast"}</button>
    </form>
  );
}
