"use client";

import type { Result } from "@/app/(app)/create/actions";
import { ErrorText, linkButton, outlineButton } from "./ui";
import { useAction } from "./use-action";

type Props = {
  action: () => Promise<Result>;
  children: string;
  busyText: string;
  /** Asks this question first. */
  confirm?: string;
  primary?: boolean;
  outline?: boolean;
};

export function ActionButton({ action, children, busyText, confirm, primary, outline }: Props) {
  const { busy, error, run } = useAction();
  return (
    <div>
      <button type="button" disabled={busy} className={primary ? "btn" : outline ? `${outlineButton} mt-3` : linkButton}
        onClick={() => { if (!confirm || window.confirm(confirm)) run(action); }}>
        {busy ? busyText : children}
      </button>
      <ErrorText>{error}</ErrorText>
    </div>
  );
}
