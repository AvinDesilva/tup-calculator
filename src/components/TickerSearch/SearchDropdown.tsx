import { createPortal } from "react-dom";
import type { SearchResult } from "../../lib/tickerSearch/api.ts";

export interface DropdownPosition {
  top: number;
  left: number;
  width: number;
  maxHeight: number;
}

interface SearchDropdownProps {
  results: SearchResult[];
  isLoading: boolean;
  activeIndex: number;
  onSelect: (symbol: string) => void;
  onHover: (index: number) => void;
  position: DropdownPosition | null;
  show: boolean;
  listRef: React.RefObject<HTMLDivElement | null>;
  listboxId: string;
}

export function SearchDropdown({
  results, isLoading, activeIndex, onSelect, onHover,
  position, show, listRef, listboxId,
}: SearchDropdownProps) {
  if (!show || !position) return null;

  // Only a list box while it holds options
  const list = !isLoading && results.length > 0 ? { role: "listbox", "aria-label": "Search results" } : {};
  return createPortal(
    <div ref={listRef} id={listboxId} {...list} className="drop" style={position}>
      {isLoading ? (
        <div role="status" className="drop-row">Searching...</div>
      ) : results.length === 0 ? (
        <div role="status" className="drop-row">No results found</div>
      ) : results.map((r, i) => (
        <div
          key={r.symbol}
          role="option"
          id={`ticker-option-${i}`}
          aria-selected={i === activeIndex}
          tabIndex={-1}
          className="drop-row"
          data-active={i === activeIndex || undefined}
          onMouseDown={e => { e.preventDefault(); onSelect(r.symbol); }}
          onMouseEnter={() => onHover(i)}
        >
          <span className="drop-ticker">{r.symbol}</span>
          <span className="drop-name">{r.name}</span>
          <span className="drop-hint">{r.exchange}</span>
        </div>
      ))}
    </div>,
    document.body,
  );
}
