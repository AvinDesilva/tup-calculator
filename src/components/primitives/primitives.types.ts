import type React from "react";

export interface SectionLabelProps {
  num?: string;
  title: string;
  badge?: React.ReactNode;
}

export interface DataRowProps {
  label: React.ReactNode;
  value: React.ReactNode;
  accent?: string;
  total?: boolean;
}
