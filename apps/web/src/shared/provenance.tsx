import type { Provenance } from '@sage-forge/core';
import { statusLabel } from '@sage-forge/content';
import { Pill } from './ui';

/** Provenance badge (R59): shows whether content is forked-authored, community or verified, with details on hover. */
export function ProvenanceBadge({ provenance }: { provenance: Provenance }) {
  const tone = provenance.status === 'verified' ? 'good' : provenance.status === 'community' ? 'info' : 'accent';
  return (
    <span title={`${provenance.origin} · ${provenance.patchScope} · Confidence: ${provenance.confidence}. ${provenance.limitations}`}>
      <Pill tone={tone}>{statusLabel(provenance.status)}</Pill>
    </span>
  );
}
