import type { PrivacyMode } from '../ai/router';

const MODES: {
  id: PrivacyMode;
  name: string;
  blurb: string;
}[] = [
  {
    id: 'private',
    name: 'Private',
    blurb: 'On-device only. Your words never leave this device. Digest and Ask pause.',
  },
  {
    id: 'balanced',
    name: 'Balanced',
    blurb: 'Quick reflections on-device. Deep insight in the cloud, only when you ask.',
  },
  {
    id: 'cloud',
    name: 'Cloud-first',
    blurb: 'Every answer from the cloud model, for the most capable responses.',
  },
];

export default function PrivacySettings({
  value,
  onChange,
}: {
  value: PrivacyMode;
  onChange: (mode: PrivacyMode) => void;
}) {
  return (
    <section aria-label="Privacy" className="rounded-2xl border border-stone-200 bg-white p-5">
      <h2 className="font-display text-lg font-semibold text-stone-900">Where your words go</h2>
      <p className="mt-1 text-sm leading-relaxed text-stone-600">
        Daybook shows you the engine behind every answer. Pick how far your
        journal is allowed to travel.
      </p>
      <div className="mt-4 space-y-2" role="radiogroup" aria-label="Privacy mode">
        {MODES.map((mode) => {
          const selected = value === mode.id;
          return (
            <button
              key={mode.id}
              type="button"
              role="radio"
              aria-checked={selected}
              onClick={() => onChange(mode.id)}
              className={`w-full rounded-xl border px-4 py-3 text-left transition ${
                selected
                  ? 'border-amber-700 bg-amber-50 ring-1 ring-amber-700'
                  : 'border-stone-200 bg-white hover:border-stone-300'
              }`}
            >
              <span className="flex items-baseline justify-between gap-2">
                <span className="text-sm font-semibold text-stone-900">{mode.name}</span>
                {selected ? (
                  <span className="text-xs font-medium text-amber-800">Selected</span>
                ) : null}
              </span>
              <span className="mt-0.5 block text-sm leading-relaxed text-stone-600">
                {mode.blurb}
              </span>
            </button>
          );
        })}
      </div>
      <p className="mt-4 text-xs leading-relaxed text-stone-500">
        On-device answers are produced by Gemini Nano in Chrome and never
        leave this device. Cloud answers use Gemini in the cloud and send
        only the text needed for that one answer. Daybook never sells or
        shares journal text, and anonymous sign-in means no name or email is
        attached to your entries.
      </p>
    </section>
  );
}
