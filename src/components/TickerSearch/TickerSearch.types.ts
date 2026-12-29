export interface TickerSearchProps {
  value: string;
  onChange: (v: string) => void;
  onSelect: (ticker: string) => void;
  onSubmit: () => void;
  placeholder?: string;
  /** The large slot on the front of the idle machine. */
  big?: boolean;
}
