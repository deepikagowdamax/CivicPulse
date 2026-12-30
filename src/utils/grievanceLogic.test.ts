import test from 'node:test';
import assert from 'node:assert/strict';
import {
  buildCsvExport,
  computeDashboardMetrics,
  filterAndSortGrievances,
  generateTrackingCode,
  getSlaStatus,
  validateNewGrievance,
} from './grievanceLogic';
import type { Grievance } from '../types/grievance';

const BASE_NOW = Date.parse('2026-12-25T12:00:00.000Z');

function makeGrievance(overrides: Partial<Grievance>): Grievance {
  return {
    id: 'grv_1',
    trackingCode: 'GRV-2026-1001',
    title: 'Deep pothole near bus stop',
    description: 'Large pothole obstructing morning traffic lane.',
    category: 'pothole',
    priority: 'high',
    status: 'submitted',
    wardId: 'ward-01',
    wardName: 'Bidadi Ward 1',
    locationLabel: 'MG Road Junction',
    mapX: 25,
    mapY: 30,
    department: 'Roads & Infrastructure',
    assignedOfficer: 'R. Kulkarni (JE)',
    slaHours: 48,
    reporterId: 'user_1',
    reporterName: 'Aarav Sharma',
    photoKey: 'pothole',
    upvotesCount: 5,
    latestRemark: 'Complaint logged.',
    isPublic: true,
    createdAtIso: '2026-12-24T12:00:00.000Z',
    updatedAtIso: '2026-12-24T12:00:00.000Z',
    history: [],
    ...overrides,
  };
}

test('validateNewGrievance catches missing and invalid inputs', () => {
  const errors = validateNewGrievance({
    title: 'Hi',
    description: 'short',
    category: 'pothole',
    priority: 'medium',
    wardId: 'invalid-ward',
    locationLabel: 'a',
    reporterName: 'A',
    reporterPhone: 'abc-invalid',
    photoKey: 'none',
  });
  assert.ok(errors.title);
  assert.ok(errors.description);
  assert.ok(errors.wardId);
  assert.ok(errors.locationLabel);
  assert.ok(errors.reporterName);
  assert.ok(errors.reporterPhone);
});

test('validateNewGrievance accepts valid payload with optional blank phone', () => {
  const errors = validateNewGrievance({
    title: 'Streetlight outage on 4th Cross',
    description: 'Three consecutive LED poles are dark after 6:30 PM near the park gate.',
    category: 'streetlight',
    priority: 'high',
    wardId: 'ward-02',
    locationLabel: '4th Cross, 100 Feet Road',
    reporterName: 'Priya Menon',
    reporterPhone: '',
    photoKey: 'streetlight',
  });
  assert.deepEqual(errors, {});
});

test('generateTrackingCode avoids collisions', () => {
  const existing = ['GRV-2026-1000'];
  const code = generateTrackingCode(2026, existing, 0);
  assert.match(code, /^GRV-2026-\d{4}$/);
  assert.notEqual(code, 'GRV-2026-1000');
});

test('getSlaStatus identifies overdue open complaints and closed durations', () => {
  const overdue = makeGrievance({
    createdAtIso: '2026-12-22T00:00:00.000Z', // 84h ago vs 48h SLA
    slaHours: 48,
    status: 'in_progress',
  });
  const resOverdue = getSlaStatus(overdue, BASE_NOW);
  assert.equal(resOverdue.isOverdue, true);
  assert.equal(resOverdue.label, '36h overdue');

  const resolved = makeGrievance({
    createdAtIso: '2026-12-24T00:00:00.000Z',
    updatedAtIso: '2026-12-24T18:00:00.000Z',
    status: 'resolved',
  });
  const resResolved = getSlaStatus(resolved, BASE_NOW);
  assert.equal(resResolved.isOverdue, false);
  assert.equal(resResolved.label, 'Closed in 18h');
});

test('filterAndSortGrievances filters by category, query, and sorts by upvotes', () => {
  const items = [
    makeGrievance({ id: 'a', trackingCode: 'GRV-2026-1001', category: 'pothole', upvotesCount: 3 }),
    makeGrievance({
      id: 'b',
      trackingCode: 'GRV-2026-1002',
      category: 'drainage',
      title: 'Clogged storm drain near school',
      upvotesCount: 19,
    }),
    makeGrievance({
      id: 'c',
      trackingCode: 'GRV-2026-1003',
      category: 'drainage',
      title: 'Overflowing culvert',
      upvotesCount: 7,
    }),
  ];

  const result = filterAndSortGrievances(
    items,
    { search: '', category: 'drainage', status: 'all', priority: 'all', wardId: 'all', sortBy: 'upvotes' },
    BASE_NOW,
  );
  assert.equal(result.length, 2);
  assert.equal(result[0].id, 'b');
  assert.equal(result[1].id, 'c');

  const byId = filterAndSortGrievances(
    items,
    { search: '1002', category: 'all', status: 'all', priority: 'all', wardId: 'all', sortBy: 'newest' },
    BASE_NOW,
  );
  assert.equal(byId.length, 1);
  assert.equal(byId[0].id, 'b');
});

test('computeDashboardMetrics aggregates counts, rates, and ward totals accurately', () => {
  const items = [
    makeGrievance({ id: '1', status: 'submitted', wardId: 'ward-01', category: 'pothole' }),
    makeGrievance({
      id: '2',
      status: 'in_progress',
      wardId: 'ward-01',
      category: 'streetlight',
      createdAtIso: '2026-12-20T00:00:00.000Z',
    }),
    makeGrievance({
      id: '3',
      status: 'resolved',
      wardId: 'ward-02',
      category: 'drainage',
      createdAtIso: '2026-12-24T00:00:00.000Z',
      updatedAtIso: '2026-12-24T12:00:00.000Z',
    }),
  ];

  const metrics = computeDashboardMetrics(items, BASE_NOW);
  assert.equal(metrics.total, 3);
  assert.equal(metrics.open, 2);
  assert.equal(metrics.inProgress, 1);
  assert.equal(metrics.resolved, 1);
  assert.equal(metrics.overdue, 1);
  assert.equal(metrics.resolutionRate, 33);
  assert.equal(metrics.avgResolutionHours, 12);
});

test('buildCsvExport escapes quotes and includes headers', () => {
  const csv = buildCsvExport([makeGrievance({ title: 'Pothole near "A" Gate' })]);
  assert.ok(csv.startsWith('"Tracking Code","Title"'));
  assert.ok(csv.includes('"Pothole near ""A"" Gate"'));
});
