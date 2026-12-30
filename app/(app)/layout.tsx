import type { ReactNode } from "react";

export default function Layout({ children }: { children: ReactNode }) {
  return <div className="mx-auto w-full max-w-5xl px-5 py-12">{children}</div>;
}
