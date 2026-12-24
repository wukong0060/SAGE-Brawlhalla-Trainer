import { describe, expect, it } from 'vitest';
import { BOT_TIERS } from '@sage-forge/content';
import { botLadderProgress, ladderComplete, nextBotTier, type BotAttempt } from '../src/index';
import { at } from './helpers';

function attempt(id: string, tierId: string, day: number, passed: boolean): BotAttempt {
  return { id, tierId, at: at(day).toISOString(), passed, note: '' };
}

describe('Chosen-bot ladder', () => {
  it('starts with only the first gate unlocked', () => {
    const progress = botLadderProgress([], BOT_TIERS);
    expect(progress.map((p) => p.unlocked)).toEqual([true, false, false, false, false]);
    expect(progress[1]!.blockedBy).toBe(BOT_TIERS[0]!.id);
    expect(nextBotTier(progress)?.tier.id).toBe(BOT_TIERS[0]!.id);
    expect(ladderComplete(progress)).toBe(false);
  });

  it('unlocks the next gate once the required passes are recorded', () => {
    const progress = botLadderProgress(
      [attempt('a1', 'bot-still', 20, true), attempt('a2', 'bot-still', 21, true), attempt('a3', 'bot-still', 22, false)],
      BOT_TIERS,
    );
    expect(progress[0]).toMatchObject({ passes: 2, attempts: 3, passed: true, unlocked: true });
    expect(progress[1]).toMatchObject({ unlocked: true, passed: false, blockedBy: null });
    expect(nextBotTier(progress)?.tier.id).toBe('bot-moving');
    expect(progress[1]!.lastAttemptAt).toBeNull();
    expect(progress[2]!.unlocked).toBe(false);
  });

  it('does not unlock a gate from failed attempts', () => {
    const progress = botLadderProgress([attempt('a1', 'bot-still', 20, false), attempt('a2', 'bot-still', 21, false)], BOT_TIERS);
    expect(progress[0]!.passed).toBe(false);
    expect(progress[1]!.unlocked).toBe(false);
  });

  it('reports completion when every gate is passed', () => {
    const attempts = BOT_TIERS.flatMap((tier) =>
      Array.from({ length: tier.passesRequired }, (_, i) => attempt(`${tier.id}-${i}`, tier.id, 10 + i, true)),
    );
    const progress = botLadderProgress(attempts, BOT_TIERS);
    expect(progress.every((p) => p.passed && p.unlocked)).toBe(true);
    expect(nextBotTier(progress)).toBeNull();
    expect(ladderComplete(progress)).toBe(true);
    expect(ladderComplete([])).toBe(false);
  });

  it('sorts by tier order regardless of input order and ignores unknown tiers', () => {
    const progress = botLadderProgress([attempt('x', 'not-a-tier', 10, true)], [...BOT_TIERS].reverse());
    expect(progress.map((p) => p.order)).toEqual([1, 2, 3, 4, 5]);
    expect(progress[0]!.attempts).toBe(0);
  });
});
