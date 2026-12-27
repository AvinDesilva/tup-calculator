import { useState, useRef, useEffect, useId } from "react";
import { createPortal } from "react-dom";
import { C } from "../../lib/theme.ts";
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
      const width = Math.max(rect.width, minWidth);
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
    <div ref={listRef} role="listbox" id={`${id}-list`} aria-label={`${name} options`} style={{
      position: "absolute",
      top: pos.anchor,
      transform: pos.up ? "translateY(-100%)" : undefined,
      boxSizing: "border-box",
      left: pos.left,
      width: pos.width,
      zIndex: 99999,
      background: "#1a1a1a",
      border: "1px solid rgba(255,255,255,0.12)",
      [pos.up ? "borderBottom" : "borderTop"]: "none",
      maxHeight: pos.maxHeight,
      overflowY: "auto",
      boxShadow: "0 8px 24px rgba(0,0,0,0.8)",
    }}>
      {options.map((o, i) => (
        <div
          key={o.value || "_all"}
          role="option"
          id={`${id}-option-${i}`}
          aria-selected={o.value === value}
          tabIndex={-1}
          onMouseDown={e => { e.preventDefault(); select(o.value); }}
          onMouseEnter={() => setActiveIndex(i)}
          style={{
            padding: "8px 16px",
            cursor: "pointer",
            background: i === activeIndex ? "#2a2520" : "#1a1a1a",
            transition: "background 0.1s",
            display: "flex", alignItems: "center",
          }}
        >
          <span style={{
            fontFamily: "'Space Grotesk', sans-serif",
            fontSize: "13px",
            color: (o.value === value) ? "#C4A06E" : "#e8e4dc",
            fontWeight: (o.value === value) ? 600 : 400,
          }}>
            {o.label}
          </span>
          {o.hint && <span style={{ marginLeft: "auto", paddingLeft: "16px", fontFamily: C.body, fontSize: "12px", color: "#999", whiteSpace: "nowrap" }}>{o.hint}</span>}
        </div>
      ))}
    </div>,
    document.body,
  ) : null;

  return (
    <>
      <button
        ref={triggerRef}
        onClick={() => setOpen(o => !o)}
        onKeyDown={handleKeyDown}
        aria-haspopup="listbox"
        aria-expanded={open}
        aria-controls={open ? `${id}-list` : undefined}
        aria-activedescendant={open && activeIndex >= 0 ? `${id}-option-${activeIndex}` : undefined}
        aria-label={`Select ${name}: ${value || "All"}`}
        style={{
          background: "transparent",
          border: "none",
          borderBottom: `1px solid ${open ? "#C4A06E" : "rgba(255,255,255,0.1)"}`,
          color: value ? "#C4A06E" : "#666",
          fontFamily: C.mono,
          fontSize: "12.5px",
          padding: "4px 0",
          cursor: "pointer",
          textAlign: "left",
          whiteSpace: "nowrap",
          transition: "border-color 0.15s",
        }}
      >
        {value || "All"} <span style={{ fontSize: "9px", marginLeft: "2px", opacity: 0.5 }}>▼</span>
      </button>
      {dropdown}
    </>
  );
}
