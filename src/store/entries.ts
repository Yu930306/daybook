// Journal entries: types, local persistence and sample data.
//
// Local storage is the source of truth. Firestore is a best-effort mirror
// (see firebase/app.ts): the journal works fully offline and fully
// without a Firebase project, and sync never blocks writing.

import type { EngineUsed } from '../ai/engine';

export interface Reflection {
  mood: string;
  reflection: string;
  tags: string[];
  engine: EngineUsed;
  latencyMs: number;
  why: string;
}

export interface JournalEntry {
  id: string;
  createdAt: string; // ISO timestamp
  text: string;
  reflection?: Reflection;
  /** True for the three sample entries shipped on first run. */
  sample?: boolean;
  /** True once this entry has been mirrored to Firestore. */
  synced?: boolean;
}

const STORAGE_KEY = 'daybook.entries.v1';
const SEEDED_KEY = 'daybook.seeded.v1';

export function newId(): string {
  if (typeof crypto !== 'undefined' && 'randomUUID' in crypto) return crypto.randomUUID();
  return `e-${Date.now()}-${Math.floor(Math.random() * 1e9)}`;
}

export function loadEntries(): JournalEntry[] {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw) as JournalEntry[];
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

export function saveEntries(entries: JournalEntry[]): void {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(entries));
  } catch {
    // Storage full or unavailable (private mode): the in-memory list is
    // still usable for this session.
  }
}

/** Entries from the past `days` days, newest first. */
export function recentEntries(entries: JournalEntry[], days: number): JournalEntry[] {
  const cutoff = Date.now() - days * 24 * 60 * 60 * 1000;
  return entries
    .filter((e) => new Date(e.createdAt).getTime() >= cutoff)
    .sort((a, b) => b.createdAt.localeCompare(a.createdAt));
}

function sampleEntries(): JournalEntry[] {
  const now = Date.now();
  const day = 24 * 60 * 60 * 1000;
  return [
    {
      id: newId(),
      createdAt: new Date(now - 2 * day).toISOString(),
      text: 'Walked to the market after lunch instead of ordering in. The air smelled like rain and the stall owner remembered my name. Small thing, but I came home lighter than I left.',
      sample: true,
    },
    {
      id: newId(),
      createdAt: new Date(now - 1 * day - 4 * 60 * 60 * 1000).toISOString(),
      text: 'The launch review ran two hours long and I spent most of it biting my tongue. I know the feedback was fair, but I keep replaying the one comment about the timeline. I should have asked for the data instead of defending the plan.',
      sample: true,
    },
    {
      id: newId(),
      createdAt: new Date(now - 3 * 60 * 60 * 1000).toISOString(),
      text: 'Cooked the soup from my grandmother’s recipe tonight. It took an hour and the kitchen looked like a storm hit it, but the smell alone was worth it. I finally understand why she never wrote it down — you just have to stand there and watch it.',
      sample: true,
    },
  ];
}

/**
 * On first run, seed three sample entries so the digest and Ask your
 * journal have something to read, and the demo works without a week of
 * typing. Samples are clearly marked and can be deleted like any entry.
 */
export function seedSamplesIfNeeded(): JournalEntry[] {
  if (localStorage.getItem(SEEDED_KEY)) return loadEntries();
  localStorage.setItem(SEEDED_KEY, '1');
  const seeded = sampleEntries();
  saveEntries(seeded);
  return seeded;
}

export function formatDay(iso: string): string {
  return new Date(iso).toLocaleDateString('en-US', {
    weekday: 'long',
    month: 'long',
    day: 'numeric',
  });
}

export function formatTime(iso: string): string {
  return new Date(iso).toLocaleTimeString('en-US', {
    hour: 'numeric',
    minute: '2-digit',
  });
}
