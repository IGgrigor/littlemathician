import type { Level } from './questions';

export type { Level };

/** Game rules. */
export const START_SECONDS = 60;
export const BONUS_SECONDS = 10; // added for each correct answer
export const PENALTY_SECONDS = 5; // removed for each wrong answer (stops random tapping)
export const MAX_SECONDS = 90; // the clock can never hold more than this
export const SHIELD_STREAK = 5; // right answers in a row that earn a shield
export const SHIELD_SECONDS = 10; // while shielded, wrong answers cost no time

/** Golden questions: a surprise question worth more points. */
export const GOLDEN_CHANCE = 0.1; // about 1 question in 10
export const GOLDEN_POINTS = 2; // a normal right answer is 1 point
export const GOLDEN_AFTER = 3; // never one of the first questions

/**
 * Three stars per game, one for each goal: speed (points), care (accuracy)
 * and focus (a shield). The points goals are first guesses: tune them after
 * watching kids play.
 */
export const POINTS_GOAL: Record<Level, number> = { easy: 20, medium: 15, hard: 12 };
export const ACCURACY_GOAL = 80; // percent right
export const ACCURACY_MIN_ANSWERS = 10; // so 2 lucky answers and "End game" don't count

export interface GameStats {
  points: number;
  correct: number;
  wrong: number;
  bestStreak: number; // most right answers in a row
}

export interface StarGoal {
  key: 'points' | 'accuracy' | 'shield';
  earned: boolean;
  /** What the goal is, e.g. "20 points". */
  label: string;
  /** How close the player got, e.g. "14/20". */
  progress: string;
}

export function starGoals(level: Level, s: GameStats): StarGoal[] {
  const pointsGoal = POINTS_GOAL[level];
  const answers = s.correct + s.wrong;
  const accuracy = answers ? Math.round((s.correct / answers) * 100) : 0;
  const enoughAnswers = answers >= ACCURACY_MIN_ANSWERS;
  const shield = s.bestStreak >= SHIELD_STREAK;
  return [
    {
      key: 'points',
      earned: s.points >= pointsGoal,
      label: `${pointsGoal} points`,
      progress: `${Math.min(s.points, pointsGoal)}/${pointsGoal}`,
    },
    {
      key: 'accuracy',
      earned: enoughAnswers && accuracy >= ACCURACY_GOAL,
      label: `${ACCURACY_GOAL}%+ right`,
      progress: enoughAnswers ? `${accuracy}%` : `${answers}/${ACCURACY_MIN_ANSWERS} answers`,
    },
    {
      key: 'shield',
      earned: shield,
      label: '🛡️ Shield',
      progress: `${Math.min(s.bestStreak, SHIELD_STREAK)}/${SHIELD_STREAK} in a row`,
    },
  ];
}

export interface LevelInfo {
  name: string;
  ages: string;
  skills: string;
  emoji: string;
  color: string;
  shade: string;
}

export const LEVEL_ORDER: Level[] = ['easy', 'medium', 'hard'];

export const LEVELS: Record<Level, LevelInfo> = {
  easy: {
    name: 'Easy',
    ages: 'Ages 5–7',
    skills: 'Add & take away to 20',
    emoji: '🐣',
    color: '#22A06B',
    shade: '#17784F',
  },
  medium: {
    name: 'Medium',
    ages: 'Ages 8–10',
    skills: '+ − × ÷ up to 100',
    emoji: '🦊',
    color: '#EA7A00',
    shade: '#B45D00',
  },
  hard: {
    name: 'Hard',
    ages: 'Ages 10–12',
    skills: 'Powers, roots & big numbers',
    emoji: '🦉',
    color: '#7C4DFF',
    shade: '#5A2FD6',
  },
};

export function isLevel(value: unknown): value is Level {
  return value === 'easy' || value === 'medium' || value === 'hard';
}
