import { parseMarkerTime } from './replays';
import { GOAL_LABELS, type Goal } from './types';

/** Form-level validation shared by the UI and its tests. Each function returns a list of problems. */

export interface FieldError {
  field: string;
  message: string;
}

export interface ProfileDraft {
  tag: string;
  platform: string;
  region: string;
  controls: string;
  legendIds: string[];
  goal: Goal | '';
  weeklySessionTarget: number;
}

export function validateProfileDraft(draft: ProfileDraft): FieldError[] {
  const errors: FieldError[] = [];
  const tag = draft.tag.trim();
  if (tag.length < 2) errors.push({ field: 'tag', message: 'Enter the tag you play under (at least 2 characters).' });
  if (tag.length > 32) errors.push({ field: 'tag', message: 'Keep the tag under 32 characters.' });
  if (draft.goal === '' || !(draft.goal in GOAL_LABELS)) errors.push({ field: 'goal', message: 'Pick a goal so the plan knows what to optimise for.' });
  if (!Number.isFinite(draft.weeklySessionTarget) || draft.weeklySessionTarget < 1 || draft.weeklySessionTarget > 14) {
    errors.push({ field: 'weeklySessionTarget', message: 'Sessions per week must be between 1 and 14.' });
  }
  if (draft.legendIds.length > 3) errors.push({ field: 'legendIds', message: 'Pick up to three legends to start with.' });
  return errors;
}

export interface MarkerDraft {
  at: string;
  tag: string;
  text: string;
}

export interface ReplayNoteDraft {
  title: string;
  summary: string;
  nextAction: string;
  markers: MarkerDraft[];
}

export function validateReplayNoteDraft(draft: ReplayNoteDraft): FieldError[] {
  const errors: FieldError[] = [];
  if (draft.title.trim().length < 3) errors.push({ field: 'title', message: 'Give the note a title (at least 3 characters).' });
  if (draft.summary.trim().length === 0 && draft.markers.every((m) => m.text.trim() === '')) {
    errors.push({ field: 'summary', message: 'Write a short summary or at least one marker.' });
  }
  draft.markers.forEach((marker, index) => {
    const hasTime = marker.at.trim() !== '';
    if (hasTime && parseMarkerTime(marker.at) === null) {
      errors.push({ field: `markers.${index}.at`, message: `Marker ${index + 1}: time must look like 1:23 or a number of seconds.` });
    }
    if (marker.text.trim().length === 0) {
      errors.push({ field: `markers.${index}.text`, message: `Marker ${index + 1}: write what happened.` });
    }
  });
  return errors;
}

export interface RankedSetDraft {
  result: 'win' | 'loss' | '';
  tilt: number;
}

export function validateRankedSetDraft(draft: RankedSetDraft): FieldError[] {
  const errors: FieldError[] = [];
  if (draft.result !== 'win' && draft.result !== 'loss') errors.push({ field: 'result', message: 'Choose win or loss.' });
  if (!Number.isInteger(draft.tilt) || draft.tilt < 1 || draft.tilt > 5) errors.push({ field: 'tilt', message: 'Focus rating must be between 1 and 5.' });
  return errors;
}

export function validateIntention(text: string): FieldError[] {
  const errors: FieldError[] = [];
  if (text.trim().length > 160) errors.push({ field: 'intention', message: 'Keep the intention under 160 characters.' });
  return errors;
}

/** True when a string is a safe http(s) URL — used before rendering any external link. */
export function isSafeExternalUrl(url: string): boolean {
  if (/[\s\u0000-\u001f]/.test(url)) return false;
  return /^https?:\/\/[^/?#\s]+/i.test(url);
}
