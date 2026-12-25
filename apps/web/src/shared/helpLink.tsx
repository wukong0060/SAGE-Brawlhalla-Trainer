import type { Go } from '../types';

/** Inline `?` link that opens the matching Help section (R93). */
export function HelpLink({ go, anchor, label }: { go: Go; anchor: string; label: string }) {
  return (
    <button type="button" className="help-link" title={label} aria-label={`Help: ${label}`} onClick={() => go('help', anchor)}>
      ?
    </button>
  );
}
