import type { ReactNode } from "react";

export const fieldClass = "mt-1 block min-h-12 w-full rounded-xl border-2 border-ink bg-white px-4 py-2 font-normal";
export const linkButton = "min-h-11 cursor-pointer font-semibold text-blue underline disabled:cursor-wait disabled:opacity-60";
export const outlineButton = "min-h-11 cursor-pointer rounded-xl border-2 border-ink bg-paper px-5 font-semibold hover:bg-yellow disabled:cursor-wait disabled:opacity-60";

export function ErrorText({ children }: { children: ReactNode }) {
  return children ? <p role="alert" className="mt-3 font-semibold text-red">{children}</p> : null;
}

const STEPS = ["Cast", "Story idea", "Read and edit", "Characters", "Pictures"];

export function Steps({ current }: { current: 1 | 2 | 3 | 4 | 5 }) {
  return (
    <ol className="mb-8 flex flex-wrap gap-x-6 gap-y-2 font-display text-lg" aria-label="Steps">
      {STEPS.map((step, i) => (
        <li key={step} aria-current={i + 1 === current ? "step" : undefined} className={i + 1 === current ? "font-semibold" : "text-muted"}>
          <span className={`mr-2 inline-grid size-8 place-items-center rounded-full border-2 border-ink text-ink ${i + 1 <= current ? "bg-yellow" : "bg-paper"}`}>{i + 1}</span>
          {step}
        </li>
      ))}
    </ol>
  );
}

export function DemoNotice({ card }: { card?: boolean }) {
  return (
    <p className="my-6 rounded-xl border-2 border-ink bg-yellow px-4 py-3">
      <strong>This is a demo.</strong> Nothing is charged and no book is shipped.
      {card && <> At checkout, use the test card <strong>4242 4242 4242 4242</strong> with any future date and any code. Don&rsquo;t enter a real card.</>}
    </p>
  );
}
