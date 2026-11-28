import { formatDay, formatTime, type JournalEntry } from '../store/entries';
import { ReflectionCard } from './Editor';

export default function EntryList({
  entries,
  onDelete,
}: {
  entries: JournalEntry[];
  onDelete: (id: string) => void;
}) {
  if (entries.length === 0) {
    return (
      <section aria-label="Entries" className="rounded-2xl border border-dashed border-stone-300 bg-white/60 p-6 text-center">
        <p className="font-display text-lg text-stone-700">No entries yet</p>
        <p className="mt-1 text-sm text-stone-500">
          Write your first entry above. Three samples are added on first run
          so you can try the digest right away.
        </p>
      </section>
    );
  }

  return (
    <section aria-label="Entries" className="space-y-4">
      {entries.map((entry) => (
        <article
          key={entry.id}
          className="rounded-2xl border border-stone-200 bg-white p-5"
        >
          <div className="flex items-baseline justify-between gap-2">
            <h3 className="text-sm font-semibold text-stone-900">
              {formatDay(entry.createdAt)}
              <span className="ml-2 font-normal text-stone-500">
                {formatTime(entry.createdAt)}
              </span>
            </h3>
            <span className="flex items-center gap-2">
              {entry.sample ? (
                <span className="rounded-full bg-stone-100 px-2 py-0.5 text-xs text-stone-500">
                  Sample
                </span>
              ) : null}
              {entry.synced ? (
                <span className="text-xs text-emerald-700" title="Mirrored to Firestore.">
                  Synced
                </span>
              ) : null}
              <button
                type="button"
                onClick={() => onDelete(entry.id)}
                aria-label="Delete this entry"
                className="rounded-full px-2 py-0.5 text-xs text-stone-400 hover:bg-red-50 hover:text-red-700"
              >
                Delete
              </button>
            </span>
          </div>
          <p className="mt-2 whitespace-pre-wrap text-[15px] leading-relaxed text-stone-800">
            {entry.text}
          </p>
          {entry.reflection ? <ReflectionCard reflection={entry.reflection} /> : null}
        </article>
      ))}
    </section>
  );
}
