import type { RadarMetricPoint } from "../../lib/guruRadar/types.ts";

function r(radar: RadarMetricPoint[], axis: string): string {
  return radar.find(p => p.axis === axis)?.rawLabel ?? "N/A";
}

/** What a guru looks for, with this company's figures. */
export function guruReasoning(name: string, radar: RadarMetricPoint[]): string {
  switch (name) {
    case "Buffett":
      return `Looks for durable moats via profitability and FCF. Op margin ${r(radar, "Op Margin")}, gross margin ${r(radar, "Gross Margin")}, ROE ${r(radar, "ROE")}, FCF yield ${r(radar, "FCF Yield")}, Piotroski ${r(radar, "Piotroski")}.`;
    case "Lynch":
      return `GARP — growth at a reasonable price. EPS growth ${r(radar, "EPS Growth")}, P/E ${r(radar, "Value (P/E)")}, revenue growth ${r(radar, "Rev Growth")}, net margin ${r(radar, "Net Margin")}.`;
    case "Fisher":
      return `Quality growth franchise. Revenue growth ${r(radar, "Rev Growth")}, EPS growth ${r(radar, "EPS Growth")}, gross margin ${r(radar, "Gross Margin")}, ROE ${r(radar, "ROE")}, FCF margin ${r(radar, "FCF Margin")}.`;
    case "Greenblatt":
      return `Magic Formula: earnings yield × return on capital. P/E ${r(radar, "Value (P/E)")}, op margin ${r(radar, "Op Margin")}, ROA ${r(radar, "ROA")}, ROE ${r(radar, "ROE")}.`;
    case "Graham":
      return `Deep value with margin of safety. P/E ${r(radar, "Value (P/E)")}, current ratio ${r(radar, "Current Ratio")}, D/E ${r(radar, "Low D/E")}, Piotroski ${r(radar, "Piotroski")}, net margin ${r(radar, "Net Margin")}.`;
    case "Templeton":
      return `Contrarian global value. P/E ${r(radar, "Value (P/E)")}, net margin ${r(radar, "Net Margin")}, revenue growth ${r(radar, "Rev Growth")}, ROE ${r(radar, "ROE")}, D/E ${r(radar, "Low D/E")}.`;
    case "Soros":
      return `Momentum and reflexivity. Revenue growth ${r(radar, "Rev Growth")}, EPS growth ${r(radar, "EPS Growth")}, ROE ${r(radar, "ROE")}, op margin ${r(radar, "Op Margin")}, FCF margin ${r(radar, "FCF Margin")}.`;
    case "Dalio":
      return `All-Weather balance of risk. Beta ${r(radar, "Low Beta")}, D/E ${r(radar, "Low D/E")}, current ratio ${r(radar, "Current Ratio")}, Piotroski ${r(radar, "Piotroski")}, FCF margin ${r(radar, "FCF Margin")}.`;
    case "Munger":
      return `Quality business at a fair price. Gross margin ${r(radar, "Gross Margin")}, ROE ${r(radar, "ROE")}, op margin ${r(radar, "Op Margin")}, FCF margin ${r(radar, "FCF Margin")}, Piotroski ${r(radar, "Piotroski")}.`;
    default:
      return "";
  }
}
