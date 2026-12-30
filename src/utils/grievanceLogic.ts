import {
  CATEGORY_CONFIG,
  PRIORITY_CONFIG,
  WARD_DEFINITIONS,
  type FilterState,
  type Grievance,
  type GrievanceCategory,
  type GrievanceStatus,
  type NewGrievanceInput,
  type ValidationErrors,
} from '../types/grievance';

export const ALLOWED_NEXT_STATUSES: Record<GrievanceStatus, GrievanceStatus[]> = {
  submitted: ['under_review', 'in_progress', 'rejected'],
  under_review: ['in_progress', 'resolved', 'rejected'],
  in_progress: ['resolved', 'under_review', 'rejected'],
  resolved: ['under_review'],
  rejected: ['under_review'],
};

export function generateTrackingCode(year: number, existingCodes: string[], randomSeed?: number): string {
  const used = new Set(existingCodes);
  let attempt = 0;
  while (attempt < 50) {
    const base =
      randomSeed !== undefined
        ? Math.floor(((randomSeed + attempt * 37) % 8999) + 1000)
        : Math.floor(Math.random() * 8999) + 1000;
    const code = `GRV-${year}-${String(base).padStart(4, '0')}`;
    if (!used.has(code)) {
      return code;
    }
    attempt += 1;
  }
  return `GRV-${year}-${String(Date.now()).slice(-4)}`;
}

export function generateDocumentId(prefix = 'grv'): string {
  const ts = Date.now().toString(36);
  const rand = Math.random().toString(36).slice(2, 8);
  return `${prefix}_${ts}_${rand}`.replace(/[^a-zA-Z0-9_-]/g, '');
}

export function validateNewGrievance(input: NewGrievanceInput): ValidationErrors {
  const errors: ValidationErrors = {};

  const title = input.title.trim();
  if (title.length < 5) {
    errors.title = 'Enter a short title (at least 5 characters).';
  } else if (title.length > 120) {
    errors.title = 'Title must be 120 characters or fewer.';
  }

  const description = input.description.trim();
  if (description.length < 10) {
    errors.description = 'Describe the civic issue in at least 10 characters.';
  } else if (description.length > 1000) {
    errors.description = 'Description must be 1000 characters or fewer.';
  }

  const location = input.locationLabel.trim();
  if (location.length < 3) {
    errors.locationLabel = 'Enter a street, crossroad, or nearby landmark.';
  } else if (location.length > 140) {
    errors.locationLabel = 'Location must be 140 characters or fewer.';
  }

  if (!WARD_DEFINITIONS.some((w) => w.id === input.wardId)) {
    errors.wardId = 'Select a valid municipal ward.';
  }

  const reporterName = input.reporterName.trim();
  if (reporterName.length < 2) {
    errors.reporterName = 'Enter your name (at least 2 characters).';
  } else if (reporterName.length > 80) {
    errors.reporterName = 'Name must be 80 characters or fewer.';
  }

  const phone = input.reporterPhone.trim();
  if (phone.length > 0) {
    if (phone.length > 24 || !/^[0-9+\-\s()]+$/.test(phone)) {
      errors.reporterPhone = 'Enter a valid phone number (digits, +, -, spaces only).';
    }
  }

  return errors;
}

export function isTerminalStatus(status: GrievanceStatus): boolean {
  return status === 'resolved' || status === 'rejected';
}

export function getSlaStatus(grievance: Grievance, nowMs: number = Date.now()): {
  hoursElapsed: number;
  hoursRemaining: number;
  isOverdue: boolean;
  label: string;
} {
  const createdMs = Date.parse(grievance.createdAtIso);
  const safeCreated = Number.isFinite(createdMs) ? createdMs : nowMs;
  const hoursElapsed = Math.max(0, Math.round((nowMs - safeCreated) / (1000 * 60 * 60)));
  const hoursRemaining = grievance.slaHours - hoursElapsed;

  if (grievance.status === 'resolved') {
    const resolvedMs = Date.parse(grievance.updatedAtIso);
    const totalHours = Number.isFinite(resolvedMs)
      ? Math.max(1, Math.round((resolvedMs - safeCreated) / (1000 * 60 * 60)))
      : hoursElapsed;
    return {
      hoursElapsed: totalHours,
      hoursRemaining: 0,
      isOverdue: false,
      label: `Closed in ${totalHours}h`,
    };
  }

  if (grievance.status === 'rejected') {
    return {
      hoursElapsed,
      hoursRemaining: 0,
      isOverdue: false,
      label: 'Closed',
    };
  }

  if (hoursRemaining < 0) {
    return {
      hoursElapsed,
      hoursRemaining,
      isOverdue: true,
      label: `${Math.abs(hoursRemaining)}h overdue`,
    };
  }

  return {
    hoursElapsed,
    hoursRemaining,
    isOverdue: false,
    label: `${hoursRemaining}h left`,
  };
}

export function filterAndSortGrievances(
  items: Grievance[],
  filter: FilterState,
  nowMs: number = Date.now(),
): Grievance[] {
  const q = filter.search.trim().toLowerCase();

  const filtered = items.filter((item) => {
    if (filter.category !== 'all' && item.category !== filter.category) return false;
    if (filter.status !== 'all' && item.status !== filter.status) return false;
    if (filter.priority !== 'all' && item.priority !== filter.priority) return false;
    if (filter.wardId !== 'all' && item.wardId !== filter.wardId) return false;

    if (q.length > 0) {
      const haystack = [
        item.trackingCode,
        item.title,
        item.description,
        item.locationLabel,
        item.wardName,
        item.department,
        CATEGORY_CONFIG[item.category].label,
      ]
        .join(' ')
        .toLowerCase();
      if (!haystack.includes(q)) return false;
    }

    return true;
  });

  const sorted = [...filtered];
  sorted.sort((a, b) => {
    switch (filter.sortBy) {
      case 'upvotes':
        return b.upvotesCount - a.upvotesCount || Date.parse(b.createdAtIso) - Date.parse(a.createdAtIso);
      case 'priority':
        return (
          PRIORITY_CONFIG[b.priority].weight - PRIORITY_CONFIG[a.priority].weight ||
          Date.parse(b.createdAtIso) - Date.parse(a.createdAtIso)
        );
      case 'sla': {
        const slaA = getSlaStatus(a, nowMs);
        const slaB = getSlaStatus(b, nowMs);
        return slaA.hoursRemaining - slaB.hoursRemaining;
      }
      case 'newest':
      default:
        return Date.parse(b.createdAtIso) - Date.parse(a.createdAtIso);
    }
  });

  return sorted;
}

export interface DashboardMetrics {
  total: number;
  open: number;
  inProgress: number;
  resolved: number;
  overdue: number;
  resolutionRate: number;
  avgResolutionHours: number;
  byCategory: Array<{ category: GrievanceCategory; label: string; count: number; resolved: number; color: string }>;
  byWard: Array<{ wardId: string; wardName: string; open: number; total: number }>;
}

export function computeDashboardMetrics(items: Grievance[], nowMs: number = Date.now()): DashboardMetrics {
  const total = items.length;
  let open = 0;
  let inProgress = 0;
  let resolved = 0;
  let overdue = 0;
  let resolvedDurationSum = 0;

  const catCounts = new Map<GrievanceCategory, { count: number; resolved: number }>();
  for (const key of Object.keys(CATEGORY_CONFIG) as GrievanceCategory[]) {
    catCounts.set(key, { count: 0, resolved: 0 });
  }

  const wardCounts = new Map<string, { open: number; total: number }>();
  for (const ward of WARD_DEFINITIONS) {
    wardCounts.set(ward.id, { open: 0, total: 0 });
  }

  for (const item of items) {
    const sla = getSlaStatus(item, nowMs);
    if (item.status === 'resolved') {
      resolved += 1;
      resolvedDurationSum += sla.hoursElapsed;
    } else if (item.status !== 'rejected') {
      open += 1;
      if (item.status === 'in_progress') {
        inProgress += 1;
      }
      if (sla.isOverdue) {
        overdue += 1;
      }
    }

    const cat = catCounts.get(item.category);
    if (cat) {
      cat.count += 1;
      if (item.status === 'resolved') cat.resolved += 1;
    }

    const ward = wardCounts.get(item.wardId);
    if (ward) {
      ward.total += 1;
      if (!isTerminalStatus(item.status)) ward.open += 1;
    }
  }

  const resolutionRate = total > 0 ? Math.round((resolved / total) * 100) : 0;
  const avgResolutionHours = resolved > 0 ? Math.round(resolvedDurationSum / resolved) : 0;

  const byCategory = (Object.keys(CATEGORY_CONFIG) as GrievanceCategory[]).map((key) => {
    const c = catCounts.get(key) ?? { count: 0, resolved: 0 };
    return {
      category: key,
      label: CATEGORY_CONFIG[key].shortLabel,
      count: c.count,
      resolved: c.resolved,
      color: CATEGORY_CONFIG[key].color,
    };
  });

  const byWard = WARD_DEFINITIONS.map((w) => {
    const counts = wardCounts.get(w.id) ?? { open: 0, total: 0 };
    return {
      wardId: w.id,
      wardName: w.name,
      open: counts.open,
      total: counts.total,
    };
  });

  return {
    total,
    open,
    inProgress,
    resolved,
    overdue,
    resolutionRate,
    avgResolutionHours,
    byCategory,
    byWard,
  };
}

export function buildCsvExport(items: Grievance[]): string {
  const headers = [
    'Tracking Code',
    'Title',
    'Category',
    'Priority',
    'Status',
    'Ward',
    'Location',
    'Department',
    'Assigned Officer',
    'Upvotes',
    'SLA Hours',
    'Created At',
    'Updated At',
    'Latest Remark',
  ];

  const escape = (val: string | number) => {
    const str = String(val).replace(/"/g, '""');
    return `"${str}"`;
  };

  const rows = items.map((g) =>
    [
      g.trackingCode,
      g.title,
      CATEGORY_CONFIG[g.category].label,
      g.priority,
      g.status,
      g.wardName,
      g.locationLabel,
      g.department,
      g.assignedOfficer,
      g.upvotesCount,
      g.slaHours,
      g.createdAtIso,
      g.updatedAtIso,
      g.latestRemark,
    ]
      .map(escape)
      .join(','),
  );

  return [headers.map(escape).join(','), ...rows].join('\n');
}

export function formatRelativeDate(iso: string, nowMs: number = Date.now()): string {
  const ms = Date.parse(iso);
  if (!Number.isFinite(ms)) return 'Recently';
  const diffMin = Math.floor((nowMs - ms) / (1000 * 60));
  if (diffMin < 1) return 'Just now';
  if (diffMin < 60) return `${diffMin}m ago`;
  const diffHr = Math.floor(diffMin / 60);
  if (diffHr < 24) return `${diffHr}h ago`;
  const diffDay = Math.floor(diffHr / 24);
  if (diffDay < 7) return `${diffDay}d ago`;
  return new Date(ms).toLocaleDateString('en-IN', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
  });
}

export function formatTimestamp(iso: string): string {
  const ms = Date.parse(iso);
  if (!Number.isFinite(ms)) return 'Pending';
  return new Date(ms).toLocaleString('en-IN', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });
}
