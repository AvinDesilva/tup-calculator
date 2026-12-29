import { TickerSearch } from "../TickerSearch";

interface HomeProps {
  ticker: string;
  onTickerChange: (v: string) => void;
  onSelect: (ticker: string) => void;
  onSubmit: () => void;
}

/** The idle machine: put a ticker in the slot, or pull the lever. */
export function Home({ ticker, onTickerChange, onSelect, onSubmit }: HomeProps) {
  return (
    <div className="home">
      <h2>Search any company to calculate <em>time until payback</em></h2>
      <TickerSearch big value={ticker} onChange={onTickerChange} onSelect={onSelect} onSubmit={onSubmit} placeholder="Ticker or name" />
      <p className="fine">Or pull the lever for a random stock.</p>
      <p className="fine">US, UK and Canadian markets. For educational purposes only, not financial advice.</p>
    </div>
  );
}
