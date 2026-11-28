# Setting up Firebase for Daybook (about 5 minutes)

Daybook works without Firebase (demo mode: entries stay on the device),
but the AI features and cloud sync need a Firebase project. Any Google
account can create one on the free Spark plan — no card required.

## 1. Create the project

1. Go to the [Firebase console](https://console.firebase.google.com/) and
   click **Add project**.
2. Name it `daybook` (or anything). When asked, **do not** enable Google
   Analytics — Daybook does not use it.
3. Once the project exists, click **Build → AI Logic** in the left menu and
   follow the setup: choose the **Gemini Developer API** backend. This is
   the free tier the hackathon rules describe.

## 2. Register the web app and copy the keys

1. In **Project settings → General → Your apps**, click the web icon
   (`</>`) and register an app called `daybook-web`.
2. Copy the `firebaseConfig` values into a `.env` file in the project root:

```bash
cp .env.example .env
```

```env
VITE_FIREBASE_API_KEY=...
VITE_FIREBASE_AUTH_DOMAIN=....firebaseapp.com
VITE_FIREBASE_PROJECT_ID=...
VITE_FIREBASE_STORAGE_BUCKET=....appspot.com
VITE_FIREBASE_MESSAGING_SENDER_ID=...
VITE_FIREBASE_APP_ID=1:...:web:...
```

Never commit `.env` — it is in `.gitignore`. The keys are client keys
for your own project, but they still do not belong in a public repo.

## 3. Turn on the services Daybook uses

| Service | Where | What to do |
|---|---|---|
| Authentication | Build → Authentication → Get started | Enable the **Anonymous** provider |
| Firestore | Build → Firestore Database → Create database | Start in **production mode**, pick any location. Then set rules so a user can only read/write their own entries: |

```firestore
rules_version = '2';
service cloud.firestore {
  match /databases/{database}/documents {
    match /users/{userId}/entries/{entryId} {
      allow read, write: if request.auth != null && request.auth.uid == userId;
    }
  }
}
```

| Remote Config | Run → Remote Config | Optional. Daybook ships defaults (`cloud_model: gemini-2.5-flash`, `default_privacy: balanced`, `digest_enabled: true`). Add parameters with those exact names to change them without a deploy. |
| App Check | Build → App Check | Optional but recommended. Register the web app with **reCAPTCHA Enterprise**, create a site key, and put it in `.env` as `VITE_RECAPTCHA_ENTERPRISE_SITE_KEY`. Without a site key, App Check stays off and Daybook says so in the UI. |

## 4. Enable Gemini Nano on-device (for the demo machine)

On-device inference needs **Chrome 139+ on desktop**:

1. Open `chrome://flags/#prompt-api-for-gemini-nano-multimodal-input` and
   set it to **Enabled**, then relaunch Chrome.
2. Open Daybook and save an entry. The first on-device call downloads the
   model (a few hundred MB, once); the status pill at the top changes from
   "downloading…" to "ready".
3. The App Check **debug token** is enabled automatically when running
   `npm run dev` on localhost — the contest rules accept debug tokens in
   submissions.

## 5. Verify

```bash
npm run dev
```

- The status bar should read **Firebase connected** and **Gemini Nano ·
  ready**.
- Save an entry: the reflection badge should say **On-device · Gemini
  Nano**.
- Turn on Private mode and press **Generate digest**: it should refuse
  with a plain explanation, not send anything.
- Go offline (DevTools → Network → Offline) and save an entry: the
  reflection should still work on-device.

## 6. Deploy (for the hosted demo link)

```bash
npm run build
firebase deploy --only hosting   # after `firebase init hosting` once
```

Or deploy the `dist/` folder to any static host. The hosted URL goes in
the Devpost submission as the demo link.
