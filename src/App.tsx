import { useEffect, useMemo, useRef, useState } from 'react';
import { onAuthStateChanged, signInWithPopup, signOut, type User } from 'firebase/auth';
import { LogOut, User as UserIcon } from 'lucide-react';
import {
  ADMIN_EMAIL,
  CATEGORY_CONFIG,
  WARD_DEFINITIONS,
  type FilterState,
  type Grievance,
  type GrievanceCategory,
  type GrievanceStatus,
  type NewGrievanceInput,
  type ViewRoute,
} from './types/grievance';
import { SEED_GRIEVANCES } from './data/seedGrievances';
import {
  computeDashboardMetrics,
  filterAndSortGrievances,
  generateDocumentId,
  generateTrackingCode,
} from './utils/grievanceLogic';
import { auth, googleProvider, testFirestoreConnection } from './firebase/config';
import {
  createGrievanceInFirestore,
  ensureUserProfile,
  fetchGrievanceHistory,
  fetchPublicGrievances,
  fetchUserUpvotedIds,
  isDatabaseSeeded,
  seedSampleGrievancesOnce,
  toggleUpvoteInFirestore,
  updateGrievanceStatusInFirestore,
} from './firebase/firestoreService';
import { ErrorBoundary } from './components/ErrorBoundary';
import { TopBar } from './components/TopBar';
import { OverviewView } from './components/OverviewView';
import { IssuesView } from './components/IssuesView';
import { WardMapView } from './components/WardMapView';
import { TrackStatusView } from './components/TrackStatusView';
import { OfficerDeskView } from './components/OfficerDeskView';
import { ReportIssueModal } from './components/ReportIssueModal';
import { GrievanceDetailDrawer } from './components/GrievanceDetailDrawer';

const LOCAL_STORAGE_KEY = 'civicdesk_preview_grievances_v3';
const LOCAL_UPVOTES_KEY = 'civicdesk_preview_upvotes_v1';

const DEFAULT_FILTER: FilterState = {
  search: '',
  category: 'all',
  status: 'all',
  priority: 'all',
  wardId: 'all',
  sortBy: 'newest',
};

function loadLocalGrievances(): Grievance[] {
  try {
    const raw = window.localStorage.getItem(LOCAL_STORAGE_KEY);
    if (!raw) return SEED_GRIEVANCES;
    const parsed = JSON.parse(raw);
    if (Array.isArray(parsed) && parsed.length > 0) return parsed;
  } catch {
    // Fallback to seed data
  }
  return SEED_GRIEVANCES;
}

function loadLocalUpvotes(): Set<string> {
  try {
    const raw = window.localStorage.getItem(LOCAL_UPVOTES_KEY);
    if (!raw) return new Set();
    const parsed = JSON.parse(raw);
    if (Array.isArray(parsed)) return new Set(parsed.map(String));
  } catch {
    // Ignore storage parse failure
  }
  return new Set();
}

function CivicDeskApp() {
  const [activeView, setActiveView] = useState<ViewRoute>('overview');
  const [grievances, setGrievances] = useState<Grievance[]>(() => loadLocalGrievances());
  const [upvotedIds, setUpvotedIds] = useState<Set<string>>(() => loadLocalUpvotes());
  const [filter, setFilter] = useState<FilterState>(DEFAULT_FILTER);
  const [selectedGrievanceId, setSelectedGrievanceId] = useState<string | null>(null);
  const [trackCode, setTrackCode] = useState('');
  const [reportOpen, setReportOpen] = useState(false);

  const [user, setUser] = useState<User | null>(null);
  const [authReady, setAuthReady] = useState(false);
  const [usingCloud, setUsingCloud] = useState(false);
  const [cloudSeeded, setCloudSeeded] = useState(false);
  const [toast, setToast] = useState<string | null>(null);
  const fetchedHistoryIdsRef = useRef<Set<string>>(new Set());
  const ensuredUidRef = useRef<string | null>(null);
  const userUid = user?.uid ?? null;

  const isAdmin = Boolean(user && user.emailVerified && user.email === ADMIN_EMAIL);

  const showToast = (msg: string) => {
    setToast(msg);
    window.setTimeout(() => {
      setToast((prev) => (prev === msg ? null : prev));
    }, 3200);
  };

  // Startup connection check & Auth subscription
  useEffect(() => {
    void testFirestoreConnection();
    const unsub = onAuthStateChanged(auth, async (nextUser) => {
      setUser(nextUser);
      setAuthReady(true);
      if (nextUser) {
        if (ensuredUidRef.current === nextUser.uid) return;
        ensuredUidRef.current = nextUser.uid;
        try {
          await ensureUserProfile(nextUser);
          const seeded = await isDatabaseSeeded();
          setCloudSeeded(seeded);
        } catch {
          ensuredUidRef.current = null;
        }
      } else {
        ensuredUidRef.current = null;
        setCloudSeeded(false);
      }
    });
    return unsub;
  }, []);

  // Load public grievances from Firestore once auth is ready or user changes
  useEffect(() => {
    if (!authReady) return;
    let active = true;
    (async () => {
      try {
        const docs = await fetchPublicGrievances();
        if (!active) return;
        if (docs.length > 0) {
          setGrievances(docs);
          setUsingCloud(true);
          if (userUid) {
            const liked = await fetchUserUpvotedIds(
              userUid,
              docs.map((d) => d.id),
            );
            if (active) setUpvotedIds(liked);
          }
        } else {
          setUsingCloud(false);
          setGrievances(loadLocalGrievances());
        }
      } catch {
        if (active) {
          setUsingCloud(false);
          setGrievances(loadLocalGrievances());
        }
      }
    })();
    return () => {
      active = false;
    };
  }, [authReady, userUid]);

  // Persist local preview state when not backed by Firestore docs
  useEffect(() => {
    if (usingCloud) return;
    try {
      window.localStorage.setItem(LOCAL_STORAGE_KEY, JSON.stringify(grievances));
    } catch {
      // Ignore quota errors
    }
  }, [grievances, usingCloud]);

  useEffect(() => {
    if (usingCloud) return;
    try {
      window.localStorage.setItem(LOCAL_UPVOTES_KEY, JSON.stringify(Array.from(upvotedIds)));
    } catch {
      // Ignore quota errors
    }
  }, [upvotedIds, usingCloud]);

  // Load history events when selecting a cloud grievance
  useEffect(() => {
    if (!selectedGrievanceId || !usingCloud) return;
    if (fetchedHistoryIdsRef.current.has(selectedGrievanceId)) return;
    const target = grievances.find((g) => g.id === selectedGrievanceId);
    if (!target || target.history.length > 0) return;

    fetchedHistoryIdsRef.current.add(selectedGrievanceId);
    let active = true;
    (async () => {
      try {
        const events = await fetchGrievanceHistory(selectedGrievanceId);
        if (!active) return;
        setGrievances((prev) =>
          prev.map((g) => (g.id === selectedGrievanceId ? { ...g, history: events } : g)),
        );
      } catch {
        // Keep drawer open with latestRemark fallback
      }
    })();
    return () => {
      active = false;
    };
  }, [selectedGrievanceId, usingCloud]);

  const metrics = useMemo(() => computeDashboardMetrics(grievances), [grievances]);
  const filteredGrievances = useMemo(
    () => filterAndSortGrievances(grievances, filter),
    [grievances, filter],
  );
  const selectedGrievance = useMemo(
    () => grievances.find((g) => g.id === selectedGrievanceId) ?? null,
    [grievances, selectedGrievanceId],
  );

  const handleSignIn = async () => {
    try {
      await signInWithPopup(auth, googleProvider);
      showToast('Signed in with Google.');
    } catch {
      showToast('Sign-in was canceled or blocked by the browser.');
    }
  };

  const handleSignOut = async () => {
    await signOut(auth);
    fetchedHistoryIdsRef.current.clear();
    setUsingCloud(false);
    setUpvotedIds(loadLocalUpvotes());
    setGrievances(loadLocalGrievances());
    showToast('Signed out.');
  };

  const handleCreateGrievance = async (input: NewGrievanceInput): Promise<Grievance> => {
    const existingCodes = grievances.map((g) => g.trackingCode);

    if (user) {
      const created = await createGrievanceInFirestore(input, user, existingCodes);
      setGrievances((prev) => [created, ...prev.filter((item) => item.id !== created.id)]);
      setUsingCloud(true);
      showToast(`Complaint ${created.trackingCode} saved to cloud.`);
      return created;
    }

    const ward = WARD_DEFINITIONS.find((w) => w.id === input.wardId) ?? WARD_DEFINITIONS[0];
    const cat = CATEGORY_CONFIG[input.category];
    const nowIso = new Date().toISOString();
    const id = generateDocumentId('grv');
    const eventId = generateDocumentId('evt');
    const trackingCode = generateTrackingCode(new Date().getFullYear(), existingCodes);
    const jitterX = (Math.random() - 0.5) * 14;
    const jitterY = (Math.random() - 0.5) * 14;
    const initialRemark = 'Complaint submitted by citizen and queued for ward desk review.';

    const created: Grievance = {
      id,
      trackingCode,
      title: input.title.trim(),
      description: input.description.trim(),
      category: input.category,
      priority: input.priority,
      status: 'submitted',
      wardId: ward.id,
      wardName: ward.name,
      locationLabel: input.locationLabel.trim(),
      mapX: Math.max(8, Math.min(92, Math.round((ward.centerX + jitterX) * 10) / 10)),
      mapY: Math.max(10, Math.min(88, Math.round((ward.centerY + jitterY) * 10) / 10)),
      department: cat.department,
      assignedOfficer: cat.defaultOfficer,
      slaHours: cat.defaultSlaHours,
      reporterId: 'local_preview',
      reporterName: input.reporterName.trim(),
      photoKey: input.photoKey,
      upvotesCount: 0,
      latestRemark: initialRemark,
      isPublic: true,
      createdAtIso: nowIso,
      updatedAtIso: nowIso,
      history: [
        {
          id: eventId,
          grievanceId: id,
          status: 'submitted',
          remark: initialRemark,
          actorId: 'local_preview',
          actorName: input.reporterName.trim(),
          actorRole: 'citizen',
          createdAtIso: nowIso,
        },
      ],
    };

    setGrievances((prev) => [created, ...prev]);
    showToast(`Complaint ${created.trackingCode} registered.`);
    return created;
  };

  const handleToggleUpvote = async (issue: Grievance) => {
    const alreadyUpvoted = upvotedIds.has(issue.id);
    const delta = alreadyUpvoted ? -1 : 1;

    setUpvotedIds((prev) => {
      const next = new Set(prev);
      if (alreadyUpvoted) next.delete(issue.id);
      else next.add(issue.id);
      return next;
    });
    setGrievances((prev) =>
      prev.map((g) =>
        g.id === issue.id ? { ...g, upvotesCount: Math.max(0, g.upvotesCount + delta) } : g,
      ),
    );

    if (usingCloud && user) {
      try {
        await toggleUpvoteInFirestore(issue.id, user, alreadyUpvoted);
      } catch {
        // Revert optimistic update on error
        setUpvotedIds((prev) => {
          const next = new Set(prev);
          if (alreadyUpvoted) next.add(issue.id);
          else next.delete(issue.id);
          return next;
        });
        setGrievances((prev) =>
          prev.map((g) =>
            g.id === issue.id ? { ...g, upvotesCount: Math.max(0, g.upvotesCount - delta) } : g,
          ),
        );
        showToast('Could not update vote. Only open cloud issues accept votes.');
      }
    }
  };

  const handleUpdateStatus = async (
    grievanceId: string,
    nextStatus: GrievanceStatus,
    remark: string,
  ) => {
    if (usingCloud && user && isAdmin) {
      const event = await updateGrievanceStatusInFirestore(grievanceId, nextStatus, remark, user);
      setGrievances((prev) =>
        prev.map((g) =>
          g.id === grievanceId
            ? {
                ...g,
                status: nextStatus,
                latestRemark: event.remark,
                updatedAtIso: event.createdAtIso,
                history: [...g.history, event],
              }
            : g,
        ),
      );
      showToast('Status updated in cloud database.');
      return;
    }

    const nowIso = new Date().toISOString();
    const actorName = user?.displayName || 'Ward Officer (Preview)';
    setGrievances((prev) =>
      prev.map((g) =>
        g.id === grievanceId
          ? {
              ...g,
              status: nextStatus,
              latestRemark: remark,
              updatedAtIso: nowIso,
              history: [
                ...g.history,
                {
                  id: generateDocumentId('evt'),
                  grievanceId,
                  status: nextStatus,
                  remark,
                  actorId: user?.uid || 'local_officer',
                  actorName,
                  actorRole: 'officer',
                  createdAtIso: nowIso,
                },
              ],
            }
          : g,
      ),
    );
    showToast('Status updated.');
  };

  const handleSeedCloud = async () => {
    if (!user || !isAdmin) return;
    try {
      const count = await seedSampleGrievancesOnce(user);
      setCloudSeeded(true);
      if (count > 0) {
        const docs = await fetchPublicGrievances();
        setGrievances(docs);
        setUsingCloud(true);
        showToast(`Seeded ${count} sample civic complaints to Firestore.`);
      } else {
        showToast('Sample data was already seeded.');
      }
    } catch {
      showToast('Could not seed sample complaints.');
    }
  };

  const handleSelectCategory = (category: GrievanceCategory) => {
    setFilter((prev) => ({ ...prev, category }));
    setActiveView('issues');
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleOpenTracker = (code: string) => {
    setTrackCode(code);
    setActiveView('track');
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleNavigate = (view: ViewRoute) => {
    setActiveView(view);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  return (
    <div className="min-h-screen flex flex-col bg-[#F8FAFC] text-[#0F172A]">
      <TopBar
        activeView={activeView}
        onNavigate={handleNavigate}
        onOpenReport={() => setReportOpen(true)}
      />

      <main className="flex-1 w-full max-w-[1280px] mx-auto px-4 sm:px-6 lg:px-8 py-8 sm:py-10">
        {activeView === 'overview' && (
          <OverviewView
            metrics={metrics}
            grievances={grievances}
            upvotedIds={upvotedIds}
            onOpenReport={() => setReportOpen(true)}
            onNavigate={handleNavigate}
            onSelectCategory={handleSelectCategory}
            onSelectGrievance={(g) => setSelectedGrievanceId(g.id)}
            onToggleUpvote={handleToggleUpvote}
          />
        )}

        {activeView === 'issues' && (
          <IssuesView
            items={filteredGrievances}
            totalCount={grievances.length}
            filter={filter}
            upvotedIds={upvotedIds}
            onFilterChange={(next) => setFilter((prev) => ({ ...prev, ...next }))}
            onResetFilters={() => setFilter(DEFAULT_FILTER)}
            onSelectGrievance={(g) => setSelectedGrievanceId(g.id)}
            onToggleUpvote={handleToggleUpvote}
            onOpenReport={() => setReportOpen(true)}
          />
        )}

        {activeView === 'map' && (
          <WardMapView
            grievances={grievances}
            onSelectGrievance={(g) => setSelectedGrievanceId(g.id)}
            onTrackGrievance={handleOpenTracker}
          />
        )}

        {activeView === 'track' && (
          <TrackStatusView
            grievances={grievances}
            initialCode={trackCode}
            onSelectGrievance={(g) => setSelectedGrievanceId(g.id)}
          />
        )}

        {activeView === 'officer' && (
          <OfficerDeskView
            grievances={grievances}
            isSignedIn={Boolean(user)}
            isAdmin={isAdmin}
            cloudSeeded={cloudSeeded}
            onUpdateStatus={handleUpdateStatus}
            onSelectGrievance={(g) => setSelectedGrievanceId(g.id)}
            onSeedCloud={handleSeedCloud}
            onSignIn={handleSignIn}
          />
        )}
      </main>

      <footer className="border-t border-slate-200 bg-white mt-12">
        <div className="max-w-[1280px] mx-auto px-4 sm:px-6 lg:px-8 py-6 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 text-xs text-slate-500">
          <div className="space-y-1">
            <p className="font-display font-semibold text-slate-900 text-sm">CivicDesk</p>
            <p>Public Grievance and Civic Issue Reporting System</p>
          </div>

          <div className="flex flex-wrap items-center gap-4">
            {user ? (
              <>
                <span className="inline-flex items-center gap-1.5 text-slate-700">
                  <UserIcon className="w-3.5 h-3.5" aria-hidden="true" />
                  {user.displayName || user.email}
                </span>
                <button
                  type="button"
                  onClick={handleSignOut}
                  className="inline-flex items-center gap-1 font-medium text-slate-700 hover:text-[#1D4ED8] cursor-pointer"
                >
                  <LogOut className="w-3.5 h-3.5" aria-hidden="true" />
                  Sign out
                </button>
              </>
            ) : (
              <button
                type="button"
                onClick={handleSignIn}
                className="font-medium text-[#1D4ED8] hover:text-[#1E40AF] cursor-pointer"
              >
                Sign in with Google
              </button>
            )}
            <span aria-hidden="true">·</span>
            <button
              type="button"
              onClick={() => handleNavigate('officer')}
              className="hover:text-slate-900 cursor-pointer"
            >
              Officer Desk
            </button>
          </div>
        </div>
      </footer>

      <ReportIssueModal
        open={reportOpen}
        isSignedIn={Boolean(user)}
        defaultReporterName={user?.displayName || ''}
        onClose={() => setReportOpen(false)}
        onSubmit={handleCreateGrievance}
        onSignIn={handleSignIn}
        onTrackCreated={handleOpenTracker}
      />

      <GrievanceDetailDrawer
        grievance={selectedGrievance}
        upvoted={selectedGrievance ? upvotedIds.has(selectedGrievance.id) : false}
        onClose={() => setSelectedGrievanceId(null)}
        onToggleUpvote={handleToggleUpvote}
        onOpenTracker={handleOpenTracker}
      />

      {toast && (
        <div
          role="status"
          aria-live="polite"
          className="fixed bottom-6 left-1/2 -translate-x-1/2 z-50 bg-slate-900 text-white text-sm px-4 py-2.5 rounded-lg shadow-lg whitespace-nowrap"
        >
          {toast}
        </div>
      )}
    </div>
  );
}

export default function App() {
  return (
    <ErrorBoundary>
      <CivicDeskApp />
    </ErrorBoundary>
  );
}
