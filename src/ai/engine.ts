// Firebase AI Logic, the only place in the app that talks to a model.
//
// Daybook uses two model instances from one `getAI` service:
//  - a hybrid instance (`getGenerativeModel(ai, { mode })`) for quick
//    reflections. The mode comes from the pure router in router.ts, so the
//    SDK — not Daybook — decides the final fallback between Gemini Nano
//    on-device and the cloud model.
//  - a cloud instance (`gemini-2.5-flash`, name overridable by Remote
//    Config) for the weekly digest and Ask your journal, which need a long
//    context window.
//
// Every call reports which engine answered and how long it took, because
// the whole point of a hybrid journal is that the user can see where
// their words went. Daybook never guesses: when the SDK was free to
// choose (prefer_on_device), the answer is labelled "hybrid", not
// claimed as on-device.

import {
  getAI,
  getGenerativeModel,
  GoogleAIBackend,
  InferenceMode,
  type GenerativeModel,
} from 'firebase/ai';
import { getFirebaseApp, isFirebaseConfigured } from '../firebase/app';
import { LIMITS, routeTask, type NanoState, type PrivacyMode } from './router';
import {
  buildAskPrompt,
  buildDigestPrompt,
  buildReflectionPrompt,
  parseReflection,
  REFLECTION_SCHEMA,
} from './prompts';

/** Which engine the user is told answered. 'hybrid' means the SDK chose. */
export type EngineUsed = 'on-device' | 'cloud' | 'hybrid';

export interface ReflectionResult {
  mood: string;
  reflection: string;
  tags: string[];
  engine: EngineUsed;
  latencyMs: number;
  /** One plain sentence explaining why this engine answered. */
  why: string;
}

export interface TextResult {
  text: string;
  engine: EngineUsed;
  latencyMs: number;
  why: string;
}

let aiService: ReturnType<typeof getAI> | null = null;
let cloudModelName = 'gemini-2.5-flash';

export function setCloudModelName(name: string): void {
  if (name.trim()) cloudModelName = name.trim();
}

function getService() {
  if (!aiService) {
    // Firebase AI Logic, Gemini Developer API backend.
    aiService = getAI(getFirebaseApp(), { backend: new GoogleAIBackend() });
  }
  return aiService;
}

function hybridModel(mode: `${InferenceMode}`): GenerativeModel {
  return getGenerativeModel(getService(), {
    mode,
    generationConfig: {
      responseMimeType: 'application/json',
      responseSchema: REFLECTION_SCHEMA,
      maxOutputTokens: LIMITS.reflectMaxTokens,
      temperature: 0.7,
    },
  });
}

function cloudModel(maxTokens: number): GenerativeModel {
  return getGenerativeModel(getService(), {
    model: cloudModelName,
    generationConfig: { maxOutputTokens: maxTokens, temperature: 0.7 },
  });
}

/**
 * Probe whether Gemini Nano is available in this Chrome.
 * Uses the built-in Prompt API when present; anything else means "unknown"
 * and the router treats it as "try on-device, fall back if needed".
 */
export async function probeNano(): Promise<NanoState> {
  try {
    const w = window as unknown as {
      LanguageModel?: {
        availability: (options?: Record<string, unknown>) => Promise<string>;
      };
    };
    if (!w.LanguageModel?.availability) return 'unknown';
    const state = await w.LanguageModel.availability();
    if (state === 'available') return 'ready';
    if (state === 'downloadable' || state === 'downloading') return 'downloading';
    return 'unavailable';
  } catch {
    return 'unknown';
  }
}

/**
 * Run a quick reflection on one entry. The router decides the mode; the
 * SDK runs it. Returns which engine answered, measured.
 */
export async function reflectOnEntry(
  entryText: string,
  privacy: PrivacyMode,
  online: boolean,
  nano: NanoState,
): Promise<ReflectionResult> {
  if (!isFirebaseConfigured()) {
    throw new Error(
      'Firebase is not configured. Add your project keys to .env — see SETUP_FIREBASE.md.',
    );
  }
  const plan = routeTask({
    chars: entryText.length,
    privacy,
    online,
    nano,
    firebaseConfigured: true,
    task: 'reflect',
  });
  if (plan.engine === 'none') {
    throw new Error(plan.reason);
  }

  const model = hybridModel(plan.mode as `${InferenceMode}`);
  const started = performance.now();
  const result = await model.generateContent(buildReflectionPrompt(entryText));
  const latencyMs = Math.round(performance.now() - started);

  const parsed = parseReflection(result.response.text());
  if (!parsed) {
    throw new Error(
      'The model answered, but Daybook could not read the reflection. Please try again.',
    );
  }

  // only_on_device guarantees the answer ran on-device. Any other mode lets
  // the SDK choose, so the honest label is "hybrid".
  const engine: EngineUsed = plan.mode === 'only_on_device' ? 'on-device' : 'hybrid';

  return { ...parsed, engine, latencyMs, why: plan.reason };
}

/** Generate the weekly digest over the past seven days (cloud only). */
export async function generateDigest(
  entries: { date: string; text: string }[],
  privacy: PrivacyMode,
  online: boolean,
): Promise<TextResult> {
  if (!isFirebaseConfigured()) {
    throw new Error(
      'Firebase is not configured. Add your project keys to .env — see SETUP_FIREBASE.md.',
    );
  }
  const totalChars = entries.reduce((n, e) => n + e.text.length, 0);
  const plan = routeTask({
    chars: Math.min(totalChars, LIMITS.cloudMaxChars),
    privacy,
    online,
    nano: 'unknown',
    firebaseConfigured: true,
    task: 'digest',
  });
  if (plan.engine === 'none') {
    throw new Error(plan.reason);
  }
  const started = performance.now();
  const result = await cloudModel(LIMITS.digestMaxTokens).generateContent(
    buildDigestPrompt(entries),
  );
  return {
    text: result.response.text().trim(),
    engine: 'cloud',
    latencyMs: Math.round(performance.now() - started),
    why: plan.reason,
  };
}

/** Ask a question over recent entries (cloud only). */
export async function askJournal(
  entries: { date: string; text: string }[],
  question: string,
  privacy: PrivacyMode,
  online: boolean,
): Promise<TextResult> {
  if (!isFirebaseConfigured()) {
    throw new Error(
      'Firebase is not configured. Add your project keys to .env — see SETUP_FIREBASE.md.',
    );
  }
  const totalChars = entries.reduce((n, e) => n + e.text.length, 0);
  const plan = routeTask({
    chars: Math.min(totalChars, LIMITS.cloudMaxChars),
    privacy,
    online,
    nano: 'unknown',
    firebaseConfigured: true,
    task: 'ask',
  });
  if (plan.engine === 'none') {
    throw new Error(plan.reason);
  }
  const started = performance.now();
  const result = await cloudModel(LIMITS.digestMaxTokens).generateContent(
    buildAskPrompt(entries, question),
  );
  return {
    text: result.response.text().trim(),
    engine: 'cloud',
    latencyMs: Math.round(performance.now() - started),
    why: plan.reason,
  };
}
