export type GrievanceCategory =
  | 'pothole'
  | 'streetlight'
  | 'drainage'
  | 'waste'
  | 'water'
  | 'footpath';

export type GrievancePriority = 'low' | 'medium' | 'high' | 'critical';

export type GrievanceStatus =
  | 'submitted'
  | 'under_review'
  | 'in_progress'
  | 'resolved'
  | 'rejected';

export type PhotoKey = 'none' | 'pothole' | 'streetlight' | 'drainage' | 'waste';

export type ViewRoute = 'overview' | 'issues' | 'map' | 'track' | 'officer';

export interface HistoryEvent {
  id: string;
  grievanceId: string;
  status: GrievanceStatus;
  remark: string;
  actorId: string;
  actorName: string;
  actorRole: 'citizen' | 'officer';
  createdAtIso: string;
}

export interface Grievance {
  id: string;
  trackingCode: string;
  title: string;
  description: string;
  category: GrievanceCategory;
  priority: GrievancePriority;
  status: GrievanceStatus;
  wardId: string;
  wardName: string;
  locationLabel: string;
  mapX: number;
  mapY: number;
  department: string;
  assignedOfficer: string;
  slaHours: number;
  reporterId: string;
  reporterName: string;
  photoKey: PhotoKey;
  upvotesCount: number;
  latestRemark: string;
  isPublic: boolean;
  createdAtIso: string;
  updatedAtIso: string;
  history: HistoryEvent[];
}

export interface NewGrievanceInput {
  title: string;
  description: string;
  category: GrievanceCategory;
  priority: GrievancePriority;
  wardId: string;
  locationLabel: string;
  reporterName: string;
  reporterPhone: string;
  photoKey: PhotoKey;
  mapX?: number;
  mapY?: number;
}

export interface ValidationErrors {
  title?: string;
  description?: string;
  locationLabel?: string;
  wardId?: string;
  reporterName?: string;
  reporterPhone?: string;
}

export interface FilterState {
  search: string;
  category: GrievanceCategory | 'all';
  status: GrievanceStatus | 'all';
  priority: GrievancePriority | 'all';
  wardId: string | 'all';
  sortBy: 'newest' | 'upvotes' | 'priority' | 'sla';
}

export interface WardDefinition {
  id: string;
  name: string;
  zone: string;
  centerX: number;
  centerY: number;
  labelX: number;
  labelY: number;
  path: string;
}

export interface CategoryMeta {
  value: GrievanceCategory;
  label: string;
  shortLabel: string;
  department: string;
  defaultOfficer: string;
  defaultSlaHours: number;
  photoUrl: string | null;
  color: string;
}

export const CATEGORY_CONFIG: Record<GrievanceCategory, CategoryMeta> = {
  pothole: {
    value: 'pothole',
    label: 'Potholes & Roads',
    shortLabel: 'Pothole',
    department: 'Roads & Infrastructure',
    defaultOfficer: 'R. Kulkarni (JE)',
    defaultSlaHours: 48,
    photoUrl: '/assets/aistudio/IMG_20261230_132758_7c2cb205.jpg',
    color: '#1D4ED8',
  },
  streetlight: {
    value: 'streetlight',
    label: 'Streetlight Failure',
    shortLabel: 'Streetlight',
    department: 'Electrical Maintenance',
    defaultOfficer: 'S. Deshmukh (AE)',
    defaultSlaHours: 24,
    photoUrl: '/src/assets/images/issue_streetlight_night_1798189438960.jpg',
    color: '#B45309',
  },
  drainage: {
    value: 'drainage',
    label: 'Drainage & Flooding',
    shortLabel: 'Drainage',
    department: 'Stormwater & Sanitation',
    defaultOfficer: 'M. Nair (JE)',
    defaultSlaHours: 36,
    photoUrl: '/assets/aistudio/IMG-20261230-WA0008_9b966f56.jpg',
    color: '#0369A1',
  },
  waste: {
    value: 'waste',
    label: 'Waste Collection',
    shortLabel: 'Waste',
    department: 'Solid Waste Management',
    defaultOfficer: 'A. Verma (Supervisor)',
    defaultSlaHours: 24,
    photoUrl: '/assets/aistudio/IMG-20261230-WA0010_336f3504.jpg',
    color: '#15803D',
  },
  water: {
    value: 'water',
    label: 'Water Supply & Leaks',
    shortLabel: 'Water',
    department: 'Water Works Board',
    defaultOfficer: 'P. Iyer (AE)',
    defaultSlaHours: 36,
    photoUrl: null,
    color: '#0F766E',
  },
  footpath: {
    value: 'footpath',
    label: 'Footpath & Signage',
    shortLabel: 'Footpath',
    department: 'Urban Mobility Cell',
    defaultOfficer: 'K. Rao (JE)',
    defaultSlaHours: 72,
    photoUrl: null,
    color: '#475569',
  },
};

export const STATUS_CONFIG: Record<
  GrievanceStatus,
  { value: GrievanceStatus; label: string; textClass: string; surfaceClass: string; stepIndex: number }
> = {
  submitted: {
    value: 'submitted',
    label: 'Submitted',
    textClass: 'text-slate-700',
    surfaceClass: 'bg-slate-100',
    stepIndex: 0,
  },
  under_review: {
    value: 'under_review',
    label: 'Under Review',
    textClass: 'text-amber-800',
    surfaceClass: 'bg-amber-50',
    stepIndex: 1,
  },
  in_progress: {
    value: 'in_progress',
    label: 'In Progress',
    textClass: 'text-blue-700',
    surfaceClass: 'bg-blue-50',
    stepIndex: 2,
  },
  resolved: {
    value: 'resolved',
    label: 'Resolved',
    textClass: 'text-emerald-700',
    surfaceClass: 'bg-emerald-50',
    stepIndex: 3,
  },
  rejected: {
    value: 'rejected',
    label: 'Rejected',
    textClass: 'text-red-700',
    surfaceClass: 'bg-red-50',
    stepIndex: -1,
  },
};

export const PRIORITY_CONFIG: Record<
  GrievancePriority,
  { value: GrievancePriority; label: string; weight: number; textClass: string }
> = {
  low: { value: 'low', label: 'Low', weight: 1, textClass: 'text-slate-600' },
  medium: { value: 'medium', label: 'Medium', weight: 2, textClass: 'text-amber-700' },
  high: { value: 'high', label: 'High', weight: 3, textClass: 'text-orange-700' },
  critical: { value: 'critical', label: 'Critical', weight: 4, textClass: 'text-red-700' },
};

export const WARD_DEFINITIONS: WardDefinition[] = [
  {
    id: 'ward-01',
    name: 'Bidadi Ward 1',
    zone: 'Bidadi Central',
    centerX: 27,
    centerY: 29,
    labelX: 26,
    labelY: 16,
    path: 'M 7 10 L 43 8 L 45 43 L 9 44 Z',
  },
  {
    id: 'ward-02',
    name: 'Bidadi Ward 2',
    zone: 'Bidadi East',
    centerX: 70,
    centerY: 28,
    labelX: 70,
    labelY: 16,
    path: 'M 48 8 L 93 11 L 94 43 L 49 42 Z',
  },
  {
    id: 'ward-03',
    name: 'Bidadi Ward 3',
    zone: 'Bidadi North-West',
    centerX: 26,
    centerY: 69,
    labelX: 26,
    labelY: 82,
    path: 'M 8 49 L 44 48 L 42 89 L 10 88 Z',
  },
  {
    id: 'ward-04',
    name: 'Bidadi Ward 4',
    zone: 'Bidadi South',
    centerX: 59,
    centerY: 68,
    labelX: 59,
    labelY: 82,
    path: 'M 47 48 L 71 47 L 72 89 L 46 90 Z',
  },
  {
    id: 'ward-05',
    name: 'Bidadi Ward 5',
    zone: 'Bidadi Industrial',
    centerX: 85,
    centerY: 68,
    labelX: 85.5,
    labelY: 82,
    path: 'M 75 48 L 96 49 L 95 89 L 76 89 Z',
  },
];

export const HERO_IMAGE_URL = '/assets/aistudio/IMG-20261230-WA0014_b2c07cf7.jpg';
export const ADMIN_EMAIL = 'deepikagowdab@gmail.com';
