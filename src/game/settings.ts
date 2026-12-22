import { useSyncExternalStore } from 'react';
import AsyncStorage from '@react-native-async-storage/async-storage';

// Sound on/off, shared app-wide and saved on the device.

const KEY = 'littlemathician.soundOn.v1';

let soundOn = true;
let changedByUser = false;
const listeners = new Set<() => void>();
const emit = () => listeners.forEach((listener) => listener());

// Load the saved choice once at startup. If the player already tapped the
// button before storage answered, their tap wins.
AsyncStorage.getItem(KEY)
  .then((value) => {
    if (value === null || changedByUser) return;
    soundOn = value === '1';
    emit();
  })
  .catch(() => {});

export function isSoundOn(): boolean {
  return soundOn;
}

export function setSoundOn(on: boolean) {
  changedByUser = true;
  soundOn = on;
  emit();
  AsyncStorage.setItem(KEY, on ? '1' : '0').catch(() => {});
}

function subscribe(listener: () => void) {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

/** Re-renders when sound is switched on or off. */
export function useSoundOn(): boolean {
  return useSyncExternalStore(subscribe, isSoundOn);
}

// ---- Things shown once: the privacy notice and "How to play" ----
// Both are first-launch steps; afterwards they're in Settings.

interface SeenState {
  loaded: boolean;
  seen: boolean;
}

/** A saved "has this been shown yet?" flag, shared app-wide. */
function createSeenFlag(key: string) {
  let state: SeenState = { loaded: false, seen: false };
  const flagListeners = new Set<() => void>();
  const emitFlag = () => flagListeners.forEach((listener) => listener());

  AsyncStorage.getItem(key)
    .then((value) => {
      if (state.loaded) return; // already marked during this session
      state = { loaded: true, seen: value === '1' };
      emitFlag();
    })
    .catch(() => {
      if (state.loaded) return;
      state = { loaded: true, seen: false };
      emitFlag();
    });

  const mark = () => {
    if (state.loaded && state.seen) return;
    state = { loaded: true, seen: true };
    emitFlag();
    AsyncStorage.setItem(key, '1').catch(() => {});
  };

  const subscribeFlag = (listener: () => void) => {
    flagListeners.add(listener);
    return () => {
      flagListeners.delete(listener);
    };
  };

  /** `loaded` is false until storage has answered. */
  const useFlag = (): SeenState => useSyncExternalStore(subscribeFlag, () => state);

  return { mark, useFlag };
}

const rulesFlag = createSeenFlag('littlemathician.rulesSeen.v1');
export const markRulesSeen = rulesFlag.mark;
export const useRulesSeen = rulesFlag.useFlag;

// Bump the key's version if the policy changes enough that players should see it again.
const privacyFlag = createSeenFlag('littlemathician.privacySeen.v1');
export const markPrivacySeen = privacyFlag.mark;
export const usePrivacySeen = privacyFlag.useFlag;
