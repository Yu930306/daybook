import type { NanoState } from '../ai/router';

export default function StatusBar({
  nano,
  online,
  firebaseReady,
  syncedCount,
  totalCount,
}: {
  nano: NanoState;
  online: boolean;
  firebaseReady: boolean;
  syncedCount: number;
  totalCount: number;
}) {
  const nanoLabels: Record<NanoState, { text: string; dot: string }> = {
    ready: { text: 'Gemini Nano · ready', dot: 'bg-emerald-500' },
    downloading: { text: 'Gemini Nano · downloading…', dot: 'bg-amber-500' },
    unavailable: { text: 'Gemini Nano · not on this device', dot: 'bg-stone-400' },
    unknown: { text: 'Gemini Nano · checking…', dot: 'bg-stone-400' },
  };
  const nanoLabel = nanoLabels[nano];

  return (
    <div className="flex flex-wrap items-center gap-x-5 gap-y-2 rounded-xl border border-stone-200 bg-white/70 px-4 py-2.5 text-xs text-stone-600">
      <span className="inline-flex items-center gap-1.5" title="On-device model status in this browser.">
        <span className={`h-2 w-2 rounded-full ${nanoLabel.dot}`} />
        {nanoLabel.text}
      </span>
      <span className="inline-flex items-center gap-1.5" title="Internet connection. Reflections work offline on-device.">
        <span className={`h-2 w-2 rounded-full ${online ? 'bg-emerald-500' : 'bg-amber-500'}`} />
        {online ? 'Online' : 'Offline — on-device still works'}
      </span>
      <span
        className="inline-flex items-center gap-1.5"
        title={firebaseReady ? 'Firebase project connected.' : 'No Firebase project configured — entries stay on this device.'}
      >
        <span className={`h-2 w-2 rounded-full ${firebaseReady ? 'bg-emerald-500' : 'bg-stone-400'}`} />
        {firebaseReady ? 'Firebase connected' : 'Demo mode — no Firebase project'}
      </span>
      <span className="ml-auto">
        {firebaseReady
          ? `${syncedCount} of ${totalCount} entries synced`
          : `${totalCount} entries stored on this device`}
      </span>
    </div>
  );
}
