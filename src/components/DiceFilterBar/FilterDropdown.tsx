import { useState, useRef, useEffect, useId } from "react";
import { createPortal } from "react-dom";
import { PixelIcon } from "../Machine";
import { placeDropdown, type DropdownPlacement } from "./dropdownPosition.ts";

export interface FilterOption {
  /** Empty string means no filter. */
  value: string;
  label: string;
  /** Explains the label in the list. */
  hint?: string;
}

interface FilterDropdownProps {
  /** What is being picked, e.g. "sector". */
  name: string;
  options: FilterOption[];
  value: string;
  onChange: (v: string) => void;
  minWidth?: number;
}

export function FilterDropdown({ name, options, value, onChange, minWidth = 180 }: FilterDropdownProps) {
  const id = useId();
  const [open, setOpen] = useState(false);
  const [activeIndex, setActiveIndex] = useState(-1);
  const triggerRef = useRef<HTMLButtonElement>(null);
  const listRef = useRef<HTMLDivElement>(null);
  const [pos, setPos] = useState<(DropdownPlacement & { left: number; width: number }) | null>(null);

  useEffect(() => {
    if (!open) return;
    if (triggerRef.current) {
      const rect = triggerRef.current.getBoundingClientRect();
      const width = Math.min(Math.max(rect.width, minWidth), window.innerWidth - 16);
      const left = Math.max(8, rect.right + window.scrollX - width);
      const place = placeDropdown(rect, window.visualViewport?.height ?? window.innerHeight, 240);
      setPos({ ...place, anchor: place.anchor + window.scrollY, left, width });
    }
    const handler = (e: MouseEvent) => {
      const target = e.target as Node;
      if (triggerRef.current?.contains(target)) return;
      if (listRef.current?.contains(target)) return;
      setOpen(false);
    };
    document.addEventListener("mousedown", handler);
    return () => document.removeEventListener("mousedown", handler);
  }, [open, minWidth]);

  useEffect(() => {
    if (activeIndex < 0 || !listRef.current) return;
    const row = listRef.current.children[activeIndex] as HTMLElement | undefined;
    row?.scrollIntoView({ block: "nearest" });
  }, [activeIndex]);

  const select = (v: string) => { onChange(v); setOpen(false); };

  const handleKeyDown = (e: React.KeyboardEvent) => {
    if (!open) { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); setOpen(true); } return; }
    if (e.key === "ArrowDown") { e.preventDefault(); setActiveIndex(i => (i + 1) % options.length); }
    else if (e.key === "ArrowUp") { e.preventDefault(); setActiveIndex(i => (i <= 0 ? options.length - 1 : i - 1)); }
    else if (e.key === "Enter") { e.preventDefault(); if (activeIndex >= 0) select(options[activeIndex].value); }
    else if (e.key === "Escape") setOpen(false);
  };

  const dropdown = open && pos ? createPortal(
    <div
      ref={listRef}
      role="listbox"
      id={`${id}-list`}
      aria-label={`${name} options`}
      className="drop"
      style={{ top: pos.anchor, left: pos.left, width: pos.width, maxHeight: pos.maxHeight, transform: pos.up ? "translateY(-100%)" : undefined }}
    >
      {options.map((o, i) => (
        <div
          key={o.value || "_all"}
          role="option"
          id={`${id}-option-${i}`}
          aria-selected={o.value === value}
          tabIndex={-1}
          className="drop-row"
          data-active={i === activeIndex || undefined}
          onMouseDown={e => { e.preventDefault(); select(o.value); }}
          onMouseEnter={() => setActiveIndex(i)}
        >
          <span>{o.label}</span>
          {o.hint && <span className="drop-hint">{o.hint}</span>}
        </div>
      ))}
    </div>,
    document.body,
  ) : null;

  return (
    <>
      <button
        ref={triggerRef}
        type="button"
        className="key picker"
        onClick={() => setOpen(o => !o)}
        onKeyDown={handleKeyDown}
        aria-haspopup="listbox"
        aria-expanded={open}
        aria-controls={open ? `${id}-list` : undefined}
        aria-activedescendant={open && activeIndex >= 0 ? `${id}-option-${activeIndex}` : undefined}
        aria-label={`Select ${name}: ${value || "All"}`}
      >
        <span>{value || "All"}</span>
        <PixelIcon name={open ? "up" : "down"} size={14} />
      </button>
      {dropdown}
    </>
  );
}
