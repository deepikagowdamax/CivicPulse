import { useEffect } from 'react';
import { MapPin, ThumbsUp, X, ArrowRight } from 'lucide-react';
import {
  CATEGORY_CONFIG,
  PRIORITY_CONFIG,
  type Grievance,
} from '../types/grievance';
import { formatTimestamp, getSlaStatus } from '../utils/grievanceLogic';
import { StatusLabel } from './StatusText';
import { IssueImage } from './IssueImage';

interface GrievanceDetailDrawerProps {
  grievance: Grievance | null;
  upvoted: boolean;
  onClose: () => void;
  onToggleUpvote: (grievance: Grievance) => void;
  onOpenTracker: (trackingCode: string) => void;
}

export function GrievanceDetailDrawer({
  grievance,
  upvoted,
  onClose,
  onToggleUpvote,
  onOpenTracker,
}: GrievanceDetailDrawerProps) {
  useEffect(() => {
    if (!grievance) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [grievance, onClose]);

  if (!grievance) return null;
  const sla = getSlaStatus(grievance);

  return (
    <div
      className="fixed inset-0 z-50 flex justify-end bg-slate-900/40"
      role="dialog"
      aria-modal="true"
      aria-labelledby="drawer-title"
      onClick={onClose}
    >
      <div
        className="w-full max-w-lg bg-white h-full border-l border-slate-200 overflow-y-auto flex flex-col"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="px-6 py-4 border-b border-slate-200 flex items-center justify-between sticky top-0 bg-white z-10">
          <span className="font-mono text-sm font-medium text-slate-700 tabular-nums">
            {grievance.trackingCode}
          </span>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close complaint details"
            className="w-8 h-8 rounded-lg inline-flex items-center justify-center text-slate-500 hover:bg-slate-100 hover:text-slate-900 cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <IssueImage
          category={grievance.category}
          photoKey={grievance.photoKey}
          alt={`${CATEGORY_CONFIG[grievance.category].label}: ${grievance.title}`}
          className="w-full h-56 object-cover border-b border-slate-100 shrink-0"
        />

        <div className="p-6 space-y-6 flex-1">
          <div className="space-y-2.5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <StatusLabel status={grievance.status} />
              <span className={`text-xs font-medium ${PRIORITY_CONFIG[grievance.priority].textClass}`}>
                {PRIORITY_CONFIG[grievance.priority].label} priority
              </span>
            </div>
            <h2 id="drawer-title" className="text-xl font-semibold text-slate-900 leading-snug">
              {grievance.title}
            </h2>
            <p className="inline-flex items-start gap-1.5 text-sm text-slate-600">
              <MapPin className="w-4 h-4 text-slate-400 shrink-0 mt-0.5" aria-hidden="true" />
              <span>
                {grievance.locationLabel}, {grievance.wardName}
              </span>
            </p>
          </div>

          <p className="text-sm text-slate-700 leading-relaxed">{grievance.description}</p>

          <dl className="grid grid-cols-2 gap-4 py-4 border-y border-slate-200 text-xs">
            <div>
              <dt className="text-slate-500">Category</dt>
              <dd className="font-medium text-slate-900 mt-0.5">
                {CATEGORY_CONFIG[grievance.category].label}
              </dd>
            </div>
            <div>
              <dt className="text-slate-500">Department</dt>
              <dd className="font-medium text-slate-900 mt-0.5">{grievance.department}</dd>
            </div>
            <div>
              <dt className="text-slate-500">Assigned Officer</dt>
              <dd className="font-medium text-slate-900 mt-0.5">{grievance.assignedOfficer}</dd>
            </div>
            <div>
              <dt className="text-slate-500">SLA Deadline</dt>
              <dd
                className={`font-mono font-medium mt-0.5 tabular-nums ${
                  sla.isOverdue ? 'text-red-700' : 'text-slate-900'
                }`}
              >
                {sla.label}
              </dd>
            </div>
            <div>
              <dt className="text-slate-500">Reported By</dt>
              <dd className="font-medium text-slate-900 mt-0.5">{grievance.reporterName}</dd>
            </div>
            <div>
              <dt className="text-slate-500">Submitted</dt>
              <dd className="font-mono text-slate-900 mt-0.5 tabular-nums">
                {formatTimestamp(grievance.createdAtIso)}
              </dd>
            </div>
          </dl>

          <div className="space-y-3">
            <h3 className="text-sm font-semibold text-slate-900">Resolution Timeline</h3>
            <ol className="space-y-3">
              {grievance.history.length === 0 ? (
                <li className="text-sm text-slate-600">{grievance.latestRemark}</li>
              ) : (
                [...grievance.history].reverse().map((event) => (
                  <li key={event.id} className="pb-3 border-b border-slate-100 last:border-b-0 space-y-1">
                    <div className="flex items-center justify-between gap-2 text-xs">
                      <StatusLabel status={event.status} compact />
                      <time className="font-mono text-slate-400 tabular-nums">
                        {formatTimestamp(event.createdAtIso)}
                      </time>
                    </div>
                    <p className="text-sm text-slate-700">{event.remark}</p>
                    <p className="text-xs text-slate-500">{event.actorName}</p>
                  </li>
                ))
              )}
            </ol>
          </div>
        </div>

        <div className="p-5 border-t border-slate-200 bg-slate-50 flex items-center justify-between gap-3 sticky bottom-0">
          <button
            type="button"
            onClick={() => onToggleUpvote(grievance)}
            aria-pressed={upvoted}
            className={`inline-flex items-center gap-2 px-4 py-2 text-sm font-medium rounded-lg border transition-colors cursor-pointer ${
              upvoted
                ? 'border-blue-300 bg-blue-50 text-[#1D4ED8]'
                : 'border-slate-300 bg-white text-slate-800 hover:bg-slate-100'
            }`}
          >
            <ThumbsUp className="w-4 h-4" aria-hidden="true" />
            <span className="font-mono tabular-nums">{grievance.upvotesCount}</span>
            <span>{upvoted ? 'Supported' : 'Support'}</span>
          </button>

          <button
            type="button"
            onClick={() => {
              const code = grievance.trackingCode;
              onClose();
              onOpenTracker(code);
            }}
            className="inline-flex items-center gap-1.5 px-4 py-2 text-sm font-medium text-white bg-[#1D4ED8] rounded-lg hover:bg-[#1E40AF] cursor-pointer"
          >
            Open Tracker
            <ArrowRight className="w-4 h-4" aria-hidden="true" />
          </button>
        </div>
      </div>
    </div>
  );
}
