/** Wording helper for plain-language mode (R78): pick the plain phrase when it is on. */
export function pickPlain(plainMode: boolean, plainText: string, standardText: string): string {
  return plainMode ? plainText : standardText;
}

/** Optional short clarification shown under a term in plain-language mode. */
export function plainHint(plainMode: boolean, hint: string): string | null {
  return plainMode ? hint : null;
}
