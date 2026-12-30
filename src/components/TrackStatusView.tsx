import { useState, useEffect, type FormEvent } from 'react';
import { Check, Search } from 'lucide-react';
import {
  CATEGORY_CONFIG,
  STATUS_CONFIG,
  type Grievance,
  type GrievanceStatus,
} from '../types/grievance';
import { formatTimestamp, getSlaStatus } from '../utils/grievanceLogic';
import { StatusLabel } from './StatusText';

interface TrackStatusViewProps {
  grievances: Grievance[];
  initialCode?: string;
  onSelectGrievance: (grievance: Grievance) => void;
}

const PROGRESS_STEPS: Array<{ key: GrievanceStatus; label: string; description: string }> = [
  { key: 'submitted', label: 'Submitted', description: 'Logged with tracking ID' },
  { key: 'under_review', label: 'Under Review', description: 'Verified by ward office' },
  { key: 'in_progress', label: 'In Progress', description: 'Field crew assigned' },
  { key: 'resolved', label: 'Resolved', description: 'Work verified & closed' },
];

export function TrackStatusView({
  grievances,
  initialCode = '',
  onSelectGrievance,
}: TrackStatusViewProps) {
  const [queryCode, setQueryCode] = useState(initialCode);
  const [searchedCode, setSearchedCode] = useState(initialCode || grievances[0]?.trackingCode || '');

  useEffect(() => {
    if (initialCode) {
      setQueryCode(initialCode);
      setSearchedCode(initialCode);
    }
  }, [initialCode]);

  const normalized = searchedCode.trim().toUpperCase();
  const matched =
    grievances.find((g) => g.trackingCode.toUpperCase() === normalized) ?? null;

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    setSearchedCode(queryCode.trim().toUpperCase());
  };

  const quickCodes = grievances.slice(0, 4).map((g) => g.trackingCode);
  const activeStep = matched ? STATUS_CONFIG[matched.status].stepIndex : -1;

  return (
    <div className="space-y-8 max-w-4xl mx-auto">
      <div className="text-center space-y-2 pt-2">
        <h1 className="text-2xl sm:text-3xl font-bold tracking-tight text-slate-900">
          Track Complaint Status
        </h1>
        <p className="text-sm sm:text-base text-slate-600 max-w-xl mx-auto">
          Enter your complaint tracking ID to monitor verification, field assignment, SLA target, and official remarks.
        </p>
      </div>

      <form onSubmit={handleSubmit} className="bg-white border border-slate-200 rounded-xl p-4 sm:p-5 space-y-3">
        <div className="flex flex-col sm:flex-row gap-3">
          <div className="relative flex-1">
            <Search
              className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none"
              aria-hidden="true"
            />
            <label htmlFor="track-id-input" className="sr-only">
              Complaint tracking ID
            </label>
            <input
              id="track-id-input"
              type="text"
              value={queryCode}
              onChange={(e) => setQueryCode(e.target.value)}
              placeholder="Enter tracking ID (e.g., GRV-2026-1042)"
              className="w-full pl-10 pr-4 py-2.5 text-sm font-mono uppercase border border-slate-300 rounded-lg text-slate-900 placeholder:text-slate-400 placeholder:font-sans placeholder:normal-case focus:outline-none focus:border-[#1D4ED8] focus:ring-2 focus:ring-blue-100"
            />
          </div>
          <button
            type="submit"
            className="px-5 py-2.5 text-sm font-medium text-white bg-[#1D4ED8] rounded-lg hover:bg-[#1E40AF] transition-colors cursor-pointer whitespace-nowrap"
          >
            Track Complaint
          </button>
        </div>

        <div className="flex flex-wrap items-center gap-2 text-xs text-slate-500">
          <span>Recent IDs:</span>
          {quickCodes.map((code) => (
            <button
              key={code}
              type="button"
              onClick={() => {
                setQueryCode(code);
                setSearchedCode(code);
              }}
              className={`font-mono px-2 py-0.5 rounded border transition-colors cursor-pointer tabular-nums ${
                normalized === code
                  ? 'border-[#1D4ED8] bg-blue-50 text-[#1D4ED8]'
                  : 'border-slate-200 text-slate-700 hover:border-slate-300'
              }`}
            >
              {code}
            </button>
          ))}
        </div>
      </form>

      {!matched ? (
        <div className="bg-white border border-slate-200 rounded-xl p-10 text-center space-y-2">
          <p className="text-base font-semibold text-slate-900">
            {normalized ? `No complaint found for "${normalized}"` : 'Enter a tracking ID above'}
          </p>
          <p className="text-sm text-slate-500">
            Check the code format (GRV-YYYY-NNNN) or select one of the recent complaint IDs above.
          </p>
        </div>
      ) : (
        <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
          {/* Header summary */}
          <div className="p-6 border-b border-slate-200 flex flex-col sm:flex-row sm:items-start justify-between gap-4">
            <div className="space-y-1.5">
              <div className="flex flex-wrap items-center gap-2 text-xs text-slate-500">
                <span className="font-mono font-medium text-slate-900 tabular-nums">
                  {matched.trackingCode}
                </span>
                <span aria-hidden="true">·</span>
                <span>{CATEGORY_CONFIG[matched.category].label}</span>
                <span aria-hidden="true">·</span>
                <span>{matched.wardName}</span>
              </div>
              <h2 className="text-xl font-semibold text-slate-900">{matched.title}</h2>
              <p className="text-sm text-slate-600">{matched.locationLabel}</p>
            </div>
            <div className="flex flex-col sm:items-end gap-2 shrink-0">
              <StatusLabel status={matched.status} />
              <span
                className={`text-xs font-mono tabular-nums ${
                  getSlaStatus(matched).isOverdue ? 'text-red-700 font-medium' : 'text-slate-500'
                }`}
              >
                {getSlaStatus(matched).label}
              </span>
            </div>
          </div>

          {/* 4-Stage Progress Bar */}
          {matched.status === 'rejected' ? (
            <div className="px-6 py-5 bg-red-50/70 border-b border-slate-200">
              <p className="text-sm font-semibold text-red-800">Complaint Closed / Rejected</p>
              <p className="text-sm text-red-700 mt-1">{matched.latestRemark}</p>
            </div>
          ) : (
            <div className="px-6 py-6 border-b border-slate-200 bg-slate-50/50">
              <ol className="grid grid-cols-1 sm:grid-cols-4 gap-5">
                {PROGRESS_STEPS.map((step, index) => {
                  const done = index <= activeStep;
                  const current = index === activeStep;
                  return (
                    <li key={step.key} className="flex sm:flex-col items-start gap-3">
                      <div
                        className={`w-7 h-7 rounded-full flex items-center justify-center text-xs font-mono font-semibold shrink-0 border ${
                          done
                            ? 'bg-[#1D4ED8] border-[#1D4ED8] text-white'
                            : 'bg-white border-slate-300 text-slate-400'
                        }`}
                      >
                        {done && !current ? <Check className="w-3.5 h-3.5" aria-hidden="true" /> : index + 1}
                      </div>
                      <div>
                        <p className={`text-sm font-semibold ${done ? 'text-slate-900' : 'text-slate-400'}`}>
                          {step.label}
                        </p>
                        <p className="text-xs text-slate-500 mt-0.5">{step.description}</p>
                      </div>
                    </li>
                  );
                })}
              </ol>
            </div>
          )}

          {/* Assignment Metadata */}
          <dl className="grid grid-cols-2 sm:grid-cols-4 gap-4 px-6 py-4 border-b border-slate-200 text-xs">
            <div>
              <dt className="text-slate-500">Department</dt>
              <dd className="font-medium text-slate-900 mt-0.5">{matched.department}</dd>
            </div>
            <div>
              <dt className="text-slate-500">Assigned Officer</dt>
              <dd className="font-medium text-slate-900 mt-0.5">{matched.assignedOfficer}</dd>
            </div>
            <div>
              <dt className="text-slate-500">Reported On</dt>
              <dd className="font-mono text-slate-900 mt-0.5 tabular-nums">
                {formatTimestamp(matched.createdAtIso)}
              </dd>
            </div>
            <div>
              <dt className="text-slate-500">Last Updated</dt>
              <dd className="font-mono text-slate-900 mt-0.5 tabular-nums">
                {formatTimestamp(matched.updatedAtIso)}
              </dd>
            </div>
          </dl>

          {/* Activity Timeline */}
          <div className="p-6 space-y-4">
            <div className="flex items-center justify-between">
              <h3 className="text-sm font-semibold text-slate-900">Resolution History</h3>
              <button
                type="button"
                onClick={() => onSelectGrievance(matched)}
                className="text-xs font-medium text-[#1D4ED8] hover:text-[#1E40AF] cursor-pointer"
              >
                Inspect full report
              </button>
            </div>

            <ol className="space-y-4 border-t border-slate-100 pt-4">
              {matched.history.length === 0 ? (
                <li className="text-sm text-slate-600">{matched.latestRemark}</li>
              ) : (
                [...matched.history].reverse().map((event) => (
                  <li key={event.id} className="flex flex-col sm:flex-row sm:items-baseline justify-between gap-1 pb-4 border-b border-slate-100 last:border-b-0 last:pb-0">
                    <div className="space-y-0.5">
                      <div className="flex items-center gap-2">
                        <StatusLabel status={event.status} compact />
                        <span className="text-xs text-slate-400">·</span>
                        <span className="text-xs text-slate-500">
                          {event.actorName} ({event.actorRole === 'officer' ? 'Municipal Desk' : 'Citizen'})
                        </span>
                      </div>
                      <p className="text-sm text-slate-800">{event.remark}</p>
                    </div>
                    <time className="text-xs font-mono text-slate-400 tabular-nums shrink-0">
                      {formatTimestamp(event.createdAtIso)}
                    </time>
                  </li>
                ))
              )}
            </ol>
          </div>
        </div>
      )}
    </div>
  );
}
