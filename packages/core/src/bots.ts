import type { BotAttempt, BotTier } from './types';

export interface TierProgress {
  tier: BotTier;
  order: number;
  unlocked: boolean;
  passes: number;
  attempts: number;
  passed: boolean;
  blockedBy: string | null;
  lastAttemptAt: string | null;
}

/**
 * The Chosen-bot ladder: a fixed sequence of practice-bot gates.
 * A tier unlocks when the previous tier has the required number of passing attempts.
 */
export function botLadderProgress(attempts: readonly BotAttempt[], tiers: readonly BotTier[]): TierProgress[] {
  const ordered = [...tiers].sort((a, b) => a.order - b.order);
  const out: TierProgress[] = [];
  let previousPassed = true;
  let previousId: string | null = null;

  for (const tier of ordered) {
    const mine = attempts.filter((a) => a.tierId === tier.id).sort((a, b) => a.at.localeCompare(b.at));
    const passes = mine.filter((a) => a.passed).length;
    const passed = passes >= tier.passesRequired;
    out.push({
      tier,
      order: tier.order,
      unlocked: previousPassed,
      passes,
      attempts: mine.length,
      passed,
      blockedBy: previousPassed ? null : previousId,
      lastAttemptAt: mine.length > 0 ? mine[mine.length - 1]!.at : null,
    });
    previousPassed = passed;
    previousId = tier.id;
  }
  return out;
}

/** The tier the player should be working on, or null when the ladder is finished. */
export function nextBotTier(progress: readonly TierProgress[]): TierProgress | null {
  return progress.find((p) => p.unlocked && !p.passed) ?? null;
}

/** True when every tier is passed. */
export function ladderComplete(progress: readonly TierProgress[]): boolean {
  return progress.length > 0 && progress.every((p) => p.passed);
}

/**
 * Date each gate was passed: the timestamp of the passing attempt that reached the
 * tier's required count (R05). Derived from logged attempts; nothing extra is stored.
 */
export function botGatePassDates(attempts: readonly BotAttempt[], tiers: readonly BotTier[]): Record<string, string> {
  const ordered = [...tiers].sort((a, b) => a.order - b.order);
  const out: Record<string, string> = {};
  let previousPassed = true;
  let previousId: string | null = null;
  for (const tier of ordered) {
    if (!previousPassed) break;
    const passes = attempts
      .filter((a) => a.tierId === tier.id && a.passed)
      .sort((a, b) => a.at.localeCompare(b.at));
    if (passes.length >= tier.passesRequired) {
      out[tier.id] = passes[tier.passesRequired - 1]!.at;
      previousPassed = true;
      previousId = tier.id;
    } else {
      previousPassed = false;
      void previousId;
    }
  }
  return out;
}
