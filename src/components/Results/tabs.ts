export type Tab = "analysis" | "logic" | "metrics" | "profile" | "backtest";

export const TABS: { id: Tab; label: string }[] = [
  { id: "analysis", label: "Analysis" },
  { id: "logic", label: "Logic" },
  { id: "metrics", label: "Metrics" },
  { id: "profile", label: "Profile" },
  { id: "backtest", label: "Backtest" },
];
