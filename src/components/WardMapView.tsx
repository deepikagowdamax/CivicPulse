import { useState } from 'react';
import { MapPin, ArrowRight } from 'lucide-react';
import {
  CATEGORY_CONFIG,
  WARD_DEFINITIONS,
  type Grievance,
  type GrievanceCategory,
} from '../types/grievance';
import { getSlaStatus } from '../utils/grievanceLogic';
import { StatusLabel } from './StatusText';
import { IssueImage } from './IssueImage';

interface WardMapViewProps {
  grievances: Grievance[];
  onSelectGrievance: (grievance: Grievance) => void;
  onTrackGrievance: (trackingCode: string) => void;
}

export function WardMapView({ grievances, onSelectGrievance, onTrackGrievance }: WardMapViewProps) {
  const [categoryFilter, setCategoryFilter] = useState<GrievanceCategory | 'all'>('all');
  const [selectedWardId, setSelectedWardId] = useState<string | 'all'>('all');
  const [selectedId, setSelectedId] = useState<string | null>(grievances[0]?.id ?? null);

  const visibleIssues = grievances.filter((g) => {
    if (categoryFilter !== 'all' && g.category !== categoryFilter) return false;
    if (selectedWardId !== 'all' && g.wardId !== selectedWardId) return false;
    return true;
  });

  const activeIssue =
    visibleIssues.find((g) => g.id === selectedId) ?? visibleIssues[0] ?? null;

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 border-b border-slate-200 pb-4">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-slate-900">Ward Issue Map</h1>
          <p className="text-sm text-slate-600 mt-1">
            Inspect active and resolved civic reports plotted across municipal wards.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <label htmlFor="map-category" className="sr-only">
            Filter map by category
          </label>
          <select
            id="map-category"
            value={categoryFilter}
            onChange={(e) => setCategoryFilter(e.target.value as GrievanceCategory | 'all')}
            className="px-3 py-2 text-sm border border-slate-300 rounded-lg bg-white text-slate-900 focus:outline-none focus:border-[#1D4ED8]"
          >
            <option value="all">All categories</option>
            {(Object.keys(CATEGORY_CONFIG) as GrievanceCategory[]).map((key) => (
              <option key={key} value={key}>
                {CATEGORY_CONFIG[key].label}
              </option>
            ))}
          </select>

          <label htmlFor="map-ward" className="sr-only">
            Filter map by ward
          </label>
          <select
            id="map-ward"
            value={selectedWardId}
            onChange={(e) => setSelectedWardId(e.target.value)}
            className="px-3 py-2 text-sm border border-slate-300 rounded-lg bg-white text-slate-900 focus:outline-none focus:border-[#1D4ED8]"
          >
            <option value="all">All wards</option>
            {WARD_DEFINITIONS.map((w) => (
              <option key={w.id} value={w.id}>
                {w.name}
              </option>
            ))}
          </select>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-stretch">
        {/* Interactive Ward SVG Map */}
        <div className="lg:col-span-8 bg-white border border-slate-200 rounded-xl p-4 sm:p-5 flex flex-col">
          <div className="relative w-full aspect-[16/10] bg-[#EEF2F6] border border-slate-200 rounded-lg overflow-hidden">
            <svg
              viewBox="0 0 100 100"
              preserveAspectRatio="xMidYMid meet"
              className="w-full h-full"
              role="img"
              aria-label="Interactive city ward map showing plotted civic complaints"
            >
              {/* Subtle municipal grid lines */}
              {[20, 40, 60, 80].map((v) => (
                <g key={v} opacity="0.4">
                  <line x1={v} y1="0" x2={v} y2="100" stroke="#CBD5E1" strokeWidth="0.25" />
                  <line x1="0" y1={v} x2="100" y2={v} stroke="#CBD5E1" strokeWidth="0.25" />
                </g>
              ))}

              {/* Main arterial road lines */}
              <path
                d="M 0 46 Q 50 44 100 47"
                fill="none"
                stroke="#FFFFFF"
                strokeWidth="2.2"
              />
              <path
                d="M 46 0 Q 45 50 44 100"
                fill="none"
                stroke="#FFFFFF"
                strokeWidth="2.2"
              />
              <path
                d="M 10 92 Q 52 58 95 16"
                fill="none"
                stroke="#FFFFFF"
                strokeWidth="1.2"
                strokeDasharray="1.5 1.2"
              />

              {/* Ward Polygons */}
              {WARD_DEFINITIONS.map((ward) => {
                const isSelected = selectedWardId === ward.id;
                const dim = selectedWardId !== 'all' && !isSelected;
                return (
                  <g key={ward.id}>
                    <path
                      d={ward.path}
                      fill={isSelected ? '#DBEAFE' : '#FFFFFF'}
                      fillOpacity={dim ? 0.35 : isSelected ? 0.85 : 0.72}
                      stroke={isSelected ? '#1D4ED8' : '#94A3B8'}
                      strokeWidth={isSelected ? 0.7 : 0.35}
                      className="transition-colors cursor-pointer"
                      onClick={() => setSelectedWardId(selectedWardId === ward.id ? 'all' : ward.id)}
                    />
                    <text
                      x={ward.labelX}
                      y={ward.labelY}
                      textAnchor="middle"
                      fontSize="2.2"
                      fontWeight="600"
                      fill="#475569"
                      stroke="#FFFFFF"
                      strokeWidth="0.6"
                      paintOrder="stroke"
                      pointerEvents="none"
                      opacity={dim ? 0.35 : 0.9}
                    >
                      {ward.name}
                    </text>
                  </g>
                );
              })}

              {/* Issue Pins */}
              {visibleIssues.map((issue) => {
                const isActive = activeIssue?.id === issue.id;
                const color =
                  issue.status === 'resolved'
                    ? '#15803D'
                    : CATEGORY_CONFIG[issue.category].color;
                return (
                  <g
                    key={issue.id}
                    transform={`translate(${issue.mapX}, ${issue.mapY})`}
                    role="button"
                    tabIndex={0}
                    aria-label={`${issue.trackingCode} ${issue.title} in ${issue.wardName}`}
                    onClick={() => setSelectedId(issue.id)}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter' || e.key === ' ') {
                        e.preventDefault();
                        setSelectedId(issue.id);
                      }
                    }}
                    className="cursor-pointer focus:outline-none"
                  >
                    {isActive && (
                      <circle r="4.8" fill={color} fillOpacity="0.22" />
                    )}
                    <circle
                      r={isActive ? 2.8 : 2.1}
                      fill={color}
                      stroke="#FFFFFF"
                      strokeWidth="0.7"
                    />
                  </g>
                );
              })}
            </svg>
          </div>

          {/* Map Legend */}
          <div className="flex flex-wrap items-center gap-x-5 gap-y-2 pt-4 text-xs text-slate-600">
            {(Object.keys(CATEGORY_CONFIG) as GrievanceCategory[]).map((key) => (
              <span key={key} className="inline-flex items-center gap-1.5">
                <span
                  aria-hidden="true"
                  className="w-2.5 h-2.5 rounded-full inline-block"
                  style={{ backgroundColor: CATEGORY_CONFIG[key].color }}
                />
                {CATEGORY_CONFIG[key].shortLabel}
              </span>
            ))}
            <span className="inline-flex items-center gap-1.5">
              <span aria-hidden="true" className="w-2.5 h-2.5 rounded-full inline-block bg-emerald-700" />
              Resolved
            </span>
          </div>
        </div>

        {/* Selected Issue Inspector */}
        <aside className="lg:col-span-4 bg-white border border-slate-200 rounded-xl overflow-hidden flex flex-col justify-between">
          {activeIssue ? (
            <>
              <div>
                <IssueImage
                  category={activeIssue.category}
                  photoKey={activeIssue.photoKey}
                  alt={`${CATEGORY_CONFIG[activeIssue.category].label}: ${activeIssue.title}`}
                  className="w-full h-44 object-cover border-b border-slate-100"
                />
                <div className="p-5 space-y-3">
                  <div className="flex items-center justify-between gap-2 text-xs">
                    <span className="font-mono text-slate-600 tabular-nums">{activeIssue.trackingCode}</span>
                    <StatusLabel status={activeIssue.status} compact />
                  </div>
                  <h2 className="text-lg font-semibold text-slate-900 leading-snug">
                    {activeIssue.title}
                  </h2>
                  <p className="inline-flex items-start gap-1.5 text-xs text-slate-600">
                    <MapPin className="w-3.5 h-3.5 text-slate-400 shrink-0 mt-0.5" aria-hidden="true" />
                    <span>
                      {activeIssue.locationLabel}, {activeIssue.wardName}
                    </span>
                  </p>
                  <p className="text-sm text-slate-600 leading-relaxed">{activeIssue.description}</p>

                  <dl className="grid grid-cols-2 gap-3 pt-3 border-t border-slate-100 text-xs">
                    <div>
                      <dt className="text-slate-500">Department</dt>
                      <dd className="font-medium text-slate-900 mt-0.5">{activeIssue.department}</dd>
                    </div>
                    <div>
                      <dt className="text-slate-500">SLA Status</dt>
                      <dd
                        className={`font-mono font-medium mt-0.5 tabular-nums ${
                          getSlaStatus(activeIssue).isOverdue ? 'text-red-700' : 'text-slate-900'
                        }`}
                      >
                        {getSlaStatus(activeIssue).label}
                      </dd>
                    </div>
                  </dl>
                </div>
              </div>

              <div className="p-5 pt-0 flex flex-col gap-2">
                <button
                  type="button"
                  onClick={() => onSelectGrievance(activeIssue)}
                  className="w-full py-2 px-4 text-sm font-medium text-white bg-[#1D4ED8] rounded-lg hover:bg-[#1E40AF] transition-colors cursor-pointer"
                >
                  Open Full Details
                </button>
                <button
                  type="button"
                  onClick={() => onTrackGrievance(activeIssue.trackingCode)}
                  className="w-full inline-flex items-center justify-center gap-1.5 py-2 px-4 text-sm font-medium text-slate-700 bg-white border border-slate-300 rounded-lg hover:bg-slate-50 transition-colors cursor-pointer"
                >
                  View Resolution Timeline
                  <ArrowRight className="w-3.5 h-3.5" aria-hidden="true" />
                </button>
              </div>
            </>
          ) : (
            <div className="p-8 text-center text-sm text-slate-500 my-auto">
              No complaints found for the selected ward and category filters.
            </div>
          )}
        </aside>
      </div>
    </div>
  );
}
