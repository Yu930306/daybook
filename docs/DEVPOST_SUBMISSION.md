# Devpost submission text — Daybook

Copy these fields into the submission form at
https://firebasehybridaihackathon.devpost.com/ (fill in the two URLs after
the repo is public and the video is uploaded).

## Title

Daybook — a journal that thinks on-device first

## Tagline

Private AI journaling with Firebase AI Logic hybrid inference: instant
reflections on Gemini Nano, deep insight in the cloud only when you ask.

## Platform

Web / Chrome (Best Web/Chrome category).

## How I used Firebase AI Logic

Daybook is built around one question: where should each AI answer run?
A pure routing function (`src/ai/router.ts`, 17 unit tests) decides, and
Firebase AI Logic executes the decision:

- **Quick reflections** use a hybrid model instance —
  `getGenerativeModel(ai, { mode })` with the router's `InferenceMode`
  (`prefer_on_device` in Balanced mode, `only_on_device` in Private
  mode). Gemini Nano answers in the browser, with structured JSON output
  (mood + one sentence + tags). The SDK falls back to the cloud on its
  own when Nano is unavailable.
- **Weekly digest and Ask your journal** use a cloud model
  (`gemini-2.5-flash`, name overridable by Remote Config) because they
  read a week of entries at once.
- Every answer carries a badge showing which engine answered, the latency,
  and one sentence explaining why — the user always sees where their
  words went.

Other Firebase products: **Firestore** (entries mirrored per anonymous
user, offline persistence on), **Authentication** (anonymous sign-in, no
name or email), **Remote Config** (cloud model name, default privacy
mode, digest flag), **App Check** (reCAPTCHA Enterprise when configured;
debug token in local dev, as the rules allow).

## Description (long)

Journaling is the most private thing most people type — and most AI
journals send every word to a server just to tell you how your day went.
Daybook flips the default. It is a web journal that thinks on-device
first, built with Firebase AI Logic hybrid inference.

When you save an entry, Gemini Nano reads it in your browser and answers
in under a second with a mood, one warm sentence, and a few tags. The
text never leaves the device, it works offline, and it costs nothing.
When you want the bigger picture — a weekly digest, or "what kept
worrying me this week?" — Daybook uses the cloud model, but only when
you press the button, and only over the last seven days. Switch to
Private mode and the cloud features pause with a plain explanation
instead of quietly sending text.

The hybrid routing is the product, not a demo toggle: a pure, tested
policy weighs privacy setting, connectivity, entry length and Nano
availability, and the UI explains every decision. The app is a complete
product — writing, history, weekly insight, privacy controls, sync
across devices, offline support — not a proof of concept.

## Value proposition

For anyone who wants AI reflection without handing their inner life to a
server: people journaling about health, work stress or relationships;
people in low-connectivity places; and anyone who simply believes the
default for private thoughts should be "stays on the device".

## What I built during the submission period

The entire application is new, built 2026-11-29 for this hackathon:
React + TypeScript + Vite web app, hybrid routing policy with unit tests,
Firebase AI Logic integration (hybrid + cloud), Firestore sync with
offline persistence, anonymous auth, Remote Config, App Check wiring,
and documentation (setup guide, demo script). No pre-existing code.

## Testing instructions

1. Open the hosted demo link (or run locally: `npm install`, copy
   `.env.example` to `.env` with the Firebase keys from
   `docs/SETUP_FIREBASE.md`, `npm run dev`).
2. The app seeds three sample entries on first run — delete them with
   the Delete button if you prefer a clean start.
3. Save an entry: the reflection badge should read **On-device · Gemini
   Nano** (Chrome 139+ desktop, on-device model enabled — see setup
   guide). Anywhere else, the cloud answers instead and the badge says so.
4. DevTools → Network → Offline, then save an entry: the reflection
   still works on-device.
5. Switch to Private mode and press **Generate digest**: it refuses with
   a plain explanation instead of sending anything.
6. `npm test` runs the 17 router unit tests; `npm run build` type-checks
   and builds.

No login is required and no API keys are in the repository. The demo
video (≤3 min) shows all of the above running.
