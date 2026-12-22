// Generates the game's sound effects as small 16-bit mono WAV files.
// Run: node scripts/make-sounds.mjs   (writes to assets/sounds/)
import { mkdirSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const RATE = 44100;
const outDir = join(dirname(fileURLToPath(import.meta.url)), '..', 'assets', 'sounds');

function render(seconds, sampleAt) {
  const samples = new Float32Array(Math.round(seconds * RATE));
  for (let i = 0; i < samples.length; i++) samples[i] = sampleAt(i / RATE);
  return samples;
}

function toWav(samples, peak = 0.8) {
  const max = samples.reduce((m, s) => Math.max(m, Math.abs(s)), 0) || 1;
  const data = Buffer.alloc(samples.length * 2);
  samples.forEach((s, i) => data.writeInt16LE(Math.round((s / max) * peak * 32767), i * 2));
  const header = Buffer.alloc(44);
  header.write('RIFF', 0);
  header.writeUInt32LE(36 + data.length, 4);
  header.write('WAVE', 8);
  header.write('fmt ', 12);
  header.writeUInt32LE(16, 16); // PCM chunk size
  header.writeUInt16LE(1, 20); // PCM
  header.writeUInt16LE(1, 22); // mono
  header.writeUInt32LE(RATE, 24);
  header.writeUInt32LE(RATE * 2, 28); // byte rate
  header.writeUInt16LE(2, 32); // block align
  header.writeUInt16LE(16, 34); // bits per sample
  header.write('data', 36);
  header.writeUInt32LE(data.length, 40);
  return Buffer.concat([header, data]);
}

const TAU = Math.PI * 2;
// Quick fade-in so notes start without a click.
const attack = (t, ms = 4) => Math.min(1, t / (ms / 1000));

/** A bell-like note: fundamental plus soft overtones, decaying. */
function bell(t, freq, decay) {
  if (t < 0) return 0;
  const env = attack(t) * Math.exp(-t / decay);
  return env * (Math.sin(TAU * freq * t) + 0.35 * Math.sin(TAU * 2 * freq * t) + 0.12 * Math.sin(TAU * 3 * freq * t));
}

// Right: a happy rising two-note chime (E6 then A6).
const right = render(0.5, (t) => bell(t, 1318.5, 0.09) + bell(t - 0.09, 1760, 0.16));

// Wrong: a soft, low "bwomp" that slides down. Gentle, not a harsh buzzer.
const wrong = render(0.38, (t) => {
  const f0 = 240;
  const f1 = 150;
  const slide = Math.min(1, t / 0.3);
  // Integrate the falling frequency so the pitch glides smoothly.
  const phase = TAU * (f0 * t - ((f0 - f1) * slide * t) / 2);
  const env = attack(t, 8) * (t < 0.26 ? 1 : Math.max(0, 1 - (t - 0.26) / 0.12));
  // Rounded square-ish tone: odd harmonics, kept small.
  return env * (Math.sin(phase) + 0.25 * Math.sin(3 * phase) + 0.08 * Math.sin(5 * phase));
});

// Time's up: a friendly alarm-clock "ring-a-ling" (two bell notes struck
// back and forth quickly), then a fading tail. Not a sad "you lost" sound.
const timeUp = render(1.1, (t) => {
  const STRIKE = 0.07;
  const STRIKES = 9;
  let s = 0;
  for (let k = 0; k < STRIKES; k++) {
    const freq = k % 2 ? 1318.5 : 1046.5; // E6 / C6
    const loudness = 1 - (k / STRIKES) * 0.5; // the ringing winds down
    s += loudness * bell(t - k * STRIKE, freq, k === STRIKES - 1 ? 0.25 : 0.06);
  }
  return s;
});

// Sad trombone: "wah wah wah waaah". Four brassy notes, each a semitone
// lower; the last one droops and wobbles. Plays on 3 wrong answers in a row.
const trombone = (() => {
  const notes = [
    { f: 293.66, start: 0.0, len: 0.3 }, // D4
    { f: 277.18, start: 0.33, len: 0.3 }, // C#4
    { f: 261.63, start: 0.66, len: 0.3 }, // C4
    { f: 246.94, start: 0.99, len: 1.0, last: true }, // B3, held
  ];
  const phases = notes.map(() => 0);
  return render(2.05, (t) => {
    let s = 0;
    notes.forEach((n, i) => {
      const lt = t - n.start;
      if (lt < 0 || lt > n.len) return;
      const scoop = 1 - 0.04 * Math.exp(-lt / 0.05); // slide up into the note
      const vibrato = n.last ? 1 + 0.025 * Math.sin(TAU * 5 * lt) * Math.min(1, lt / 0.35) : 1;
      const droop = n.last ? 1 - 0.03 * (lt / n.len) : 1;
      phases[i] += (TAU * n.f * scoop * vibrato * droop) / RATE; // integrate so bends stay smooth
      const env = Math.min(1, lt / 0.03) * Math.min(1, (n.len - lt) / (n.last ? 0.3 : 0.06));
      // The "wah": the tone opens up bright and closes again, like a plunger mute.
      const open = 0.2 + 0.75 * Math.sin(Math.PI * (lt / n.len));
      let tone = 0;
      for (let k = 1; k <= 10; k++) tone += (Math.sin(k * phases[i]) * open ** (k - 1)) / k;
      s += env * tone;
    });
    return s;
  });
})();

// Shield on: a quick sparkly power-up arpeggio climbing C5-E5-G5-C6.
const shield = render(0.75, (t) => {
  const notes = [523.25, 659.25, 783.99, 1046.5];
  return notes.reduce(
    (s, f, i) => s + bell(t - i * 0.075, f, i === notes.length - 1 ? 0.22 : 0.1) * (0.8 + i * 0.1),
    0,
  );
});

// Streak chimes: the right-answer chime, a little higher for each right
// answer in a row (+2, +4, +5, +7 semitones). right.wav is the first one.
const STREAK_STEPS = [2, 4, 5, 7];
const streakChimes = STREAK_STEPS.map((semitones) => {
  const k = 2 ** (semitones / 12);
  return render(0.5, (t) => bell(t, 1318.5 * k, 0.09) + bell(t - 0.09, 1760 * k, 0.16));
});

// Golden question answered: a fast twinkly run up a pentatonic scale,
// ending on a long shimmer.
const golden = render(0.9, (t) => {
  const notes = [1046.5, 1174.66, 1318.5, 1567.98, 1760, 2093];
  let s = 0;
  notes.forEach((f, i) => {
    const last = i === notes.length - 1;
    s += bell(t - i * 0.045, f, last ? 0.35 : 0.07) * (last ? 1.1 : 0.7);
  });
  // A soft high shimmer on top of the last note.
  const lt = t - 0.225;
  if (lt > 0) s += 0.25 * Math.exp(-lt / 0.3) * Math.sin(TAU * 4186 * lt) * (0.6 + 0.4 * Math.sin(TAU * 18 * lt));
  return s;
});

// New record: a short "ta-da-daaa!" fanfare. Brassy notes G4 C5 E5, then a
// held C5+E5+G5+C6 chord with a little vibrato.
const record = (() => {
  const brass = (lt, f, len, vib) => {
    if (lt < 0 || lt > len) return 0;
    const env = Math.min(1, lt / 0.02) * Math.min(1, (len - lt) / 0.12);
    const wobble = vib ? 1 + 0.008 * Math.sin(TAU * 5.5 * lt) * Math.min(1, lt / 0.3) : 1;
    let tone = 0;
    for (let k = 1; k <= 6; k++) tone += Math.sin(TAU * k * f * wobble * lt) / (k * k * 0.6 + 0.4);
    return env * tone;
  };
  return render(1.5, (t) =>
    brass(t, 392, 0.14) +
    brass(t - 0.16, 523.25, 0.14) +
    brass(t - 0.32, 659.25, 0.14) +
    [523.25, 659.25, 783.99, 1046.5].reduce((s, f) => s + 0.6 * brass(t - 0.5, f, 1.0, true), 0),
  );
})();

mkdirSync(outDir, { recursive: true });
writeFileSync(join(outDir, 'right.wav'), toWav(right, 0.7));
writeFileSync(join(outDir, 'wrong.wav'), toWav(wrong, 0.6));
writeFileSync(join(outDir, 'time-up.wav'), toWav(timeUp, 0.6));
writeFileSync(join(outDir, 'sad-trombone.wav'), toWav(trombone, 0.65));
writeFileSync(join(outDir, 'shield.wav'), toWav(shield, 0.7));
streakChimes.forEach((chime, i) => writeFileSync(join(outDir, `right-${i + 2}.wav`), toWav(chime, 0.7)));
writeFileSync(join(outDir, 'golden.wav'), toWav(golden, 0.7));
writeFileSync(join(outDir, 'record.wav'), toWav(record, 0.65));
console.log('wrote the .wav files to', outDir);
