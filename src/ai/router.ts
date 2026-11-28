// Daybook's hybrid routing policy.
//
// This module is deliberately pure: it imports nothing, touches no
// browser API and no Firebase SDK. It takes facts the app can observe and
// returns a plan the UI can show and the Firebase AI Logic SDK can run.
// Because it is pure, it runs in Node tests without a browser, and the
// "why this engine?" line the UI shows is computed here, in one place.
//
// The mode strings are exactly Firebase AI Logic's InferenceMode values,
// so the plan can be handed straight to `getGenerativeModel`.

export type PrivacyMode = 'private' | 'balanced' | 'cloud';

export type NanoState = 'ready' | 'downloading' | 'unavailable' | 'unknown';

export type TaskKind = 'reflect' | 'digest' | 'ask';

export type InferenceModeValue =
  | 'prefer_on_device'
  | 'only_on_device'
  | 'only_in_cloud'
  | 'prefer_in_cloud';

export interface RouteInput {
  /** Length of the text the task will read, in characters. */
  chars: number;
  /** The user's privacy setting. */
  privacy: PrivacyMode;
  /** navigator.onLine at the moment the task was requested. */
  online: boolean;
  /** What the app knows about Gemini Nano on this device. */
  nano: NanoState;
  /** Whether a Firebase project is configured (env vars present). */
  firebaseConfigured: boolean;
  /** Which job is being routed. */
  task: TaskKind;
}

export interface RoutePlan {
  /** The InferenceMode to pass to Firebase AI Logic. */
  mode: InferenceModeValue;
  /** Which engine the user should expect to answer. */
  engine: 'on-device' | 'cloud' | 'none';
  /** One plain sentence the UI shows next to the answer. */
  reason: string;
  /** Optional second line: what happens if the first choice fails. */
  fallbackNote?: string;
}

export const LIMITS = {
  // Gemini Nano in Chrome has a small context window shared by prompt and
  // output. ~12k characters of entry leaves room for the instructions and
  // the JSON answer.
  onDeviceMaxChars: 12000,
  // Above this, even a cloud call is truncated, to keep free-tier usage
  // small and the prompt honest.
  cloudMaxChars: 120000,
  // A reflection answer is short by design; the cloud digest may be longer.
  reflectMaxTokens: 512,
  digestMaxTokens: 2048,
} as const;

/**
 * Decide where a task should run.
 *
 * Decision order (top to bottom — the first rule that matches wins):
 *  1. No Firebase project configured → nothing can run yet.
 *  2. Deep tasks (weekly digest, ask-your-journal) need the cloud model's
 *     long context. They never run on-device.
 *  3. Private mode means the text never leaves the device, so only
 *     on-device is allowed — even if that means the task cannot run.
 *  4. Offline means only on-device is possible.
 *  5. Very long entries do not fit on-device, so they go to the cloud
 *     when the user allows it.
 *  6. Cloud-first mode sends reflections to the cloud for the most
 *     capable answer.
 *  7. Otherwise, prefer on-device: it is instant, free and private, and
 *     the SDK falls back to the cloud on its own if Nano is missing.
 */
export function routeTask(input: RouteInput): RoutePlan {
  const { chars, privacy, online, nano, firebaseConfigured, task } = input;

  if (!firebaseConfigured) {
    return {
      mode: 'only_in_cloud',
      engine: 'none',
      reason: 'Connect a Firebase project first — see SETUP_FIREBASE.md.',
    };
  }

  // Deep tasks need the cloud model. They are also the only tasks where the
  // user has explicitly asked for cross-entry reasoning, so the privacy
  // question is asked up front instead of answered silently.
  if (task === 'digest' || task === 'ask') {
    if (privacy === 'private') {
      return {
        mode: 'only_in_cloud',
        engine: 'none',
        reason:
          'Private mode keeps every word on this device, so the weekly digest and Ask your journal are paused. Switch to Balanced to use them.',
      };
    }
    if (!online) {
      return {
        mode: 'only_in_cloud',
        engine: 'none',
        reason: 'You are offline. The digest and Ask your journal need the cloud model — they will work again when you are back online.',
      };
    }
    return {
      mode: 'prefer_in_cloud',
      engine: 'cloud',
      reason:
        task === 'digest'
          ? 'The weekly digest reads all seven days at once, so it runs on the cloud model.'
          : 'Ask your journal reads your recent entries, so it runs on the cloud model.',
      fallbackNote: 'Only the entries you choose to include are sent, and only for this one answer.',
    };
  }

  // From here on the task is 'reflect': a quick, private read of one entry.

  if (privacy === 'private') {
    if (nano === 'unavailable') {
      return {
        mode: 'only_on_device',
        engine: 'none',
        reason:
          'Private mode is on and Gemini Nano is not available on this device, so this reflection cannot run. It will work in Chrome on desktop once the on-device model is downloaded.',
      };
    }
    return {
      mode: 'only_on_device',
      engine: 'on-device',
      reason:
        nano === 'downloading'
          ? 'Private mode is on. Gemini Nano is still downloading — the first reflection may take a moment, then it runs entirely on this device.'
          : 'Private mode is on. This reflection runs entirely on this device — nothing leaves it.',
    };
  }

  if (!online) {
    if (nano === 'unavailable') {
      return {
        mode: 'only_on_device',
        engine: 'none',
        reason:
          'You are offline and Gemini Nano is not available on this device, so this reflection cannot run right now. It will work again in Chrome on desktop, or when you are back online.',
      };
    }
    return {
      mode: 'only_on_device',
      engine: 'on-device',
      reason: 'You are offline, so this reflection runs on-device with Gemini Nano.',
    };
  }

  if (chars > LIMITS.onDeviceMaxChars) {
    return {
      mode: 'prefer_in_cloud',
      engine: 'cloud',
      reason: `This entry is ${chars.toLocaleString('en-US')} characters, longer than the on-device model can read at once, so it goes to the cloud model.`,
      fallbackNote: 'Shorter entries stay on-device.',
    };
  }

  if (privacy === 'cloud') {
    return {
      mode: 'prefer_in_cloud',
      engine: 'cloud',
      reason: 'Cloud-first is on: reflections use the cloud model for the most capable answer.',
      fallbackNote: 'Switch to Balanced to keep quick reflections on-device.',
    };
  }

  return {
    mode: 'prefer_on_device',
    engine: 'on-device',
    reason:
      nano === 'downloading'
        ? 'Gemini Nano is still downloading — the first reflection may take a moment. Daybook prefers on-device because it is instant, free and private.'
        : 'Daybook prefers on-device for quick reflections: instant, free, and your words never leave this device.',
    fallbackNote: 'If Gemini Nano is not available, the cloud model answers instead.',
  };
}
