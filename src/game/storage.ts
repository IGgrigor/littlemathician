import AsyncStorage from '@react-native-async-storage/async-storage';

import type { Level } from './questions';

export type BestScores = Record<Level, number>;

const KEY = 'littlemathician.bestScores.v1';
const EMPTY: BestScores = { easy: 0, medium: 0, hard: 0 };

export async function loadBestScores(): Promise<BestScores> {
  try {
    const raw = await AsyncStorage.getItem(KEY);
    if (!raw) return { ...EMPTY };
    const parsed = JSON.parse(raw) as Partial<BestScores>;
    return {
      easy: Number(parsed.easy) || 0,
      medium: Number(parsed.medium) || 0,
      hard: Number(parsed.hard) || 0,
    };
  } catch {
    return { ...EMPTY };
  }
}

/** Clears the best scores (from "Reset stats"). */
export async function resetBestScores(): Promise<void> {
  await AsyncStorage.removeItem(KEY).catch(() => {});
}

/** Saves the score if it beats the level's best. Never throws. */
export async function recordScore(
  level: Level,
  score: number,
): Promise<{ best: number; isNewBest: boolean }> {
  const scores = await loadBestScores();
  if (score <= scores[level]) return { best: scores[level], isNewBest: false };
  scores[level] = score;
  try {
    await AsyncStorage.setItem(KEY, JSON.stringify(scores));
  } catch {
    // Storage failure shouldn't break the game; the record just isn't kept.
  }
  return { best: score, isNewBest: true };
}
