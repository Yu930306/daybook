import { useCallback, useEffect, useState } from 'react';
import { probeNano } from './ai/engine';
import {
  getRemoteDefaultPrivacy,
  initFirebase,
  isDigestEnabled,
  onAuth,
  deleteEntryFromFirestore,
  getUserId,
  subscribeToRemoteEntries,
  syncEntryToFirestore,
} from './firebase/app';
import type { NanoState, PrivacyMode } from './ai/router';
import {
  loadEntries,
  saveEntries,
  seedSamplesIfNeeded,
  type JournalEntry,
} from './store/entries';
import Editor from './components/Editor';
import EntryList from './components/EntryList';
import Insights from './components/Insights';
import PrivacySettings from './components/PrivacySettings';
import StatusBar from './components/StatusBar';

export default function App() {
  const [entries, setEntries] = useState<JournalEntry[]>(() => {
    const existing = loadEntries();
    return existing.length > 0 ? existing : seedSamplesIfNeeded();
  });
  const [privacy, setPrivacy] = useState<PrivacyMode>('balanced');
  const [online, setOnline] = useState<boolean>(
    typeof navigator !== 'undefined' ? navigator.onLine : true,
  );
  const [nano, setNano] = useState<NanoState>('unknown');
  const [firebaseReady, setFirebaseReady] = useState(false);
  const [uid, setUid] = useState<string | null>(null);
  const [digestEnabled, setDigestEnabled] = useState(true);

  useEffect(() => {
    let cancelled = false;
    initFirebase().then((ready) => {
      if (cancelled) return;
      setFirebaseReady(ready);
      if (ready) {
        setPrivacy(getRemoteDefaultPrivacy());
        setDigestEnabled(isDigestEnabled());
      }
    });
    probeNano().then((state) => {
      if (!cancelled) setNano(state);
    });
    const offAuth = onAuth((id) => {
      if (!cancelled) setUid(id);
    });
    const onOnline = () => setOnline(true);
    const onOffline = () => setOnline(false);
    window.addEventListener('online', onOnline);
    window.addEventListener('offline', onOffline);
    return () => {
      cancelled = true;
      offAuth();
      window.removeEventListener('online', onOnline);
      window.removeEventListener('offline', onOffline);
    };
  }, []);

  // Mirror local entries to Firestore whenever we are signed in.
  useEffect(() => {
    if (!firebaseReady || !uid) return;
    const unsynced = entries.filter((e) => !e.synced);
    if (unsynced.length === 0) return;
    let cancelled = false;
    (async () => {
      for (const entry of unsynced) {
        if (cancelled) return;
        try {
          await syncEntryToFirestore(uid, entry);
        } catch {
          // Sync is best effort; the local copy is the source of truth.
          return;
        }
      }
      if (cancelled) return;
      setEntries((current) => {
        const marked = current.map((e) =>
          unsynced.some((u) => u.id === e.id) ? { ...e, synced: true } : e,
        );
        saveEntries(marked);
        return marked;
      });
    })();
    return () => {
      cancelled = true;
    };
  }, [entries, firebaseReady, uid]);

  // Pull in entries written on another device with the same account.
  useEffect(() => {
    if (!firebaseReady || !uid) return;
    return subscribeToRemoteEntries(uid, (remote) => {
      setEntries((current) => {
        const byId = new Map(current.map((e) => [e.id, e]));
        let changed = false;
        for (const entry of remote) {
          if (!byId.has(entry.id)) {
            byId.set(entry.id, { ...entry, synced: true });
            changed = true;
          }
        }
        if (!changed) return current;
        const merged = [...byId.values()].sort((a, b) =>
          b.createdAt.localeCompare(a.createdAt),
        );
        saveEntries(merged);
        return merged;
      });
    });
  }, [firebaseReady, uid]);

  const upsertEntry = useCallback((entry: JournalEntry) => {
    setEntries((current) => {
      const next = current.some((e) => e.id === entry.id)
        ? current.map((e) => (e.id === entry.id ? { ...entry, synced: e.synced } : e))
        : [{ ...entry, synced: false }, ...current];
      next.sort((a, b) => b.createdAt.localeCompare(a.createdAt));
      saveEntries(next);
      return next;
    });
  }, []);

  const deleteEntry = useCallback(
    (id: string) => {
      setEntries((current) => {
        const next = current.filter((e) => e.id !== id);
        saveEntries(next);
        return next;
      });
      const userId = getUserId();
      if (firebaseReady && userId) {
        deleteEntryFromFirestore(userId, id).catch(() => undefined);
      }
    },
    [firebaseReady],
  );

  const syncedCount = entries.filter((e) => e.synced).length;

  return (
    <div className="min-h-screen bg-paper font-body text-ink">
      <header className="mx-auto max-w-6xl px-4 pt-8 sm:px-6">
        <div className="flex flex-wrap items-end justify-between gap-3">
          <div>
            <h1 className="font-display text-4xl font-bold tracking-tight sm:text-5xl">
              Daybook
            </h1>
            <p className="mt-2 max-w-xl text-[15px] leading-relaxed text-stone-600">
              A private journal that thinks on-device first. Quick reflections
              run on Gemini Nano in your browser — your words never leave
              this device unless you ask for the cloud.
            </p>
          </div>
          <p className="rounded-full border border-stone-200 bg-white px-3 py-1.5 text-xs text-stone-500">
            Built with Firebase AI Logic · hybrid inference
          </p>
        </div>
        <div className="mt-5">
          <StatusBar
            nano={nano}
            online={online}
            firebaseReady={firebaseReady}
            syncedCount={syncedCount}
            totalCount={entries.length}
          />
        </div>
      </header>

      <main className="mx-auto grid max-w-6xl gap-6 px-4 py-6 sm:px-6 lg:grid-cols-[minmax(0,1fr)_360px]">
        <div className="space-y-6">
          <Editor
            privacy={privacy}
            online={online}
            nano={nano}
            firebaseReady={firebaseReady}
            onSave={upsertEntry}
          />
          <EntryList entries={entries} onDelete={deleteEntry} />
        </div>
        <div className="space-y-6">
          <Insights
            entries={entries}
            privacy={privacy}
            online={online}
            firebaseReady={firebaseReady}
            digestEnabled={digestEnabled}
          />
          <PrivacySettings value={privacy} onChange={setPrivacy} />
          <aside className="rounded-2xl border border-stone-200 bg-white p-5">
            <h2 className="font-display text-lg font-semibold text-stone-900">
              How the hybrid works
            </h2>
            <ol className="mt-3 list-decimal space-y-2 pl-5 text-sm leading-relaxed text-stone-600">
              <li>
                You write. The routing policy — a pure function, unit-tested —
                decides where the answer should run.
              </li>
              <li>
                Quick reflections go to Gemini Nano on-device when possible.
                The Firebase AI Logic SDK falls back to the cloud on its own
                if Nano is missing.
              </li>
              <li>
                The weekly digest and Ask your journal read across entries,
                so they run on Gemini in the cloud — only when you ask.
              </li>
              <li>
                Every answer carries a badge showing which engine answered,
                how long it took, and why that engine was chosen.
              </li>
            </ol>
            <p className="mt-3 text-xs leading-relaxed text-stone-500">
              On-device inference needs Chrome 139+ on desktop, with the
              on-device model enabled. Everywhere else, Daybook still works —
              the cloud answers instead, and Private mode tells you honestly
              when it cannot.
            </p>
          </aside>
        </div>
      </main>

      <footer className="mx-auto max-w-6xl px-4 pb-10 sm:px-6">
        <p className="border-t border-stone-200 pt-4 text-xs leading-relaxed text-stone-500">
          Daybook is an open-source entry for Google’s #BuildHybridAI 2026
          hackathon, built with Firebase AI Logic, Firestore, Authentication,
          Remote Config and App Check. Your journal text is yours: it is
          stored on this device, mirrored to your own Firebase project only
          when you connect one, and never sent to the cloud for a quick
          reflection.
        </p>
      </footer>
    </div>
  );
}
