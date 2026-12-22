import AsyncStorage from '@react-native-async-storage/async-storage';

import type { Kind, Level } from './questions';

// Totals across all games, for the "My stats" screen. Stored only on this
// device, like everything else (see profile.ts).

const KEY = 'littlemathician.stats.v1';
const RECENT_GAMES = 10;

export interface Tally {
  right: number;
  wrong: number;
}

export interface RecentGame {
  level: Level;
  points: number;
  stars: number;
}

export interface Stats {
  games: number;
  right: number;
  wrong: number;
  points: number;
  stars: number;
  magic: number; // magic (golden) questions answered right
  shields: number; // shields earned
  playMs: number; // time spent playing, pauses not counted
  bestStreak: number;
  byKind: Partial<Record<Kind, Tally>>;
  recent: RecentGame[]; // newest last
}

/** One finished game, as the game screen reports it. */
export interface GameRecord {
  level: Level;
  points: number;
  right: number;
  wrong: number;
  stars: number;
  magic: number;
  shields: number;
  playMs: number;
  bestStreak: number;
  byKind: Partial<Record<Kind, Tally>>;
}

export const EMPTY_STATS: Stats = {
  games: 0,
  right: 0,
  wrong: 0,
  points: 0,
  stars: 0,
  magic: 0,
  shields: 0,
  playMs: 0,
  bestStreak: 0,
  byKind: {},
  recent: [],
};

const num = (v: unknown) => (typeof v === 'number' && Number.isFinite(v) && v >= 0 ? v : 0);

export async function loadStats(): Promise<Stats> {
  try {
    const raw = await AsyncStorage.getItem(KEY);
    if (!raw) return { ...EMPTY_STATS };
    const p = JSON.parse(raw) as Partial<Stats>;
    const byKind: Partial<Record<Kind, Tally>> = {};
    for (const [kind, t] of Object.entries(p.byKind ?? {})) {
      byKind[kind as Kind] = { right: num(t?.right), wrong: num(t?.wrong) };
    }
    return {
      games: num(p.games),
      right: num(p.right),
      wrong: num(p.wrong),
      points: num(p.points),
      stars: num(p.stars),
      magic: num(p.magic),
      shields: num(p.shields),
      playMs: num(p.playMs),
      bestStreak: num(p.bestStreak),
      byKind,
      recent: Array.isArray(p.recent) ? p.recent.slice(-RECENT_GAMES) : [],
    };
  } catch {
    return { ...EMPTY_STATS };
  }
}

// Games are added one at a time, so two quick saves can't overwrite each other.
let queue: Promise<unknown> = Promise.resolve();

/** Adds a finished game to the totals. Never throws. */
export function recordGame(game: GameRecord): Promise<void> {
  const task = queue.then(async () => {
    const s = await loadStats();
    const byKind = { ...s.byKind };
    for (const [kind, t] of Object.entries(game.byKind)) {
      const before = byKind[kind as Kind] ?? { right: 0, wrong: 0 };
      byKind[kind as Kind] = { right: before.right + t.right, wrong: before.wrong + t.wrong };
    }
    const next: Stats = {
      games: s.games + 1,
      right: s.right + game.right,
      wrong: s.wrong + game.wrong,
      points: s.points + game.points,
      stars: s.stars + game.stars,
      magic: s.magic + game.magic,
      shields: s.shields + game.shields,
      playMs: s.playMs + game.playMs,
      bestStreak: Math.max(s.bestStreak, game.bestStreak),
      byKind,
      recent: [...s.recent, { level: game.level, points: game.points, stars: game.stars }].slice(-RECENT_GAMES),
    };
    await AsyncStorage.setItem(KEY, JSON.stringify(next));
  });
  queue = task.catch(() => {});
  return task.catch(() => {}); // a failed save just isn't counted
}

export async function resetStats(): Promise<void> {
  await queue;
  await AsyncStorage.removeItem(KEY).catch(() => {});
}
