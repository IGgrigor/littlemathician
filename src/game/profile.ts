import { useSyncExternalStore } from 'react';
import AsyncStorage from '@react-native-async-storage/async-storage';

import type { Level } from './questions';

// The player's profile. Stored ONLY on this device; it is never sent anywhere.
// (If that ever changes, children's-privacy rules such as COPPA/GDPR apply:
// parental consent, a privacy policy, etc.)

export interface Profile {
  name: string;
  birthYear: number;
  /**
   * Set when the player picked "Younger than 4" or "Older than 15": birthYear is
   * then the nearest year, e.g. "born 2023 or later". Keeping a year (not a fixed
   * age group) means the age still goes up each year.
   */
  approx?: 'orLater' | 'orEarlier';
}

export const NAME_MAX_LENGTH = 14;
/** Ages offered on the birth-year screen (the age they turn this year). */
export const MIN_AGE = 4;
export const MAX_AGE = 15;

/** The birth-year screen's answer: a year, or one of the two catch-all buttons. */
export type AgeChoice = number | 'younger' | 'older';

/** The answer to show as selected when editing a saved profile. */
export function choiceFromProfile(profile: Profile | null): AgeChoice | null {
  if (!profile) return null;
  const thisYear = currentYear();
  if (profile.birthYear > thisYear - MIN_AGE) return 'younger';
  if (profile.birthYear < thisYear - MAX_AGE) return 'older';
  return profile.birthYear;
}

/** What to save for an answer. `previous` keeps an "or later/earlier" that is still shown as a year. */
export function birthFromChoice(choice: AgeChoice, previous: Profile | null): Pick<Profile, 'birthYear' | 'approx'> {
  const thisYear = currentYear();
  if (choice === 'younger') return { birthYear: thisYear - MIN_AGE + 1, approx: 'orLater' };
  if (choice === 'older') return { birthYear: thisYear - MAX_AGE - 1, approx: 'orEarlier' };
  if (previous && previous.birthYear === choice && previous.approx) return { birthYear: choice, approx: previous.approx };
  return { birthYear: choice };
}

const KEY = 'littlemathician.profile.v1';

interface ProfileState {
  loaded: boolean;
  profile: Profile | null;
}

let state: ProfileState = { loaded: false, profile: null };
const listeners = new Set<() => void>();
const emit = () => listeners.forEach((listener) => listener());

export function currentYear(): number {
  return new Date().getFullYear();
}

/** The age the player turns this year. */
export function ageThisYear(birthYear: number): number {
  return currentYear() - birthYear;
}

/** The level that suits the player's age. */
export function suggestedLevel(profile: Profile | null): Level | null {
  if (!profile) return null;
  const age = ageThisYear(profile.birthYear);
  if (age <= 7) return 'easy';
  if (age <= 10) return 'medium';
  return 'hard';
}

function parse(raw: string | null): Profile | null {
  if (!raw) return null;
  try {
    const p = JSON.parse(raw) as Partial<Profile>;
    const name = typeof p.name === 'string' ? p.name.trim().slice(0, NAME_MAX_LENGTH) : '';
    const year = Number(p.birthYear);
    if (!name || !Number.isInteger(year) || year < 1900 || year > currentYear()) return null;
    const approx = p.approx === 'orLater' || p.approx === 'orEarlier' ? p.approx : undefined;
    return approx ? { name, birthYear: year, approx } : { name, birthYear: year };
  } catch {
    return null;
  }
}

// Load once at startup.
AsyncStorage.getItem(KEY)
  .then((raw) => {
    if (state.loaded) return; // already saved during this session
    state = { loaded: true, profile: parse(raw) };
    emit();
  })
  .catch(() => {
    if (state.loaded) return;
    state = { loaded: true, profile: null };
    emit();
  });

export function saveProfile(profile: Profile) {
  const clean: Profile = { name: profile.name.trim().slice(0, NAME_MAX_LENGTH), birthYear: profile.birthYear };
  if (profile.approx) clean.approx = profile.approx;
  state = { loaded: true, profile: clean };
  emit();
  AsyncStorage.setItem(KEY, JSON.stringify(clean)).catch(() => {});
}

function subscribe(listener: () => void) {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

/** `loaded` is false until storage has answered; then `profile` is null on first launch. */
export function useProfile(): ProfileState {
  return useSyncExternalStore(subscribe, () => state);
}
