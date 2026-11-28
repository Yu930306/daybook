import { useState } from 'react';
import { askJournal, generateDigest, type TextResult } from '../ai/engine';
import type { PrivacyMode } from '../ai/router';
import { recentEntries, type JournalEntry } from '../store/entries';
import EngineBadge from './EngineBadge';

function ResultBlock({ result }: { result: TextResult }) {
  return (
    <div className="mt-3">
      <EngineBadge engine={result.engine} latencyMs={result.latencyMs} />
      <p className="mt-2 whitespace-pre-wrap text-[15px] leading-relaxed text-stone-800">
        {result.text}
      </p>
      <p className="mt-2 text-xs leading-relaxed text-stone-500">{result.why}</p>
    </div>
  );
}

export default function Insights({
  entries,
  privacy,
  online,
  firebaseReady,
  digestEnabled,
}: {
  entries: JournalEntry[];
  privacy: PrivacyMode;
  online: boolean;
  firebaseReady: boolean;
  digestEnabled: boolean;
}) {
  const [digest, setDigest] = useState<TextResult | null>(null);
  const [digestBusy, setDigestBusy] = useState(false);
  const [digestError, setDigestError] = useState<string | null>(null);
  const [question, setQuestion] = useState('');
  const [answer, setAnswer] = useState<TextResult | null>(null);
  const [askBusy, setAskBusy] = useState(false);
  const [askError, setAskError] = useState<string | null>(null);

  const week = recentEntries(entries, 7);
  const weekForAi = week.map((e) => ({
    date: new Date(e.createdAt).toLocaleDateString('en-US', {
      weekday: 'short',
      month: 'short',
      day: 'numeric',
    }),
    text: e.text,
  }));

  const blockedReason = !firebaseReady
    ? 'Connect a Firebase project to turn the cloud insight on.'
    : privacy === 'private'
      ? 'Private mode pauses cloud insight. Switch to Balanced to use it.'
      : !online
        ? 'You are offline. The digest and Ask need the cloud model.'
        : week.length === 0
          ? 'Write an entry first — the digest reads your last seven days.'
          : null;

  async function handleDigest() {
    if (blockedReason || digestBusy) return;
    setDigestError(null);
    setDigestBusy(true);
    try {
      setDigest(await generateDigest(weekForAi, privacy, online));
    } catch (err) {
      setDigestError(err instanceof Error ? err.message : 'The digest could not run.');
    } finally {
      setDigestBusy(false);
    }
  }

  async function handleAsk() {
    const q = question.trim();
    if (!q || blockedReason || askBusy) return;
    setAskError(null);
    setAskBusy(true);
    try {
      setAnswer(await askJournal(weekForAi, q, privacy, online));
    } catch (err) {
      setAskError(err instanceof Error ? err.message : 'The question could not be answered.');
    } finally {
      setAskBusy(false);
    }
  }

  return (
    <section aria-label="Weekly insight" className="rounded-2xl border border-stone-200 bg-white p-5">
      <h2 className="font-display text-lg font-semibold text-stone-900">This week, in the cloud</h2>
      <p className="mt-1 text-sm leading-relaxed text-stone-600">
        Quick reflections stay on-device. These two read across your entries,
        so they run on the cloud model — only when you ask, and only over the
        last seven days ({week.length} {week.length === 1 ? 'entry' : 'entries'}).
      </p>

      {digestEnabled ? (
        <div className="mt-4 border-t border-stone-100 pt-4">
          <div className="flex items-center justify-between gap-2">
            <h3 className="text-sm font-semibold text-stone-900">Weekly digest</h3>
            <button
              type="button"
              onClick={handleDigest}
              disabled={Boolean(blockedReason) || digestBusy}
              className="rounded-full bg-stone-900 px-4 py-2 text-xs font-semibold text-white transition hover:bg-stone-700 disabled:cursor-not-allowed disabled:opacity-40"
            >
              {digestBusy ? 'Reading…' : 'Generate digest'}
            </button>
          </div>
          {digest ? <ResultBlock result={digest} /> : null}
          {digestError ? (
            <p role="alert" className="mt-3 rounded-lg bg-red-50 px-3 py-2 text-sm text-red-800">
              {digestError}
            </p>
          ) : null}
        </div>
      ) : (
        <p className="mt-4 text-sm text-stone-500">
          The weekly digest is currently switched off by Remote Config.
        </p>
      )}

      <div className="mt-4 border-t border-stone-100 pt-4">
        <h3 className="text-sm font-semibold text-stone-900">Ask your journal</h3>
        <div className="mt-2 flex gap-2">
          <label htmlFor="ask-input" className="sr-only">
            Ask a question about your recent entries
          </label>
          <input
            id="ask-input"
            type="text"
            value={question}
            onChange={(e) => setQuestion(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Enter') handleAsk();
            }}
            placeholder="e.g. What kept worrying me this week?"
            className="min-w-0 flex-1 rounded-full border border-stone-200 bg-stone-50/60 px-4 py-2 text-sm text-stone-900 outline-none placeholder:text-stone-400 focus:border-amber-700 focus:bg-white focus:ring-2 focus:ring-amber-100"
          />
          <button
            type="button"
            onClick={handleAsk}
            disabled={!question.trim() || Boolean(blockedReason) || askBusy}
            className="shrink-0 rounded-full bg-stone-900 px-4 py-2 text-xs font-semibold text-white transition hover:bg-stone-700 disabled:cursor-not-allowed disabled:opacity-40"
          >
            {askBusy ? 'Thinking…' : 'Ask'}
          </button>
        </div>
        {answer ? <ResultBlock result={answer} /> : null}
        {askError ? (
          <p role="alert" className="mt-3 rounded-lg bg-red-50 px-3 py-2 text-sm text-red-800">
            {askError}
          </p>
        ) : null}
        {blockedReason ? (
          <p className="mt-3 rounded-lg bg-stone-100 px-3 py-2 text-xs leading-relaxed text-stone-600">
            {blockedReason}
          </p>
        ) : null}
      </div>
    </section>
  );
}
