# AGENTS.md — Quran Reading Tracker

Read this file completely before writing any code. Then read `PROGRESS_LOG.md`
to see exactly what previous phases already built. Then read the phase prompt
given to you for this session — it defines the scope for THIS session only.
Do not implement features from later phases even if they seem related or easy
to add while you're in there.

## What this project is

A personal, offline-first Expo/React Native app for tracking daily Quran
reading progress along two completely independent tracks:

- **Arabic reading** — tracked by Surah + Ruku
- **Bangla translation reading** — tracked by Surah + Ayat

Single local user, no accounts, no backend, no cloud, no internet dependency.
The code should still be clean enough that a stranger can clone the repo and
run it for themselves.

Current state: Phases 0–15 are complete (see `PROGRESS_LOG.md`). The app ships
as a standalone Android APK via EAS; the current download link is in
`README.md`. Implemented beyond the original v1 scope: reading history with
revert/delete, statistics, dark mode, configurable reminder time, JSON
backup/restore, Vitest unit tests, GitHub Actions CI, EAS build workflows,
and Android 13+ notification permission handling.

## Locked product decisions

These were explicitly decided by the project owner — do not deviate:

- **End of Quran behavior**: when a track's progress passes the last Ruku (Arabic)
  or last Ayat (Bangla) of Surah 114 (An-Nas), that track becomes **completed**.
  It freezes at Surah 114 / its last Ruku or Ayat and stops auto-advancing.
  The Home screen shows a completed state. The user must manually reset that
  track (start over at Surah 1) to begin a new reading cycle. There is no
  automatic loop back to Surah 1.
- **Daily reminder**: default time 18:30 (6:30 PM) local device time,
  approximating Maghrib in Dhaka; it is not solar-calculated. Since Phase 13
  the time is user-configurable in Settings (native time picker plus an
  ON/OFF toggle), and Settings shows notification-permission status with a
  test-notification button. Local scheduled notifications only — never push.
- **Streak definition**: a calendar day only counts toward the "consecutive
  reading days" streak if **both** Arabic and Bangla progress were updated
  that day. Updating only one track does not extend the streak.

## Tech stack

- Expo (SDK 57) + Expo Router (file-based routing)
- TypeScript, strict mode
- `@react-native-async-storage/async-storage` for persistence (not SQLite)
- `expo-notifications` for **local** scheduled reminders only — never push
- `@react-native-community/datetimepicker` for the reminder time picker
- `expo-sharing`, `expo-file-system`, `expo-document-picker`,
  `expo-clipboard` for backup/restore
- `vitest` for unit tests (`npm test`), `tsc --noEmit` for type checking
- Only add a dependency in the phase that actually needs it. Do not
  pre-install things "for later."

## Non-negotiable architecture rules

- Arabic progress and Bangla progress are separate data records. Logic for
  one must never read or mutate the other's data.
- All Quran structural data (surah names, ayat counts, ruku counts) comes
  from `data/quran-metadata.json` via a typed loader. Never hardcode or
  invent surah numbers, names, or counts in component code.
- Progress-mutation logic (advancing ruku/ayat, rolling over to the next
  surah, detecting completion) lives in plain TypeScript modules under
  `domain/`, with zero React or React Native imports, so it stays easy to
  reason about and test in isolation.
- All persistence goes through the storage layer in `services/`, never
  raw `AsyncStorage` calls scattered through components. This keeps a future
  swap (SQLite, cloud sync) to a small, known set of files.

## Code style

- No comments in code. Code should read clearly from naming alone. The one
  exception: a one-line comment directly above an unavoidable `any` or a
  genuinely non-obvious workaround, explaining why.
- Do not add configurability, abstraction, or extra features beyond what the
  current phase prompt asks for, even if it seems like a natural extension.
- Meaningful, descriptive names for files, functions, variables, components.
- Functional components and hooks only. No class components.

## Folder structure

```
app/                   Expo Router screens (file-based routing)
components/            Reusable presentational components
domain/                Pure business logic (no RN/React imports)
data/                  quran-metadata.json + typed loader
services/              Storage layer, notification scheduling, backup/restore
types/                 Shared TypeScript types
theme/                 Colors, spacing, light/dark theme definitions
__tests__/             Vitest unit tests
```

Do not deviate from this without a strong, stated reason.

## Testing constraints

- No Android emulator is used or available. Manual testing is done through
  Expo Go on a physical Android phone (`npx expo start`, live reload) and,
  for notification behaviour, the standalone preview APK — Expo Go cannot
  fully exercise Android 13+ notification permissions.
- Automated checks: `npm test` (Vitest) and `npx tsc --noEmit` must pass.
  GitHub Actions CI (`.github/workflows/ci.yml`) runs both on every push and
  pull request to `master`.
- `expo-notifications`: local scheduled notifications only. Push
  notifications are unsupported in Expo Go on Android since SDK 53 — this
  project never needs push, so don't add push tokens, permissions, or
  server-side notification code of any kind. The service deep-imports
  `expo-notifications/build/...` internals to avoid a push-token listener
  crash in Expo Go; re-verify those import paths on every SDK upgrade.
- `react-native-reanimated` (4.5.0) and `react-native-worklets` (0.10.0) are
  deliberately pinned below the versions `expo install --check` expects —
  the newer pair crashes Expo Go 57 on launch (see PROGRESS_LOG Phase 0
  follow-up). Do not run `expo install --fix` or upgrade these two without
  confirming Expo Go ships matching native versions.
- Don't assume `adb` or emulator-only debugging tools are available.

## Builds and CI

- EAS profiles live in `eas.json`: `preview` produces an installable APK,
  `production` an AAB. Remote version-code management with auto-increment.
- `.eas/workflows/build-apk.yaml` triggers an EAS APK build on every push
  and pull request to `master` — including docs-only changes. Be aware a
  push consumes EAS build quota.
- `.github/workflows/eas-build.yml` allows manual on-demand EAS builds from
  the GitHub UI (requires the `EXPO_TOKEN` repository secret).

## Out of scope until explicitly requested

Multiple daily reminders, monthly reading graphs, cloud sync, widgets,
bookmarking, verse notes, reading goals, Juz-based tracking, multiple
translations, user accounts, solar-calculated Maghrib times. These are
documented future ideas — don't scaffold for them speculatively.
(Backup/restore, history/statistics, dark mode and configurable reminder
time were on this list originally; all are implemented as of Phase 13.)

## End of every phase

1. Manually verify the acceptance criteria in the phase prompt actually work
   in Expo Go on a physical device (and in the preview APK when the phase
   touches notifications or native config).
2. Run `npm test` and `npx tsc --noEmit`; both must pass.
3. Append one entry to `PROGRESS_LOG.md` (format is in that file) describing
   what was built, files touched, any decisions or deviations, and anything
   the next phase needs to know.
4. Leave the working tree clean and suggest a commit message in the form
   `phase-N: short description`.
5. Ask the project owner to manually verify the phase on their phone. Only
   when the owner confirms everything works, commit the changes and push to
   GitHub. Do not push before that confirmation.
