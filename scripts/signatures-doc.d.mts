import type { SignatureDisposition, SignatureFamily } from '../packages/core/src/fileSignatures';

export interface DispositionRow {
  id: SignatureDisposition;
  label: string;
  meaning: string;
}

export interface SignaturesData {
  policy: {
    origin: string;
    status: string;
    patchScope: string;
    evidence: string;
    confidence: string;
    limitations: string;
    retrievedAt: string | null;
  };
  families: Array<{ id: SignatureFamily; label: string }>;
  signatures: Array<{
    id: string;
    label: string;
    family: SignatureFamily;
    container: string;
    ext: string[];
    disposition: SignatureDisposition;
    magic: string;
    reason: string;
  }>;
}

export const DISPOSITION_ROWS: readonly DispositionRow[];
export function renderSignaturesDoc(data: SignaturesData): string;
