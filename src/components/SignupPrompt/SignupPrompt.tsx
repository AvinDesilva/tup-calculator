import { useEffect, useRef } from "react";
import { createPortal } from "react-dom";
import { Glass, PixelIcon } from "../Machine";

interface SignupPromptProps {
  onCreateAccount: () => void;
  onDismiss: () => void;
}

export function SignupPrompt({ onCreateAccount, onDismiss }: SignupPromptProps) {
  const dialogRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const before = document.activeElement;
    const buttons = [...(dialogRef.current?.querySelectorAll("button") ?? [])];
    buttons[0]?.focus();
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") onDismiss();
      if (e.key !== "Tab") return;
      e.preventDefault();
      const next = buttons.indexOf(document.activeElement as HTMLButtonElement) + (e.shiftKey ? -1 : 1);
      buttons[(next + buttons.length) % buttons.length]?.focus();
    };
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("keydown", onKey);
      if (before instanceof HTMLElement) before.focus();
    };
  }, [onDismiss]);

  return createPortal(
    // eslint-disable-next-line jsx-a11y/click-events-have-key-events, jsx-a11y/no-static-element-interactions
    <div className="shade" onClick={e => { if (e.target === e.currentTarget) onDismiss(); }}>
      <div ref={dialogRef} role="dialog" aria-modal="true" aria-label="Create a free account" className="hatch plate">
        <Glass label="Create a free account">
          <div className="ticket">
            <PixelIcon name="star" size={36} color="var(--amber)" />
            <p className="prose">You&apos;ve searched 5 stocks. Create a free account to save them to your watchlist.</p>
            <div className="ticket-keys">
              <button type="button" className="key" data-tone="go" onClick={() => { onDismiss(); onCreateAccount(); }}>Create Account</button>
              <button type="button" className="key" onClick={onDismiss}>Maybe Later</button>
            </div>
          </div>
        </Glass>
      </div>
    </div>,
    document.body,
  );
}
