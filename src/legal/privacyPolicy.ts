// The privacy policy: the ONE source for both the in-app Privacy screen and
// the public web page (docs/privacy-policy.html, made by
// `node --experimental-strip-types scripts/make-privacy-page.mjs`).
// When anything here changes, update LAST_UPDATED and re-run the script.
//
// It must stay true: if the app ever adds analytics, ads, accounts, online
// features or crash reporting, this policy (and the store forms) must change first.

export const APP_NAME = 'Little Mathician';
export const OWNER = 'Grigor Igitbashchyan';
export const CONTACT_EMAIL = 'grigor.igitbashyan@gmail.com';
export const LAST_UPDATED = '5 December 2026';

/** A paragraph, or a bullet list. */
export type Block = string | { bullets: string[] };

export interface Section {
  heading: string;
  blocks: Block[];
}

/** The short version, shown first on the in-app screen. */
export const SUMMARY: { emoji: string; text: string }[] = [
  { emoji: '🔒', text: 'Everything stays on your device. Nothing is sent to us or anyone else.' },
  { emoji: '🚫', text: 'No ads, no accounts, no tracking, no in-app purchases.' },
  { emoji: '🧒', text: "We don't collect any personal information from children." },
];

export const SECTIONS: Section[] = [
  {
    heading: 'Who we are',
    blocks: [
      `${APP_NAME} is a math game for children aged about 5 to 12. It is made by ${OWNER} ("we", "us"). If you have any question about this policy, write to ${CONTACT_EMAIL}.`,
    ],
  },
  {
    heading: 'The short version',
    blocks: [
      `${APP_NAME} does not collect, send or share any personal information. It works without an internet connection. Everything the app remembers is saved only on your device, where we cannot see it.`,
    ],
  },
  {
    heading: 'What the app saves on your device',
    blocks: [
      'To work, the app keeps a few things in its own storage on the device:',
      {
        bullets: [
          'the nickname the player types in (a nickname is fine, it does not need to be a real name);',
          'the birth year the player picks (or "younger than 4" / "older than 15"), used only to suggest a level;',
          'game results: best scores, stars and play statistics;',
          'settings, such as whether sound is on.',
        ],
      },
      'This information never leaves the device through the app. We do not have servers that receive it, and we cannot access, read or recover it.',
    ],
  },
  {
    heading: 'What we do not do',
    blocks: [
      {
        bullets: [
          'We do not collect personal information from anyone, including children.',
          'We do not show ads, and we do not use advertising or analytics services.',
          'We do not track players, inside the app or across other apps and websites.',
          'There are no accounts, chats, or ways to share content with other people.',
          'There are no in-app purchases.',
          "The app does not use the device's location, camera, microphone, contacts or photos.",
        ],
      },
    ],
  },
  {
    heading: 'Children',
    blocks: [
      `${APP_NAME} is made for children. Because we do not collect any personal information, there is nothing for a parent to review, and no data that we could sell or share. We built the app this way to respect children's privacy laws, such as COPPA in the United States and the GDPR in Europe and the UK.`,
    ],
  },
  {
    heading: 'Device backups and app stores',
    blocks: [
      "Your device may include the app's saved data in its own backup (for example iCloud or Google backup), depending on your device settings. Those backups are handled by Apple or Google under their own privacy policies; we cannot access them.",
      'Apple (App Store) and Google (Google Play) may share anonymous, combined statistics with us, such as the number of downloads or crash reports, if you allowed this in your device settings. These do not identify you, and they are covered by Apple’s and Google’s privacy policies.',
    ],
  },
  {
    heading: 'How to delete the data',
    blocks: [
      {
        bullets: [
          'Uninstalling the app deletes everything it saved on the device.',
          'In the app, Profile → Reset stats clears all scores and statistics, and Profile → Edit changes the nickname and birth year.',
        ],
      },
    ],
  },
  {
    heading: 'Changes to this policy',
    blocks: [
      'If this policy changes, the new version will be shown in the app and on our website, with a new "Last updated" date at the top. If we ever wanted to collect any information, we would ask for permission first, as the law requires.',
    ],
  },
  {
    heading: 'Contact',
    blocks: [`${OWNER}\nEmail: ${CONTACT_EMAIL}`],
  },
];
