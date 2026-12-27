import type { InputState } from "../../../lib/types.ts";

export interface EnterpriseValueProps {
  inp: InputState;
  company: string;
  currencyNote: string;
  currencyMismatchWarning: string;
}
