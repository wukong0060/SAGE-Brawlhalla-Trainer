/** Small, dependency-free random helpers shared by Library and Train. */

/**
 * Pick one item at random. When `excludeId` is given and there is more than
 * one candidate, the item with that id is left out so a reroll always changes
 * the result. `rng` is injectable so tests are deterministic.
 */
export function pickRandomItem<T extends { id: string }>(
  items: readonly T[],
  excludeId: string | null = null,
  rng: () => number = Math.random,
): T | null {
  if (items.length === 0) return null;
  let pool = items as readonly T[];
  if (excludeId !== null && items.length > 1) {
    const without = items.filter((item) => item.id !== excludeId);
    if (without.length > 0) pool = without;
  }
  const raw = rng();
  const clamped = Number.isFinite(raw) ? Math.min(0.999999999, Math.max(0, raw)) : 0;
  return pool[Math.floor(clamped * pool.length)] ?? null;
}
