# Demo video script — Daybook (≤ 3 minutes)

Record in Chrome 139+ on desktop, with the on-device model already
downloaded (see SETUP_FIREBASE.md step 4) and the three sample entries
present. Narrate in English, calm and plain. Total target: 2:30.

## 0:00–0:15 — The problem (screen: Daybook home)

> "Journaling is the most private thing most people type. But most AI
> journals send every word to a server just to tell you how your day went.
> Daybook doesn't. It thinks on-device first."

Show the header and the status bar: "Gemini Nano · ready", "Firebase
connected".

## 0:15–0:55 — Instant on-device reflection (screen: editor)

> "I write an entry, like I would tell a friend."

Type (or paste) a two-sentence entry about a long day. Press **Save
entry & reflect**.

> "The reflection comes back in under a second — a mood, one sentence,
> and tags. See the badge: On-device, Gemini Nano. The words never left
> this laptop."

Point at the badge and the latency ("0.8s"), then the "why" line under
the reflection.

## 0:55–1:25 — Offline still works (screen: DevTools offline)

> "Now I go offline."

DevTools → Network → Offline. Save a second short entry.

> "Still instant. The model lives in the browser, so a journal works on
> a plane, on a train, anywhere. Go back online."

DevTools → back online. Point at the status bar changing to Online and
the entry syncing ("2 of 5 entries synced").

## 1:25–2:00 — The cloud, only when you ask (screen: This week)

> "Quick reflections stay on-device. But a weekly digest needs to read
> seven days at once — that is a cloud job, so Daybook asks first."

Press **Generate digest**. Show the digest and its badge: "Cloud ·
Gemini".

> "Only the last seven days were sent, and only because I pressed the
> button."

Then type in Ask your journal: "What kept worrying me this week?"
Show the answer.

## 2:00–2:20 — Private mode means it (screen: privacy settings)

> "Switch to Private mode, and the cloud features pause instead of
> quietly sending text."

Click Private, press Generate digest — show the plain refusal message.

## 2:20–2:30 — Close (screen: home)

> "Daybook: a journal that thinks on-device first, built with Firebase
> AI Logic hybrid inference. Your words stay yours."

End card: repo URL + hosted demo URL.

## Recording notes

- 1080p, Chrome window at 1440×900, no other tabs visible.
- Keep the mouse still while the model answers; the latency badge is the
  proof.
- If Nano is still downloading on the demo machine, record the download
  once and cut it — never fake the badge.
- Upload to YouTube as **Public** (the contest requires a public link).
