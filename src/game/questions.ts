// On-the-fly question generator. Nothing is stored: every question is built
// from random numbers, so the supply is endless.

export type Level = 'easy' | 'medium' | 'hard';

/** The four signs, as shown on screen. */
export const SIGNS = ['+', '−', '×', '÷'] as const;
export type Sign = (typeof SIGNS)[number];
/** An answer: a number, or a sign for "which sign is missing?" questions. */
export type Choice = number | Sign;

/** What a question practices, for the stats. */
export type Kind = 'add' | 'sub' | 'mul' | 'div' | 'missing' | 'sign' | 'order' | 'power' | 'root';

export interface Question {
  id: number;
  kind: Kind;
  /** What the player sees, e.g. "7 + 5 = ?", "? × 6 = 42" or "12 ? 4 = 3". */
  text: string;
  answer: Choice;
  /** Four unique options, one of which is the answer: non-negative numbers, or the four signs. */
  choices: Choice[];
}

interface Problem {
  kind: Kind;
  text: string;
  answer: number;
  /** Likely mistakes (off-by-one, wrong operation...) used as distractors. */
  near: number[];
}

type Generator = () => Problem;

/** Words for screen readers. */
export const SIGN_NAMES: Record<Sign, string> = { '+': 'plus', '−': 'minus', '×': 'times', '÷': 'divided by' };

export function randInt(min: number, max: number): number {
  return Math.floor(Math.random() * (max - min + 1)) + min;
}

function pick<T>(items: readonly T[]): T {
  return items[Math.floor(Math.random() * items.length)];
}

function shuffle<T>(items: readonly T[]): T[] {
  const a = [...items];
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}

// ---------- Problem builders ----------

function add(aMin: number, aMax: number, bMin: number, bMax: number): Problem {
  const a = randInt(aMin, aMax);
  const b = randInt(bMin, bMax);
  const s = a + b;
  return { kind: 'add', text: `${a} + ${b} = ?`, answer: s, near: [s + 1, s - 1, s + 10, s - 10] };
}

/** a − b with a in [aMin, aMax] and 1 ≤ b ≤ min(a, bMax): never negative. */
function sub(aMin: number, aMax: number, bMax = Infinity): Problem {
  const a = randInt(aMin, aMax);
  const b = randInt(1, Math.min(a, bMax));
  const d = a - b;
  return { kind: 'sub', text: `${a} − ${b} = ?`, answer: d, near: [d + 1, d - 1, d + 10, a + b] };
}

function mul(aMin: number, aMax: number, bMin: number, bMax: number): Problem {
  const a = randInt(aMin, aMax);
  const b = randInt(bMin, bMax);
  const p = a * b;
  return { kind: 'mul', text: `${a} × ${b} = ?`, answer: p, near: [a * (b + 1), a * (b - 1), (a + 1) * b, a + b] };
}

/** Always divides exactly: builds the dividend from divisor × quotient. */
function div(dMin: number, dMax: number, qMin: number, qMax: number): Problem {
  const d = randInt(dMin, dMax);
  const q = randInt(qMin, qMax);
  return { kind: 'div', text: `${d * q} ÷ ${d} = ?`, answer: q, near: [q + 1, q - 1, q + 2] };
}

function missingAddend(max: number): Problem {
  const x = randInt(1, max);
  const b = randInt(1, max);
  return { kind: 'missing', text: `? + ${b} = ${x + b}`, answer: x, near: [x + 1, x - 1, x + 2 * b] };
}

function missingSubtrahend(max: number): Problem {
  const a = randInt(10, max);
  const b = randInt(1, a - 1);
  const c = a - b;
  return { kind: 'missing', text: `${a} − ? = ${c}`, answer: b, near: [b + 1, b - 1, a + c] };
}

function missingFactor(max: number): Problem {
  const x = randInt(2, max);
  const b = randInt(2, max);
  return { kind: 'missing', text: `? × ${b} = ${x * b}`, answer: x, near: [x + 1, x - 1, b] };
}

/** Order of operations: multiplication comes first. */
function orderOfOps(): Problem {
  if (Math.random() < 0.5) {
    const a = randInt(1, 20);
    const b = randInt(2, 10);
    const c = randInt(2, 10);
    return { kind: 'order', text: `${a} + ${b} × ${c} = ?`, answer: a + b * c, near: [(a + b) * c, a + b + c] };
  }
  const a = randInt(2, 10);
  const b = randInt(2, 10);
  const c = randInt(1, a * b);
  return { kind: 'order', text: `${a} × ${b} − ${c} = ?`, answer: a * b - c, near: [a * (b - c), a * b + c] };
}

const SUPERSCRIPT = ['⁰', '¹', '²', '³', '⁴', '⁵', '⁶', '⁷', '⁸', '⁹'];
const superscript = (n: number) => [...String(n)].map((d) => SUPERSCRIPT[Number(d)]).join('');

/** Kid-sized powers: squares to 12², cubes to 5³, 2 to 2¹⁰, 3 to 3⁴, 10 to 10³. */
function power(): Problem {
  const [base, exp] = pick<() => [number, number]>([
    () => [randInt(2, 12), 2],
    () => [randInt(2, 12), 2],
    () => [randInt(2, 5), 3],
    () => [2, randInt(4, 10)],
    () => [3, 4],
    () => [10, randInt(2, 3)],
  ])();
  const value = base ** exp;
  return {
    kind: 'power',
    text: `${base}${superscript(exp)} = ?`,
    answer: value,
    // Classic mistakes: base × exponent, one power too many / too few.
    // (base + 1)ⁿ only for squares and cubes, or it gets absurdly big (3¹⁰).
    near: [base * exp, base ** (exp + 1), base ** (exp - 1), ...(exp <= 3 ? [(base + 1) ** exp] : [])],
  };
}

/** Square roots of perfect squares to 144, sometimes cube roots to 125. */
function root(): Problem {
  if (Math.random() < 0.75) {
    const n = randInt(2, 12);
    return { kind: 'root', text: `√${n * n} = ?`, answer: n, near: [n + 1, n - 1, (n * n) / 2] };
  }
  const n = randInt(2, 5);
  return { kind: 'root', text: `∛${n ** 3} = ?`, answer: n, near: [n + 1, n - 1, (n ** 3) / 3] };
}

// ---------- Missing sign: "12 ? 4 = 3" ----------

/** a op b, or NaN when it isn't a whole number (÷ that doesn't divide exactly). */
function apply(a: number, op: Sign, b: number): number {
  switch (op) {
    case '+':
      return a + b;
    case '−':
      return a - b;
    case '×':
      return a * b;
    case '÷':
      return b !== 0 && a % b === 0 ? a / b : NaN;
  }
}

const isPoint = (op: Sign) => op === '×' || op === '÷';

/** a op1 b op2 c, with × and ÷ before + and −. */
function apply3(a: number, op1: Sign, b: number, op2: Sign, c: number): number {
  if (isPoint(op2) && !isPoint(op1)) return apply(a, op1, apply(b, op2, c));
  return apply(apply(a, op1, b), op2, c);
}

interface SignProblem {
  text: string;
  answer: Sign;
}

/**
 * Keeps only questions where exactly one sign gives the result, so
 * "2 ? 2 = 4" (+ and ×) or "7 ? 1 = 7" (× and ÷) are never asked.
 */
function uniqueSign(result: number, evaluate: (op: Sign) => number): boolean {
  return Number.isInteger(result) && result >= 0 && SIGNS.filter((op) => evaluate(op) === result).length === 1;
}

/** Two numbers: "a ? b = c". Builds a, b around the chosen sign so the numbers fit it. */
function signPair(op: Sign, big: boolean): [number, number] {
  switch (op) {
    case '+':
      return big ? [randInt(100, 999), randInt(10, 999)] : [randInt(2, 50), randInt(2, 50)];
    case '−': {
      const a = big ? randInt(100, 1000) : randInt(10, 100);
      return [a, randInt(1, a - 1)];
    }
    case '×':
      return big ? [randInt(11, 30), randInt(2, 12)] : [randInt(2, 10), randInt(2, 10)];
    case '÷': {
      const d = big ? randInt(2, 12) : randInt(2, 10);
      const q = big ? randInt(2, 30) : randInt(2, 10);
      return [d * q, d];
    }
  }
}

function missingSign(big: boolean): SignProblem {
  for (;;) {
    const op = pick(SIGNS);
    const [a, b] = signPair(op, big);
    const result = apply(a, op, b);
    if (uniqueSign(result, (o) => apply(a, o, b))) return { text: `${a} ? ${b} = ${result}`, answer: op };
  }
}

/** Order of operations: "4 + 3 ? 5 = 19" (×, because it comes first). */
function missingSignInOrder(): SignProblem {
  for (;;) {
    const op = pick(SIGNS);
    const first = pick<Sign>(['+', '×']);
    const a = randInt(2, 12);
    const c = randInt(2, 10);
    // For ÷, make b a multiple of c so it divides exactly.
    const b = op === '÷' ? c * randInt(1, 6) : randInt(2, 12);
    const result = apply3(a, first, b, op, c);
    if (uniqueSign(result, (o) => apply3(a, first, b, o, c))) {
      return { text: `${a} ${first} ${b} ? ${c} = ${result}`, answer: op };
    }
  }
}

/**
 * How often each level asks "which sign?" (Easy doesn't: ages 5–7 mostly know
 * + and − only). 1/7 here works out to about 1 question in 8, because two
 * sign questions in a row are skipped.
 */
const SIGN_CHANCE: Record<Level, number> = { easy: 0, medium: 1 / 7, hard: 1 / 7 };

const SIGN_GENERATORS: Record<Level, (() => SignProblem)[]> = {
  easy: [],
  medium: [() => missingSign(false)],
  hard: [() => missingSign(false), () => missingSign(true), missingSignInOrder, missingSignInOrder],
};

// ---------- Level mixes (repeat an entry to make it more common) ----------

const GENERATORS: Record<Level, Generator[]> = {
  // Ages ~5–7: adding and taking away within 20.
  easy: [
    () => add(1, 10, 1, 10),
    () => add(1, 10, 1, 10),
    () => sub(2, 20, 10),
  ],
  // Ages ~8–10: two-digit + and −, times tables to 10, exact division.
  medium: [
    () => add(10, 99, 2, 99),
    () => sub(20, 100),
    () => mul(2, 10, 2, 10),
    () => mul(2, 10, 2, 10),
    () => div(2, 10, 1, 10),
    () => missingAddend(20),
  ],
  // Ages ~10–12: three-digit numbers, tables to 12, missing numbers,
  // order of operations, powers and roots.
  hard: [
    () => add(100, 999, 10, 999),
    () => sub(100, 1000),
    () => mul(2, 12, 2, 12),
    () => mul(11, 99, 2, 9),
    () => div(2, 12, 2, 12),
    () => missingFactor(12),
    () => missingSubtrahend(100),
    orderOfOps,
    power,
    root,
  ],
};

// ---------- Answer options ----------

export function makeChoices(answer: number, near: number[] = [], count = 4): number[] {
  const wrong = new Set<number>();
  const tryAdd = (n: number) => {
    if (wrong.size < count - 1 && Number.isInteger(n) && n >= 0 && n !== answer) wrong.add(n);
  };

  // At most two "likely mistake" options, so the rest stay unpredictable.
  shuffle(near).slice(0, 2).forEach(tryAdd);
  shuffle(answer >= 20 ? [-10, -2, -1, 1, 2, 10] : [-3, -2, -1, 1, 2, 3]).forEach((o) =>
    tryAdd(answer + o),
  );
  // Fallback: random nearby numbers. The range always has ≥ 3 valid values.
  const spread = Math.max(5, Math.round(answer * 0.2));
  while (wrong.size < count - 1) tryAdd(answer + randInt(-spread, spread));

  return shuffle([answer, ...wrong]);
}

let nextId = 1;

/** Builds a fresh question, avoiding an exact repeat of the previous one. */
export function generateQuestion(level: Level, previous?: Question): Question {
  // Sometimes "which sign is missing?". The sign buttons always stay in the
  // same order, + − × ÷, like keys on a calculator.
  if (Math.random() < SIGN_CHANCE[level] && previous?.choices[0] !== SIGNS[0]) {
    let problem: SignProblem;
    do {
      problem = pick(SIGN_GENERATORS[level])();
    } while (previous && problem.text === previous.text);
    return { id: nextId++, kind: 'sign', text: problem.text, answer: problem.answer, choices: [...SIGNS] };
  }

  let problem: Problem;
  let attempts = 0;
  do {
    problem = pick(GENERATORS[level])();
    attempts++;
  } while (previous && problem.text === previous.text && attempts < 10);

  return {
    id: nextId++,
    kind: problem.kind,
    text: problem.text,
    answer: problem.answer,
    choices: makeChoices(problem.answer, problem.near),
  };
}
