import type { EngineUsed } from '../ai/engine';

const LABELS: Record<EngineUsed, { text: string; className: string; title: string }> = {
  'on-device': {
    text: 'On-device · Gemini Nano',
    className: 'bg-emerald-100 text-emerald-900 ring-emerald-300',
    title: 'This answer was produced on this device. The text never left it.',
  },
  cloud: {
    text: 'Cloud · Gemini',
    className: 'bg-sky-100 text-sky-900 ring-sky-300',
    title: 'This answer was produced by the cloud model. Only the text needed for this one answer was sent.',
  },
  hybrid: {
    text: 'Hybrid · on-device preferred',
    className: 'bg-amber-100 text-amber-900 ring-amber-300',
    title:
      'Daybook asked for on-device first. Gemini Nano answered if it was available; otherwise the cloud model answered.',
  },
};

export default function EngineBadge({
  engine,
  latencyMs,
}: {
  engine: EngineUsed;
  latencyMs?: number;
}) {
  const label = LABELS[engine];
  return (
    <span
      title={label.title}
      className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-0.5 text-xs font-medium ring-1 ${label.className}`}
    >
      <span aria-hidden="true" className="inline-block h-1.5 w-1.5 rounded-full bg-current" />
      {label.text}
      {typeof latencyMs === 'number' ? ` · ${(latencyMs / 1000).toFixed(1)}s` : ''}
    </span>
  );
}
