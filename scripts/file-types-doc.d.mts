import type { FileSupport } from '../packages/core/src/types';

export interface SupportRow {
  id: FileSupport;
  label: string;
  meaning: string;
}

export interface FileTypesData {
  policy: unknown;
  categories: Array<{ id: string; label: string }>;
  types: Array<{ ext: string; label: string; category: string; support: FileSupport; note: string }>;
}

export const SUPPORT_ROWS: readonly SupportRow[];
export function renderFileTypesDoc(data: FileTypesData): string;
