import { useState } from 'react';
import { LayoutGrid, List, Search, ThumbsUp, X } from 'lucide-react';
import {
  CATEGORY_CONFIG,
  PRIORITY_CONFIG,
  STATUS_CONFIG,
  WARD_DEFINITIONS,
  type FilterState,
  type Grievance,
  type GrievanceCategory,
  type GrievancePriority,
  type GrievanceStatus,
} from '../types/grievance';
import { formatRelativeDate, getSlaStatus } from '../utils/grievanceLogic';
import { StatusLabel } from './StatusText';
import { IssueImage } from './IssueImage';

interface IssuesViewProps {
  items: Grievance[];
  totalCount: number;
  filter: FilterState;
  upvotedIds: Set<string>;
  onFilterChange: (next: Partial<FilterState>) => void;
  onResetFilters: () => void;
  onSelectGrievance: (grievance: Grievance) => void;
  onToggleUpvote: (grievance: Grievance) => void;
  onOpenReport: () => void;
}

export function IssuesView({
  items,
  totalCount,
  filter,
  upvotedIds,
  onFilterChange,
  onResetFilters,
  onSelectGrievance,
  onToggleUpvote,
  onOpenReport,
}: IssuesViewProps) {
  const [layout, setLayout] = useState<'table' | 'cards'>('table');
  const hasFilters =
    filter.search.trim().length > 0 ||
    filter.category !== 'all' ||
    filter.status !== 'all' ||
    filter.priority !== 'all' ||
    filter.wardId !== 'all';

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 border-b border-slate-200 pb-4">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-slate-900">Public Grievance Register</h1>
          <p className="text-sm text-slate-600 mt-1">
            Showing <span className="font-mono font-medium tabular-nums text-slate-900">{items.length}</span> of{' '}
            <span className="font-mono tabular-nums">{totalCount}</span> civic complaints.
          </p>
        </div>

        <div className="flex items-center gap-1 p-1 bg-slate-100 rounded-lg self-start sm:self-auto">
          <button
            type="button"
            onClick={() => setLayout('table')}
            aria-pressed={layout === 'table'}
            className={`inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-md transition-colors cursor-pointer ${
              layout === 'table' ? 'bg-white text-slate-900 shadow-xs' : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            <List className="w-3.5 h-3.5" aria-hidden="true" />
            Table
          </button>
          <button
            type="button"
            onClick={() => setLayout('cards')}
            aria-pressed={layout === 'cards'}
            className={`inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-md transition-colors cursor-pointer ${
              layout === 'cards' ? 'bg-white text-slate-900 shadow-xs' : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            <LayoutGrid className="w-3.5 h-3.5" aria-hidden="true" />
            Cards
          </button>
        </div>
      </div>

      {/* Filter Bar */}
      <div className="bg-white border border-slate-200 rounded-xl p-4 space-y-3">
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-12 gap-3">
          <div className="lg:col-span-4 relative">
            <Search
              className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none"
              aria-hidden="true"
            />
            <label htmlFor="issue-search" className="sr-only">
              Search complaints
            </label>
            <input
              id="issue-search"
              type="text"
              value={filter.search}
              onChange={(e) => onFilterChange({ search: e.target.value })}
              placeholder="Search ID, street, or issue..."
              className="w-full pl-9 pr-3 py-2 text-sm border border-slate-300 rounded-lg bg-white text-slate-900 placeholder:text-slate-400 focus:outline-none focus:border-[#1D4ED8] focus:ring-2 focus:ring-blue-100"
            />
          </div>

          <div className="lg:col-span-2">
            <label htmlFor="filter-category" className="sr-only">
              Filter by category
            </label>
            <select
              id="filter-category"
              value={filter.category}
              onChange={(e) => onFilterChange({ category: e.target.value as GrievanceCategory | 'all' })}
              className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg bg-white text-slate-900 focus:outline-none focus:border-[#1D4ED8]"
            >
              <option value="all">All categories</option>
              {(Object.keys(CATEGORY_CONFIG) as GrievanceCategory[]).map((key) => (
                <option key={key} value={key}>
                  {CATEGORY_CONFIG[key].shortLabel}
                </option>
              ))}
            </select>
          </div>

          <div className="lg:col-span-2">
            <label htmlFor="filter-status" className="sr-only">
              Filter by status
            </label>
            <select
              id="filter-status"
              value={filter.status}
              onChange={(e) => onFilterChange({ status: e.target.value as GrievanceStatus | 'all' })}
              className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg bg-white text-slate-900 focus:outline-none focus:border-[#1D4ED8]"
            >
              <option value="all">All statuses</option>
              {(Object.keys(STATUS_CONFIG) as GrievanceStatus[]).map((key) => (
                <option key={key} value={key}>
                  {STATUS_CONFIG[key].label}
                </option>
              ))}
            </select>
          </div>

          <div className="lg:col-span-2">
            <label htmlFor="filter-ward" className="sr-only">
              Filter by ward
            </label>
            <select
              id="filter-ward"
              value={filter.wardId}
              onChange={(e) => onFilterChange({ wardId: e.target.value })}
              className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg bg-white text-slate-900 focus:outline-none focus:border-[#1D4ED8]"
            >
              <option value="all">All wards</option>
              {WARD_DEFINITIONS.map((ward) => (
                <option key={ward.id} value={ward.id}>
                  {ward.name}
                </option>
              ))}
            </select>
          </div>

          <div className="lg:col-span-2">
            <label htmlFor="filter-sort" className="sr-only">
              Sort complaints
            </label>
            <select
              id="filter-sort"
              value={filter.sortBy}
              onChange={(e) => onFilterChange({ sortBy: e.target.value as FilterState['sortBy'] })}
              className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg bg-white text-slate-900 focus:outline-none focus:border-[#1D4ED8]"
            >
              <option value="newest">Newest first</option>
              <option value="upvotes">Most supported</option>
              <option value="priority">Highest priority</option>
              <option value="sla">SLA urgency</option>
            </select>
          </div>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-2 pt-1 text-xs">
          <div className="flex flex-wrap items-center gap-1.5">
            <span className="text-slate-500 mr-1">Priority:</span>
            {(['all', 'critical', 'high', 'medium', 'low'] as const).map((p) => (
              <button
                key={p}
                type="button"
                onClick={() => onFilterChange({ priority: p as GrievancePriority | 'all' })}
                className={`px-2.5 py-1 rounded-md font-medium transition-colors cursor-pointer ${
                  filter.priority === p
                    ? 'bg-slate-900 text-white'
                    : 'text-slate-600 hover:bg-slate-100 hover:text-slate-900'
                }`}
              >
                {p === 'all' ? 'All' : PRIORITY_CONFIG[p].label}
              </button>
            ))}
          </div>

          {hasFilters && (
            <button
              type="button"
              onClick={onResetFilters}
              className="inline-flex items-center gap-1 text-slate-600 hover:text-[#1D4ED8] font-medium cursor-pointer"
            >
              <X className="w-3.5 h-3.5" aria-hidden="true" />
              Clear filters
            </button>
          )}
        </div>
      </div>

      {/* Empty State */}
      {items.length === 0 ? (
        <div className="bg-white border border-slate-200 rounded-xl p-12 text-center">
          <p className="text-base font-semibold text-slate-900">No complaints match these filters</p>
          <p className="text-sm text-slate-500 mt-1 mb-6">
            Try adjusting your search or clearing active filters to view all municipal issues.
          </p>
          <div className="flex items-center justify-center gap-3">
            {hasFilters && (
              <button
                type="button"
                onClick={onResetFilters}
                className="px-4 py-2 text-sm font-medium text-slate-700 bg-white border border-slate-300 rounded-lg hover:bg-slate-50 cursor-pointer"
              >
                Clear filters
              </button>
            )}
            <button
              type="button"
              onClick={onOpenReport}
              className="px-4 py-2 text-sm font-medium text-white bg-[#1D4ED8] rounded-lg hover:bg-[#1E40AF] cursor-pointer"
            >
              Report Issue
            </button>
          </div>
        </div>
      ) : layout === 'table' ? (
        <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-slate-200 bg-slate-50/70 text-xs font-medium text-slate-500">
                  <th className="py-3 px-4 whitespace-nowrap">Tracking ID</th>
                  <th className="py-3 px-4">Issue &amp; Location</th>
                  <th className="py-3 px-4 whitespace-nowrap">Category</th>
                  <th className="py-3 px-4 whitespace-nowrap">Status</th>
                  <th className="py-3 px-4 whitespace-nowrap">SLA</th>
                  <th className="py-3 px-4 text-right whitespace-nowrap">Support</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 text-sm">
                {items.map((issue) => {
                  const sla = getSlaStatus(issue);
                  const upvoted = upvotedIds.has(issue.id);
                  return (
                    <tr key={issue.id} className="hover:bg-slate-50/80 transition-colors">
                      <td className="py-3.5 px-4 font-mono text-xs text-slate-600 tabular-nums whitespace-nowrap align-top">
                        <button
                          type="button"
                          onClick={() => onSelectGrievance(issue)}
                          className="hover:text-[#1D4ED8] hover:underline cursor-pointer"
                        >
                          {issue.trackingCode}
                        </button>
                      </td>
                      <td className="py-3.5 px-4 align-top max-w-md">
                        <button
                          type="button"
                          onClick={() => onSelectGrievance(issue)}
                          className="text-left font-medium text-slate-900 hover:text-[#1D4ED8] transition-colors cursor-pointer block"
                        >
                          {issue.title}
                        </button>
                        <p className="text-xs text-slate-500 mt-0.5 truncate">
                          {issue.locationLabel} · {issue.wardName} ·{' '}
                          <span className={PRIORITY_CONFIG[issue.priority].textClass}>
                            {PRIORITY_CONFIG[issue.priority].label} priority
                          </span>
                        </p>
                      </td>
                      <td className="py-3.5 px-4 text-xs text-slate-700 whitespace-nowrap align-top">
                        {CATEGORY_CONFIG[issue.category].shortLabel}
                      </td>
                      <td className="py-3.5 px-4 whitespace-nowrap align-top">
                        <StatusLabel status={issue.status} />
                      </td>
                      <td
                        className={`py-3.5 px-4 font-mono text-xs tabular-nums whitespace-nowrap align-top ${
                          sla.isOverdue ? 'text-red-700 font-medium' : 'text-slate-500'
                        }`}
                      >
                        {sla.label}
                      </td>
                      <td className="py-3.5 px-4 text-right whitespace-nowrap align-top">
                        <button
                          type="button"
                          onClick={() => onToggleUpvote(issue)}
                          aria-pressed={upvoted}
                          aria-label={`Upvote ${issue.title}`}
                          className={`inline-flex items-center gap-1.5 px-2.5 py-1 text-xs font-mono font-medium rounded-md border transition-colors cursor-pointer tabular-nums ${
                            upvoted
                              ? 'border-blue-200 bg-blue-50 text-[#1D4ED8]'
                              : 'border-slate-200 text-slate-600 hover:border-slate-300 hover:text-slate-900'
                          }`}
                        >
                          <ThumbsUp className="w-3 h-3" aria-hidden="true" />
                          {issue.upvotesCount}
                        </button>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
          {items.map((issue) => {
            const sla = getSlaStatus(issue);
            const upvoted = upvotedIds.has(issue.id);
            return (
              <article
                key={issue.id}
                className="bg-white border border-slate-200 rounded-xl overflow-hidden flex flex-col justify-between hover:border-slate-300 transition-colors"
              >
                <div>
                  <button
                    type="button"
                    onClick={() => onSelectGrievance(issue)}
                    className="block w-full text-left cursor-pointer"
                  >
                    <IssueImage
                      category={issue.category}
                      photoKey={issue.photoKey}
                      alt={`${CATEGORY_CONFIG[issue.category].label}: ${issue.title}`}
                      className="w-full h-40 object-cover border-b border-slate-100"
                    />
                  </button>
                  <div className="p-5 space-y-2">
                    <div className="flex items-center justify-between gap-2 text-xs">
                      <span className="font-mono text-slate-600 tabular-nums">{issue.trackingCode}</span>
                      <StatusLabel status={issue.status} compact />
                    </div>
                    <h3 className="text-base font-semibold text-slate-900 leading-snug">
                      <button
                        type="button"
                        onClick={() => onSelectGrievance(issue)}
                        className="text-left hover:text-[#1D4ED8] cursor-pointer"
                      >
                        {issue.title}
                      </button>
                    </h3>
                    <p className="text-xs text-slate-500">
                      {CATEGORY_CONFIG[issue.category].shortLabel} · {issue.wardName} ·{' '}
                      {formatRelativeDate(issue.createdAtIso)}
                    </p>
                    <p className="text-sm text-slate-600 line-clamp-2">{issue.description}</p>
                  </div>
                </div>
                <div className="px-5 py-3 border-t border-slate-100 flex items-center justify-between text-xs">
                  <button
                    type="button"
                    onClick={() => onToggleUpvote(issue)}
                    aria-pressed={upvoted}
                    aria-label={`Upvote ${issue.title}`}
                    className={`inline-flex items-center gap-1.5 font-medium cursor-pointer ${
                      upvoted ? 'text-[#1D4ED8]' : 'text-slate-600 hover:text-slate-900'
                    }`}
                  >
                    <ThumbsUp className="w-3.5 h-3.5" aria-hidden="true" />
                    <span className="tabular-nums">{issue.upvotesCount}</span>
                  </button>
                  <span className={`font-mono tabular-nums ${sla.isOverdue ? 'text-red-700 font-medium' : 'text-slate-500'}`}>
                    {sla.label}
                  </span>
                </div>
              </article>
            );
          })}
        </div>
      )}
    </div>
  );
}
