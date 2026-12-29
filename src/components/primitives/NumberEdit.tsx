import { useRef, useState } from "react";

interface NumberEditProps {
  label: string;
  initial: string;
  onSave: (value: number) => void;
  onClose: () => void;
}

/** A number typed in place. Enter or leaving the field saves it, Escape doesn't. */
export function NumberEdit({ label, initial, onSave, onClose }: NumberEditProps) {
  const [text, setText] = useState(initial.replace(/,/g, ""));
  const closed = useRef(false); // removing the field also blurs it
  const close = (save: boolean) => {
    if (closed.current) return;
    closed.current = true;
    const value = parseFloat(text);
    if (save && Number.isFinite(value)) onSave(value);
    onClose();
  };
  return (
    <input
      // eslint-disable-next-line jsx-a11y/no-autofocus
      autoFocus
      className="editing"
      inputMode="decimal"
      aria-label={label}
      value={text}
      onFocus={e => e.target.select()}
      onChange={e => { if (/^-?\d*\.?\d*$/.test(e.target.value)) setText(e.target.value); }}
      onBlur={() => close(true)}
      onKeyDown={e => {
        if (e.key === "Enter") close(true);
        else if (e.key === "Escape") close(false);
      }}
    />
  );
}
