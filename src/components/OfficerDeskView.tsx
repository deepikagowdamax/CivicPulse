import { useState } from 'react';
import { Download, Database } from 'lucide-react';
import {
  CATEGORY_CONFIG,
  PRIORITY_CONFIG,
  STATUS_CONFIG,
  type Grievance,
  type GrievanceStatus,
} from '../types/grievance';
import {
  ALLOWED_NEXT_STATUSES,
  buildCsvExport,
  getSlaStatus,
  isTerminalStatus,
} from '../utils/grievanceLogic';
import { StatusLabel } from './StatusText';

interface OfficerDeskViewProps {
  grievances: Grievance[];
  isSignedIn: boolean;
  isAdmin: boolean;
  cloudSeeded: boolean;
  onUpdateStatus: (grievanceId: string, status: GrievanceStatus, remark: string) => Promise<void>;
  onSelectGrievance: (grievance: Grievance) => void;
  onSeedCloud: () => Promise<void>;
  onSignIn: () => Promise<void>;
}

export function OfficerDeskView({
  grievances,
  isSignedIn,
  isAdmin,
  cloudSeeded,
  onUpdateStatus,
  onSelectGrievance,
  onSeedCloud,
  onSignIn,
}: OfficerDeskViewProps) {
  const [queueFilter, setQueueFilter] = useState<'open' | 'overdue' | 'resolved' | 'all'>('open');
  const [editingId, setEditingId] = useState<string | null>(null);
  const [nextStatus, setNextStatus] = useState<GrievanceStatus>('under_review');
  const [remark, setRemark] = useState('');
  const [formError, setFormError] = useState('');
  const [saving, setSaving] = useState(false);
  const [seeding, setSeeding] = useState(false);

  const filtered = grievances.filter((g) => {
    const sla = getSlaStatus(g);
    if (queueFilter === 'open') return !isTerminalStatus(g.status);
    if (queueFilter === 'overdue') return !isTerminalStatus(g.status) && sla.isOverdue;
    if (queueFilter === 'resolved') return g.status === 'resolved';
    return true;
  });

  const openCount = grievances.filter((g) => !isTerminalStatus(g.status)).length;
  const overdueCount = grievances.filter(
    (g) => !isTerminalStatus(g.status) && getSlaStatus(g).isOverdue,
  ).length;
  const resolvedCount = grievances.filter((g) => g.status === 'resolved').length;

  const openEditor = (issue: Grievance) => {
    const options = ALLOWED_NEXT_STATUSES[issue.status];
    setEditingId(issue.id);
    setNextStatus(options[0] ?? 'in_progress');
    setRemark('');
    setFormError('');
  };

  const handleSaveStatus = async (issue: Grievance) => {
    if (remark.trim().length < 5) {
      setFormError('Enter an official update note (at least 5 characters).');
      return;
    }
    setSaving(true);
    setFormError('');
    try {
      await onUpdateStatus(issue.id, nextStatus, remark.trim());
      setEditingId(null);
      setRemark('');
    } catch (err) {
      setFormError(err instanceof Error ? err.message : 'Unable to update complaint status.');
    } finally {
      setSaving(false);
    }
  };

  const handleDownloadCsv = () => {
    const csv = buildCsvExport(filtered);
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `civicdesk-grievances-${new Date().toISOString().slice(0, 10)}.csv`;
    link.click();
    URL.revokeObjectURL(url);
  };

  const handleSeed = async () => {
    setSeeding(true);
    try {
      await onSeedCloud();
    } finally {
      setSeeding(false);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 border-b border-slate-200 pb-4">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-slate-900">Officer Resolution Desk</h1>
          <p className="text-sm text-slate-600 mt-1">
            Review incoming complaints, record official field updates, and monitor SLA deadlines.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {isAdmin && !cloudSeeded && (
            <button
              type="button"
              onClick={handleSeed}
              disabled={seeding}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium text-slate-800 bg-white border border-slate-300 rounded-lg hover:bg-slate-50 cursor-pointer disabled:opacity-60 whitespace-nowrap"
            >
              <Database className="w-3.5 h-3.5" aria-hidden="true" />
              {seeding ? 'Seeding...' : 'Load Sample Data'}
            </button>
          )}
          <button
            type="button"
            onClick={handleDownloadCsv}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium text-slate-800 bg-white border border-slate-300 rounded-lg hover:bg-slate-50 cursor-pointer whitespace-nowrap"
          >
            <Download className="w-3.5 h-3.5" aria-hidden="true" />
            Export CSV
          </button>
        </div>
      </div>

      {!isSignedIn ? (
        <div className="bg-slate-50 border border-slate-200 rounded-xl px-5 py-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-sm text-slate-700">
          <span>
            Viewing officer workbench in local preview mode. Sign in with the authorized municipal admin account to commit updates to the live cloud database.
          </span>
          <button
            type="button"
            onClick={onSignIn}
            className="px-3.5 py-1.5 text-xs font-medium text-[#1D4ED8] bg-white border border-slate-300 rounded-lg hover:bg-slate-50 cursor-pointer whitespace-nowrap shrink-0"
          >
            Sign in with Google
          </button>
        </div>
      ) : !isAdmin ? (
        <div className="bg-amber-50 border border-amber-200 rounded-xl px-5 py-3.5 text-sm text-amber-900">
          Signed in as a citizen account. Cloud status updates are restricted to municipal officers; you may preview transitions locally in the register.
        </div>
      ) : null}

      {/* Queue Tabs */}
      <div className="flex flex-wrap items-center gap-1 p-1 bg-slate-100 rounded-lg w-fit">
        {(
          [
            { key: 'open', label: `Open Queue (${openCount})` },
            { key: 'overdue', label: `Overdue SLA (${overdueCount})` },
            { key: 'resolved', label: `Resolved (${resolvedCount})` },
            { key: 'all', label: `All (${grievances.length})` },
          ] as const
        ).map((tab) => (
          <button
            key={tab.key}
            type="button"
            onClick={() => setQueueFilter(tab.key)}
            className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors cursor-pointer whitespace-nowrap tabular-nums ${
              queueFilter === tab.key
                ? 'bg-white text-slate-900 shadow-xs'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            {tab.label}
          </button>
        ))}
      </div>

      {/* Workbench List */}
      <div className="bg-white border border-slate-200 rounded-xl divide-y divide-slate-200">
        {filtered.length === 0 ? (
          <div className="p-10 text-center text-sm text-slate-500">
            No complaints currently in this queue.
          </div>
        ) : (
          filtered.map((issue) => {
            const sla = getSlaStatus(issue);
            const isEditing = editingId === issue.id;
            const nextOptions = ALLOWED_NEXT_STATUSES[issue.status];

            return (
              <div key={issue.id} className="p-5 space-y-4">
                <div className="flex flex-col md:flex-row md:items-start justify-between gap-4">
                  <div className="space-y-1.5 max-w-2xl">
                    <div className="flex flex-wrap items-center gap-2 text-xs text-slate-500">
                      <span className="font-mono font-medium text-slate-700 tabular-nums">
                        {issue.trackingCode}
                      </span>
                      <span aria-hidden="true">·</span>
                      <span>{CATEGORY_CONFIG[issue.category].shortLabel}</span>
                      <span aria-hidden="true">·</span>
                      <span className={PRIORITY_CONFIG[issue.priority].textClass}>
                        {PRIORITY_CONFIG[issue.priority].label} priority
                      </span>
                      <span aria-hidden="true">·</span>
                      <span>{issue.wardName}</span>
                    </div>
                    <h2 className="text-base font-semibold text-slate-900">
                      <button
                        type="button"
                        onClick={() => onSelectGrievance(issue)}
                        className="text-left hover:text-[#1D4ED8] cursor-pointer"
                      >
                        {issue.title}
                      </button>
                    </h2>
                    <p className="text-xs text-slate-600">
                      Assigned: <span className="font-medium text-slate-800">{issue.assignedOfficer}</span> ·{' '}
                      {issue.department}
                    </p>
                    <p className="text-xs text-slate-500">Latest remark: {issue.latestRemark}</p>
                  </div>

                  <div className="flex flex-row md:flex-col items-center md:items-end justify-between gap-2 shrink-0">
                    <StatusLabel status={issue.status} />
                    <span
                      className={`text-xs font-mono tabular-nums ${
                        sla.isOverdue ? 'text-red-700 font-medium' : 'text-slate-500'
                      }`}
                    >
                      {sla.label}
                    </span>
                    <button
                      type="button"
                      onClick={() => (isEditing ? setEditingId(null) : openEditor(issue))}
                      className="px-3 py-1.5 text-xs font-medium text-slate-800 bg-white border border-slate-300 rounded-lg hover:bg-slate-50 cursor-pointer whitespace-nowrap"
                    >
                      {isEditing ? 'Cancel' : 'Update Status'}
                    </button>
                  </div>
                </div>

                {isEditing && (
                  <div className="bg-slate-50 border border-slate-200 rounded-lg p-4 space-y-3">
                    <div className="grid grid-cols-1 sm:grid-cols-12 gap-3">
                      <div className="sm:col-span-4">
                        <label
                          htmlFor={`status-select-${issue.id}`}
                          className="block text-xs font-medium text-slate-700 mb-1"
                        >
                          New Status
                        </label>
                        <select
                          id={`status-select-${issue.id}`}
                          value={nextStatus}
                          onChange={(e) => setNextStatus(e.target.value as GrievanceStatus)}
                          className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg bg-white text-slate-900 focus:outline-none focus:border-[#1D4ED8]"
                        >
                          {nextOptions.map((opt) => (
                            <option key={opt} value={opt}>
                              {STATUS_CONFIG[opt].label}
                            </option>
                          ))}
                        </select>
                      </div>
                      <div className="sm:col-span-8">
                        <label
                          htmlFor={`remark-input-${issue.id}`}
                          className="block text-xs font-medium text-slate-700 mb-1"
                        >
                          Official Resolution Remark
                        </label>
                        <input
                          id={`remark-input-${issue.id}`}
                          type="text"
                          value={remark}
                          onChange={(e) => setRemark(e.target.value)}
                          placeholder="e.g., Field crew patched pothole and inspected lane clearance."
                          maxLength={300}
                          className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg bg-white text-slate-900 focus:outline-none focus:border-[#1D4ED8]"
                        />
                      </div>
                    </div>

                    {formError && <p className="text-xs text-red-700">{formError}</p>}

                    <div className="flex justify-end gap-2">
                      <button
                        type="button"
                        onClick={() => setEditingId(null)}
                        className="px-3.5 py-1.5 text-xs font-medium text-slate-700 bg-white border border-slate-300 rounded-lg hover:bg-slate-50 cursor-pointer"
                      >
                        Cancel
                      </button>
                      <button
                        type="button"
                        disabled={saving}
                        onClick={() => handleSaveStatus(issue)}
                        className="px-4 py-1.5 text-xs font-medium text-white bg-[#1D4ED8] rounded-lg hover:bg-[#1E40AF] disabled:opacity-60 cursor-pointer"
                      >
                        {saving ? 'Saving...' : 'Save Status Update'}
                      </button>
                    </div>
                  </div>
                )}
              </div>
            );
          })
        )}
      </div>
    </div>
  );
}
