# Little Mathician

A timed math game for kids, ages 5–12, for iOS and Android. Built with Expo and React Native.

## How it plays

- **Title:** on the home screen, a magic wand 🪄 writes "Little Mathician" letter by letter in the Fredoka font (free, SIL Open Font License), leaving sparkles. It draws a dotted sparkle line under it and flies off, then the + − × ÷ tiles appear with a "poof". It plays once per app launch; after that the letters wave now and then. Tap the title to write it again. With the phone's "Reduce motion" setting on, it just appears. Code: `src/components/AnimatedTitle.tsx`.
- **Settings** (⚙️ on the home screen) has the sound switch, **How to play** and **Profile & stats**.
- **Profile & stats** (the profile button on the home screen): name, age, an Edit button, and **My stats**, which are saved after every game, on the device only. My stats has:
  - totals: games, right answers, stars, magic questions, shields, time played (pauses don't count)
  - records: best score per level, longest streak
  - **How I'm doing:** % right for each kind of question (green from 80%, orange below, grey under 5 answers)
  - a bar chart of the last 10 games
  - **Reset stats**, which also clears the best scores. Code: `src/game/stats.ts`, `src/app/me.tsx`.
- Choose **Easy** (ages 5–7), **Medium** (ages 8–10) or **Hard** (ages 10–12).
- You start with **60 seconds**. Each right answer adds **10 seconds** and each wrong answer takes away **5**.
- The clock never holds more than **90 seconds**. Near the cap, a right answer only tops it up to 90.
- **5 right in a row** earns a 🛡️ **shield**: for 10 seconds, wrong answers cost no time. Every further 5 in a row resets it to a full 10 seconds (it doesn't stack), and pausing freezes it.
- Each right answer is **1 point**. About 1 question in 10 is a gold ✨ **magic question** worth **2 points**, with its own sound. It never comes in the first 3 questions or twice in a row.
- 🔥 **Streak:** from 2 right in a row, a 🔥 counter shows the streak, and the right-answer chime climbs a little higher with each one.
- **Mascot:** the level's animal (🐣 🦊 🦉) sits above the question. It hops on right answers, wobbles on wrong ones, and wears a face for its mood: 😎 during a shield, 🤩 on a magic question, 😰 when time is low. The cheeky messages come out of its speech bubble.
- **Stars:** every game can earn 3 ⭐, one per goal, and the results screen shows how close each one was:
  - **Points:** reach the level's goal (Easy 20, Medium 15, Hard 12; `POINTS_GOAL` in `src/game/levels.ts`, first guesses to tune).
  - **Accuracy:** 80% or more right, with at least 10 answers (so 2 lucky answers and End game don't count).
  - **Shield:** 5 right in a row at least once.

  With all 3 stars, the level's animal gets a magician's hat 🎩 on the results screen. A new record ("Abracadabra!") gets confetti and a fanfare.
- Questions are generated randomly while you play, so they never run out.
- The best score (points) for each level is saved on the device, after every right answer, so a record is never lost. **End game** in the pause menu still counts the score and shows the results ("Game ended early").
- **Privacy:** the very first screen is a short privacy notice for grown-ups, followed by the full policy, with a **Continue** button. It's shown once (also to current players, once), and it's in **Settings → Privacy** anytime. The text is in `src/legal/privacyPolicy.ts`, the one source for both the app and the public web page: after any change, update `LAST_UPDATED` and run `node --experimental-strip-types scripts/make-privacy-page.mjs`, which writes `docs/privacy-policy.html`. Host that page publicly (for example GitHub Pages from `docs/`) and put its URL in App Store Connect and Play Console. The policy must stay true: adding analytics, ads, accounts, online features or crash reporting means updating it (and the store forms) first.
- **Profile:** the first launch asks for a nickname and birth year, once. The year buttons cover ages 4–15 this year, with **Older than 15** and **Younger than 4** for everyone else. Those two are saved as "born in that year or earlier" (or "or later") rather than a fixed age group, so the age still goes up each year. After the profile, a **How to play** screen explains the rules, also once. The level that suits the player's age gets a "FOR YOU" tag, and results greet them by name. The profile button on the home screen leads to it (Edit), and so does Settings. **It's stored only on the device and never sent anywhere.** If that changes, children's privacy rules such as COPPA and GDPR apply: parental consent, a privacy policy, and so on.
- Three wrong answers in a row bring up a cheeky message and a sad trombone. They come back at 6, 9 and so on. The tone depends on the level: silly on Easy, cheeky on Medium, sarcastic on Hard. The messages are in `src/game/taunts.ts`.
- Right answers, wrong answers and running out of time each play a short sound. Sounds follow the phone's silent switch, and they can be turned off in **Settings** (the ⚙️ button on the home screen, which shows a 🔇 badge while muted) or in the pause menu. Both use the same setting, and the choice is saved. To change them, edit and run `node scripts/make-sounds.mjs`, which writes `assets/sounds/*.wav`.

| Level  | Questions |
| ------ | --------- |
| Easy   | Adding within 20, taking away from 20 or less |
| Medium | Two-digit + and −, times tables to 10×10, exact division, `? + 7 = 15`, missing sign (`35 ? 7 = 5`) |
| Hard   | Three-digit + and −, tables to 12×12, 2-digit × 1-digit, division, missing numbers, order of operations (`4 + 3 × 5`), powers (`7²`, `5³`, `2¹⁰`), roots (`√144`, `∛64`), missing sign with big numbers or order of operations (`4 + 48 ? 8 = 10`) |

**Missing sign** questions (about 1 in 8 on Medium and Hard) have + − × ÷ as the four answers, always in that order. The generator only asks ones where exactly one sign works, so `2 ? 2 = 4` (+ and ×) never comes up. They're never two in a row.

The rules (timer values) are in `src/game/levels.ts`. The question mix is in `src/game/questions.ts`.

## Run it

```sh
npm install
npx expo start
```

Install **Expo Go** on your phone from the App Store or Google Play and scan the QR code. Your phone and computer must be on the same Wi-Fi network.

## Project layout

```
src/app/          screens (Expo Router): index = home, profile (edit), me (profile & stats), rules (how to play), settings, game, results
src/game/         question generator, rules and levels, saved best scores
src/components/   AnimatedTitle, ChunkyButton, Mascot, SpeechBubble, Confetti, PopIn and FloatingBadge animations
src/theme.ts      colors
```

## Checks

```sh
npx tsc --noEmit
npx expo lint
```
