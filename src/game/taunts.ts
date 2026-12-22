import type { Level } from './questions';

// Cheeky reactions to a run of wrong answers. The tone grows with the age
// range: silly for little ones (who take sarcasm literally), properly
// sarcastic for 10–12-year-olds.

export interface Taunt {
  emoji: string;
  text: string;
}

/** Show a taunt on every Nth wrong answer in a row (3, 6, 9...). */
export const TAUNT_EVERY = 3;

export const TAUNTS: Record<Level, Taunt[]> = {
  easy: [
    { emoji: '🚀', text: 'Houston, we have a problem!' },
    { emoji: '🙈', text: 'Oopsie-daisy!' },
    { emoji: '✋', text: 'Fingers are allowed!' },
    { emoji: '🍪', text: 'Brain needs a snack?' },
    { emoji: '🐢', text: 'Slow down, speedy!' },
  ],
  medium: [
    { emoji: '🚀', text: 'Houston, we have a problem' },
    { emoji: '🤓', text: 'Fun fact: 1 + 1 = 2' },
    { emoji: '🧮💨', text: 'Did your calculator run away?' },
    { emoji: '😭', text: 'The numbers are crying' },
    { emoji: '😱', text: 'Plot twist: math is real' },
  ],
  hard: [
    { emoji: '🚀', text: 'Houston, we have a problem' },
    { emoji: '👏👏👏', text: 'Bravo…' },
    { emoji: '🏫', text: 'Get back to school!' },
    { emoji: '🙃', text: 'Wow. Just… wow.' },
    { emoji: '🧐', text: 'Einstein is concerned' },
  ],
};

/** A random taunt for the level, never the same one twice in a row. */
export function pickTaunt(level: Level, previous?: Taunt | null): Taunt {
  const options = TAUNTS[level].filter((t) => t !== previous);
  return options[Math.floor(Math.random() * options.length)];
}
