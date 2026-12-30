import { ArrowRight, ThumbsUp, Search } from 'lucide-react';
import {
  CATEGORY_CONFIG,
  HERO_IMAGE_URL,
  type Grievance,
  type GrievanceCategory,
  type ViewRoute,
} from '../types/grievance';
import type { DashboardMetrics } from '../utils/grievanceLogic';
import { formatRelativeDate } from '../utils/grievanceLogic';
import { StatusLabel } from './StatusText';
import { IssueImage } from './IssueImage';

interface OverviewViewProps {
  metrics: DashboardMetrics;
  grievances: Grievance[];
  upvotedIds: Set<string>;
  onOpenReport: () => void;
  onNavigate: (view: ViewRoute) => void;
  onSelectCategory: (category: GrievanceCategory) => void;
  onSelectGrievance: (grievance: Grievance) => void;
  onToggleUpvote: (grievance: Grievance) => void;
}

export function OverviewView({
  metrics,
  grievances,
  upvotedIds,
  onOpenReport,
  onNavigate,
  onSelectCategory,
  onSelectGrievance,
  onToggleUpvote,
}: OverviewViewProps) {
  const sortedOpen = [...grievances]
    .filter((g) => g.status !== 'resolved' && g.status !== 'rejected')
    .sort((a, b) => b.upvotesCount - a.upvotesCount);
  const seenCategories = new Set<GrievanceCategory>();
  const priorityIssues: Grievance[] = [];
  for (const item of sortedOpen) {
    if (!seenCategories.has(item.category)) {
      seenCategories.add(item.category);
      priorityIssues.push(item);
      if (priorityIssues.length === 3) break;
    }
  }
  for (const item of sortedOpen) {
    if (priorityIssues.length >= 3) break;
    if (!priorityIssues.some((p) => p.id === item.id)) {
      priorityIssues.push(item);
    }
  }

  const maxCategoryCount = Math.max(1, ...metrics.byCategory.map((c) => c.count));

  return (
    <div className="space-y-12">
      {/* Hero Split — balanced items-stretch */}
      <section className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-stretch pt-2">
        <div className="lg:col-span-6 flex flex-col justify-between py-2 lg:py-4">
          <div className="space-y-5">
            <p className="text-sm font-medium text-[#1D4ED8]">Municipal Grievance Portal</p>
            <h1 className="text-3xl sm:text-4xl lg:text-[44px] font-bold tracking-[-0.025em] text-slate-900 leading-[1.12]">
              Report civic issues and follow every resolution step.
            </h1>
            <p className="text-base text-slate-600 leading-relaxed max-w-xl">
              Submit potholes, streetlight failures, drainage blockages, and sanitation complaints directly
              to your ward office. Track department assignments, response deadlines, and verified closures
              using a single complaint ID.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-3 pt-8">
            <button
              type="button"
              onClick={onOpenReport}
              className="px-5 py-2.5 text-sm font-medium text-white bg-[#1D4ED8] rounded-lg hover:bg-[#1E40AF] transition-colors cursor-pointer whitespace-nowrap"
            >
              Report an Issue
            </button>
            <button
              type="button"
              onClick={() => onNavigate('track')}
              className="inline-flex items-center gap-2 px-5 py-2.5 text-sm font-medium text-slate-800 bg-white border border-slate-300 rounded-lg hover:bg-slate-50 transition-colors cursor-pointer whitespace-nowrap"
            >
              <Search className="w-4 h-4 text-slate-500" aria-hidden="true" />
              Track by ID
            </button>
          </div>
        </div>

        <div className="lg:col-span-6 rounded-xl overflow-hidden border border-slate-200 bg-slate-100 min-h-[260px]">
          <img
            src={HERO_IMAGE_URL}
            alt="Heavy vehicle parked along a damaged roadside edge during civic road inspection"
            decoding="async"
            fetchPriority="high"
            referrerPolicy="no-referrer"
            className="w-full h-full object-cover object-center min-h-[260px] max-h-[380px] lg:max-h-none"
          />
        </div>
      </section>

      {/* Full-width 4-column KPI strip below hero */}
      <section aria-label="Resolution summary metrics" className="bg-white rounded-xl border border-slate-200">
        <div className="grid grid-cols-2 lg:grid-cols-4 divide-y lg:divide-y-0 lg:divide-x divide-slate-200">
          <div className="p-6">
            <p className="text-xs font-medium text-slate-500">Total Reported</p>
            <p className="mt-2 font-mono text-3xl font-semibold text-slate-900 tabular-nums">
              {metrics.total}
            </p>
            <p className="mt-1 text-xs text-slate-500">Across 5 municipal wards</p>
          </div>
          <div className="p-6">
            <p className="text-xs font-medium text-slate-500">Open Complaints</p>
            <p className="mt-2 font-mono text-3xl font-semibold text-slate-900 tabular-nums">
              {metrics.open}
            </p>
            <p className="mt-1 text-xs text-slate-500">
              {metrics.inProgress} in progress · {metrics.overdue} overdue
            </p>
          </div>
          <div className="p-6">
            <p className="text-xs font-medium text-slate-500">Resolved Issues</p>
            <p className="mt-2 font-mono text-3xl font-semibold text-slate-900 tabular-nums">
              {metrics.resolved}
            </p>
            <p className="mt-1 text-xs text-slate-500">
              {metrics.avgResolutionHours > 0
                ? `Avg. ${metrics.avgResolutionHours}h turnaround`
                : 'Verified closures'}
            </p>
          </div>
          <div className="p-6">
            <p className="text-xs font-medium text-slate-500">Resolution Rate</p>
            <p className="mt-2 font-mono text-3xl font-semibold text-[#1D4ED8] tabular-nums">
              {metrics.resolutionRate}%
            </p>
            <p className="mt-1 text-xs text-slate-500">Completed within register</p>
          </div>
        </div>
      </section>

      {/* Featured Citizen Priority Issues */}
      <section className="space-y-5">
        <div className="flex items-end justify-between gap-4 border-b border-slate-200 pb-3">
          <div>
            <h2 className="text-xl font-semibold text-slate-900">Most Upvoted Open Issues</h2>
            <p className="text-sm text-slate-600 mt-0.5">
              Active complaints receiving the highest neighborhood attention.
            </p>
          </div>
          <button
            type="button"
            onClick={() => onNavigate('issues')}
            className="inline-flex items-center gap-1.5 text-sm font-medium text-[#1D4ED8] hover:text-[#1E40AF] whitespace-nowrap cursor-pointer"
          >
            View all issues
            <ArrowRight className="w-4 h-4" aria-hidden="true" />
          </button>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
          {priorityIssues.map((issue) => {
            const upvoted = upvotedIds.has(issue.id);
            return (
              <article
                key={issue.id}
                className="bg-white border border-slate-200 rounded-xl overflow-hidden flex flex-col justify-between transition-colors hover:border-slate-300"
              >
                <div>
                  <button
                    type="button"
                    onClick={() => onSelectGrievance(issue)}
                    className="block w-full text-left cursor-pointer focus:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-blue-600"
                  >
                    <IssueImage
                      category={issue.category}
                      photoKey={issue.photoKey}
                      alt={`${CATEGORY_CONFIG[issue.category].label}: ${issue.title}`}
                      className="w-full h-44 object-cover border-b border-slate-100"
                    />
                  </button>
                  <div className="p-5 space-y-2.5">
                    <div className="flex items-center justify-between gap-2 text-xs text-slate-500">
                      <span className="font-mono text-slate-600 tabular-nums">{issue.trackingCode}</span>
                      <StatusLabel status={issue.status} compact />
                    </div>
                    <h3 className="text-base font-semibold text-slate-900 leading-snug">
                      <button
                        type="button"
                        onClick={() => onSelectGrievance(issue)}
                        className="text-left hover:text-[#1D4ED8] transition-colors cursor-pointer"
                      >
                        {issue.title}
                      </button>
                    </h3>
                    <p className="text-xs text-slate-500">
                      {CATEGORY_CONFIG[issue.category].shortLabel}
                      <span aria-hidden="true" className="mx-1.5">·</span>
                      {issue.wardName}
                      <span aria-hidden="true" className="mx-1.5">·</span>
                      {formatRelativeDate(issue.createdAtIso)}
                    </p>
                  </div>
                </div>

                <div className="px-5 py-3 border-t border-slate-100 flex items-center justify-between text-xs">
                  <button
                    type="button"
                    onClick={() => onToggleUpvote(issue)}
                    aria-pressed={upvoted}
                    aria-label={`Upvote ${issue.title}`}
                    className={`inline-flex items-center gap-1.5 font-medium transition-colors cursor-pointer ${
                      upvoted ? 'text-[#1D4ED8]' : 'text-slate-600 hover:text-slate-900'
                    }`}
                  >
                    <ThumbsUp className="w-3.5 h-3.5" aria-hidden="true" />
                    <span className="tabular-nums">{issue.upvotesCount}</span>
                    <span>support</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => onSelectGrievance(issue)}
                    className="font-medium text-slate-700 hover:text-[#1D4ED8] cursor-pointer"
                  >
                    Inspect details
                  </button>
                </div>
              </article>
            );
          })}
        </div>
      </section>

      {/* Category Breakdown & Ward Status */}
      <section className="grid grid-cols-1 lg:grid-cols-12 gap-8">
        <div className="lg:col-span-7 bg-white border border-slate-200 rounded-xl p-6 space-y-5">
          <div className="flex items-center justify-between gap-4">
            <h2 className="text-lg font-semibold text-slate-900">Complaints by Category</h2>
            <span className="text-xs text-slate-500">Click a category to filter</span>
          </div>
          <div className="space-y-4">
            {metrics.byCategory.map((row) => {
              const pct = Math.round((row.count / maxCategoryCount) * 100);
              return (
                <button
                  key={row.category}
                  type="button"
                  onClick={() => onSelectCategory(row.category)}
                  className="w-full text-left group cursor-pointer focus:outline-none focus-visible:ring-2 focus-visible:ring-blue-600 rounded"
                >
                  <div className="flex items-center justify-between text-sm mb-1.5">
                    <span className="font-medium text-slate-800 group-hover:text-[#1D4ED8] transition-colors">
                      {CATEGORY_CONFIG[row.category].label}
                    </span>
                    <span className="font-mono text-xs text-slate-500 tabular-nums">
                      {row.count} reported · {row.resolved} resolved
                    </span>
                  </div>
                  <div className="h-2 w-full bg-slate-100 rounded-full overflow-hidden">
                    <div
                      className="h-full rounded-full transition-all duration-200"
                      style={{ width: `${row.count > 0 ? Math.max(8, pct) : 0}%`, backgroundColor: row.color }}
                    />
                  </div>
                </button>
              );
            })}
          </div>
        </div>

        <div className="lg:col-span-5 bg-white border border-slate-200 rounded-xl p-6 space-y-5 flex flex-col justify-between">
          <div className="space-y-4">
            <div className="flex items-center justify-between gap-4">
              <h2 className="text-lg font-semibold text-slate-900">Ward Workload</h2>
              <button
                type="button"
                onClick={() => onNavigate('map')}
                className="text-xs font-medium text-[#1D4ED8] hover:text-[#1E40AF] cursor-pointer"
              >
                Open map
              </button>
            </div>
            <div className="divide-y divide-slate-100">
              {metrics.byWard.map((w) => (
                <div key={w.wardId} className="py-3 flex items-center justify-between text-sm">
                  <div>
                    <p className="font-medium text-slate-800">{w.wardName}</p>
                    <p className="text-xs text-slate-500 font-mono uppercase">{w.wardId}</p>
                  </div>
                  <div className="text-right font-mono tabular-nums">
                    <p className="text-sm font-semibold text-slate-900">{w.open} open</p>
                    <p className="text-xs text-slate-500">{w.total} total</p>
                  </div>
                </div>
              ))}
            </div>
          </div>
          <p className="text-xs text-slate-500 pt-2 border-t border-slate-100">
            SLA targets vary by urgency: 24h for streetlights &amp; waste, 36h for drainage &amp; water, 48h for roads.
          </p>
        </div>
      </section>
    </div>
  );
}
