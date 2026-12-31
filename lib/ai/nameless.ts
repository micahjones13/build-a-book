import type { CastMember, CharacterType, Subject } from "./types";

// Picture prompts go to OpenAI beside photos of children, so names stay out of them.

const NOUNS: Record<CharacterType, string> = { child: "child", toy: "toy", pet: "pet", other: "companion" };
const ORDER = ["first", "second", "third", "fourth"];
// Parts of a name that are also everyday words, such as "The" in "The Great Bun".
const COMMON = new Set(["the", "a", "an", "of", "and", "mr", "mrs", "ms", "miss", "dr"]);

/** Labels for a book's whole cast, and a way to swap names for them in any text. */
export function nameless(cast: CastMember[]) {
  const labels = cast.map(({ type }, i) => {
    const alike = cast.filter((c) => c.type === type).length;
    const position = cast.slice(0, i).filter((c) => c.type === type).length;
    return `the ${alike > 1 ? `${ORDER[position] ?? `number ${position + 1}`} ` : ""}${NOUNS[type]}`;
  });

  const known = new Map<string, { label: string; typed: string }>();
  const everyone = cast.map(({ name }, i) => ({ typed: tidy(name), label: labels[i] }));
  for (const who of everyone) known.set(who.typed.toLowerCase(), who);
  // "Nora" must go even if the parent typed "Nora Jones". A shared surname is nobody in particular.
  const parts = everyone.flatMap((who) => who.typed.split(/[\s-]+/).map((typed) => ({ ...who, typed })));
  for (const part of parts) {
    const key = part.typed.toLowerCase();
    if (known.has(key) || COMMON.has(key.replace(/\./g, "")) || !/\p{L}{2}/u.test(key)) continue;
    const shared = parts.some((other) => other.label !== part.label && other.typed.toLowerCase() === key);
    known.set(key, shared ? { ...part, label: "the family" } : part);
  }

  const names = [...known.keys()].filter(Boolean).sort((a, b) => b.length - a.length).map((n) => n.replace(/[.*+?^${}()|[\]\\]/g, "\\$&"));
  // One pass, so a label is never mistaken for a toy called "Child".
  const pattern = names.length ? new RegExp(`(?<![\\p{L}\\p{N}])((?:the\\s+)?)(${names.join("|")})(?![\\p{L}\\p{N}])`, "giu") : null;

  /** People type names in lowercase; `typed` catches those too, at the cost of a "rose" when a child is called Rose. */
  function hide(text: string, { typed = false } = {}) {
    if (!pattern) return text;
    return tidy(text).replace(pattern, (whole, _the, found: string) => {
      const who = known.get(found.toLowerCase());
      if (!who) return whole;
      const everydayWord = found === found.toLowerCase() && found !== who.typed;
      return everydayWord && !typed ? whole : who.label;
    });
  }

  const subjects: Subject[] = cast.map(({ type, note }, i) => ({ label: labels[i], type, note: note && hide(note, { typed: true }) }));
  return { subjects, hide };
}

const tidy = (text: string) => text.normalize("NFC").replaceAll("’", "'").trim();
