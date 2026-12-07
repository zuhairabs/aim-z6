import { formatDateTime } from '../../lib/utils';
import { REQUEST_STATUS_META, type RequestStatusHistory } from '../../types';
import { RequestStatusLabel } from '../ui/primitives';

export function RequestTimeline({
  items,
  emptyText = 'No status updates recorded yet.',
}: {
  items: RequestStatusHistory[];
  emptyText?: string;
}) {
  if (!items.length) {
    return <p className="text-sm text-[#6E655F]">{emptyText}</p>;
  }

  return (
    <ol className="relative space-y-5 border-l border-[#D1C3B5] pl-5 ml-2">
      {items.map((entry, idx) => {
        const meta = REQUEST_STATUS_META[entry.newStatus];
        const isLatest = idx === items.length - 1;
        return (
          <li key={entry.id} className="relative">
            <span
              className="absolute -left-[25px] top-1.5 h-2.5 w-2.5 rounded-full border-2 border-white"
              style={{ backgroundColor: isLatest ? '#314F6A' : meta?.color || '#7E655D' }}
              aria-hidden="true"
            />
            <div className="flex flex-wrap items-center gap-2">
              <RequestStatusLabel status={entry.newStatus} />
              <span className="text-xs text-[#6E655F] tabular-nums">
                {formatDateTime(entry.timestamp)}
              </span>
            </div>
            <p className="mt-1 text-xs text-[#6E655F]">
              Updated by <span className="font-medium text-[#302A27]">{entry.changedByName}</span>
            </p>
            {entry.remarks && (
              <p className="mt-1.5 rounded-lg border border-[#E8E0D8] bg-[#FBF8F5] px-3 py-2 text-xs leading-relaxed text-[#302A27]">
                {entry.remarks}
              </p>
            )}
          </li>
        );
      })}
    </ol>
  );
}
