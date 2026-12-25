export type RegisterStatus = 'shipped' | 'partial' | 'open';

export interface RegisterArea {
  order: number;
  title: string;
  from: string;
  to: string;
}

export interface RegisterRow {
  id: string;
  area: string;
  areaOrder: number;
  recommendation: string;
  why: string;
  size: string;
  note: string;
  status: RegisterStatus;
}

export interface RegisterCounts {
  total: number;
  shipped: RegisterRow[];
  partial: RegisterRow[];
  open: RegisterRow[];
}

export const STATUS_ROWS: readonly { id: RegisterStatus; label: string }[];
export function classifyRegisterRow(recommendation: string, note: string): RegisterStatus;
export function parseRegister(markdown: string): { areas: RegisterArea[]; rows: RegisterRow[] };
export function registerCounts(rows: RegisterRow[]): RegisterCounts;
export function renderStatusDoc(registerMarkdown: string): string;
