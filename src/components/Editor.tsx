import { useState } from 'react';
import { reflectOnEntry } from '../ai/engine';
import type { NanoState, PrivacyMode } from '../ai/router';
import { formatDay } from '../store/entries';
import type { JournalEntry, Reflection } from '../store/entries';
import EngineBadge from './EngineBadge';

const MOOD_LABELS: Record<string, string> = {
  bright: 'Bright',
  steady: 'Steady',
  heavy: 'Heavy',
  tired: 'Tired',
  hopeful: 'Hopeful',
  anxious: 'Anxious',
  grateful: 'Grateful',
  mixed: 'Mixed',
};

export function ReflectionCard({ reflection }: { reflection: Reflection }) {
  return (
    <div className="mt-3 rounded-xl bg-amber-50 px-4 py-3 ring-1 ring-amber-100">
      <div className="flex flex-wrap items-center gap-2">
        <span className="rounded-full bg-white px-2.5 py-0.5 text-xs font-semibold text-amber-900 ring-1 ring-amber-200">
          {MOOD_LABELS[reflection.mood] ?? reflection.mood}
        </span>
        <EngineBadge engine={reflection.engine} latencyMs={reflection.latencyMs} />
      </div>
      <p className="mt-2 font-display text-[15px] italic leading-relaxed text-stone-800">
        “{reflection.reflection}”
      </p>
      {reflection.tags.length > 0 ? (
        <p className="mt-2 text-xs text-stone-500">
          {reflection.tags.map((t) => `#${t}`).join('  ')}
        </p>
      ) : null}
      <p className="mt-2 text-xs leading-relaxed text-stone-500">{reflection.why}</p>
    </div>
  );
}

export default function Editor({
  privacy,
  online,
  nano,
  firebaseReady,
  onSave,
}: {
  privacy: PrivacyMode;
  online: boolean;
  nano: NanoState;
  firebaseReady: boolean;
  onSave: (entry: JournalEntry) => void;
}) {
  const [text, setText] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [justSaved, setJustSaved] = useState<JournalEntry | null>(null);

  async function handleSave() {
    const trimmed = text.trim();
    if (!trimmed || busy) return;
    setError(null);
    setBusy(true);
    const entry: JournalEntry = {
      id: `e-${Date.now()}-${Math.floor(Math.random() * 1e9)}`,
      createdAt: new Date().toISOString(),
      text: trimmed,
    };
    onSave(entry);
    setText('');
    setJustSaved(entry);
    try {
      const result = await reflectOnEntry(trimmed, privacy, online, nano);
      const withReflection: JournalEntry = {
        ...entry,
        reflection: {
          mood: result.mood,
          reflection: result.reflection,
          tags: result.tags,
          engine: result.engine,
          latencyMs: result.latencyMs,
          why: result.why,
        },
      };
      onSave(withReflection);
      setJustSaved(withReflection);
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : 'The reflection could not run. Your entry was still saved.',
      );
    } finally {
      setBusy(false);
    }
  }

  return (
    <section aria-label="Write" className="rounded-2xl border border-stone-200 bg-white p-5">
      <div className="flex items-baseline justify-between gap-2">
        <h2 className="font-display text-lg font-semibold text-stone-900">Today</h2>
        <span className="text-sm text-stone-500">{formatDay(new Date().toISOString())}</span>
      </div>
      <label htmlFor="entry-text" className="sr-only">
        Write your journal entry
      </label>
      <textarea
        id="entry-text"
        value={text}
        onChange={(e) => setText(e.target.value)}
        rows={6}
        placeholder="What happened today? What is still on your mind? Write it the way you would tell a friend — a sentence is enough."
        className="mt-3 w-full resize-y rounded-xl border border-stone-200 bg-stone-50/60 px-4 py-3 text-[15px] leading-relaxed text-stone-900 outline-none placeholder:text-stone-400 focus:border-amber-700 focus:bg-white focus:ring-2 focus:ring-amber-100"
      />
      <div className="mt-3 flex flex-wrap items-center gap-3">
        <button
          type="button"
          onClick={handleSave}
          disabled={!text.trim() || busy}
          className="rounded-full bg-stone-900 px-5 py-2.5 text-sm font-semibold text-white transition hover:bg-stone-700 disabled:cursor-not-allowed disabled:opacity-40"
        >
          {busy ? 'Reflecting…' : 'Save entry & reflect'}
        </button>
        <span className="text-xs leading-relaxed text-stone-500">
          Saving also asks for a one-line reflection — on-device when it can
          be, and never without telling you where it ran.
        </span>
      </div>
      {!firebaseReady ? (
        <p className="mt-3 rounded-lg bg-stone-100 px-3 py-2 text-xs leading-relaxed text-stone-600">
          Demo mode: no Firebase project is connected, so reflections and
          sync are paused — your entries still save on this device. Connect a
          project to turn the AI on (see SETUP_FIREBASE.md).
        </p>
      ) : null}
      {error ? (
        <p role="alert" className="mt-3 rounded-lg bg-red-50 px-3 py-2 text-sm text-red-800">
          {error}
        </p>
      ) : null}
      {justSaved?.reflection ? (
        <div className="mt-4">
          <p className="text-xs font-semibold uppercase tracking-wide text-stone-500">
            Your reflection
          </p>
          <ReflectionCard reflection={justSaved.reflection} />
        </div>
      ) : null}
    </section>
  );
}
