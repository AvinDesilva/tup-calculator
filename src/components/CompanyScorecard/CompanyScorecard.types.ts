import type { FMPIncomeStatement } from "../../lib/types.ts";

export interface CompanyScorecardProps {
  incomeHistory: FMPIncomeStatement[];
  dividendYield?: number;
}
