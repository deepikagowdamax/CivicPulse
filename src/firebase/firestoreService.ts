import {
  collection,
  doc,
  getDoc,
  getDocs,
  increment,
  limit,
  orderBy,
  query,
  serverTimestamp,
  setDoc,
  Timestamp,
  where,
  writeBatch,
  type DocumentData,
} from 'firebase/firestore';
import type { User } from 'firebase/auth';
import { db, handleFirestoreError, OperationType } from './config';
import {
  CATEGORY_CONFIG,
  WARD_DEFINITIONS,
  type Grievance,
  type GrievanceStatus,
  type HistoryEvent,
  type NewGrievanceInput,
} from '../types/grievance';
import { SEED_GRIEVANCES } from '../data/seedGrievances';
import { generateDocumentId, generateTrackingCode } from '../utils/grievanceLogic';

function toIso(value: unknown, fallbackIso?: string): string {
  if (value instanceof Timestamp) return value.toDate().toISOString();
  if (typeof value === 'string' && value.length > 0) return value;
  return fallbackIso ?? new Date().toISOString();
}

function mapDocToGrievance(data: DocumentData): Grievance {
  return {
    id: String(data.id ?? ''),
    trackingCode: String(data.trackingCode ?? ''),
    title: String(data.title ?? ''),
    description: String(data.description ?? ''),
    category: data.category,
    priority: data.priority,
    status: data.status,
    wardId: String(data.wardId ?? 'ward-01'),
    wardName: String(data.wardName ?? 'Bidadi Ward 1'),
    locationLabel: String(data.locationLabel ?? ''),
    mapX: typeof data.mapX === 'number' ? data.mapX : 50,
    mapY: typeof data.mapY === 'number' ? data.mapY : 50,
    department: String(data.department ?? ''),
    assignedOfficer: String(data.assignedOfficer ?? ''),
    slaHours: typeof data.slaHours === 'number' ? data.slaHours : 48,
    reporterId: String(data.reporterId ?? ''),
    reporterName: String(data.reporterName ?? 'Citizen'),
    photoKey: data.photoKey ?? 'none',
    upvotesCount: typeof data.upvotesCount === 'number' ? data.upvotesCount : 0,
    latestRemark: String(data.latestRemark ?? ''),
    isPublic: Boolean(data.isPublic),
    createdAtIso: toIso(data.createdAt),
    updatedAtIso: toIso(data.updatedAt),
    history: [],
  };
}

export async function ensureUserProfile(user: User): Promise<void> {
  const profileRef = doc(db, 'users', user.uid);
  const privateRef = doc(db, 'users', user.uid, 'private', 'info');
  const displayName = (user.displayName || user.email?.split('@')[0] || 'Citizen').slice(0, 80);

  try {
    const snap = await getDoc(profileRef);
    if (!snap.exists()) {
      await setDoc(profileRef, {
        uid: user.uid,
        displayName,
        role: 'citizen',
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    }
    const privSnap = await getDoc(privateRef);
    if (!privSnap.exists() && user.email) {
      await setDoc(privateRef, {
        uid: user.uid,
        email: user.email.slice(0, 160),
        phone: '',
        defaultWardId: 'ward-01',
        updatedAt: serverTimestamp(),
      });
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, `users/${user.uid}`);
  }
}

export async function fetchPublicGrievances(): Promise<Grievance[]> {
  const path = 'grievances';
  try {
    const q = query(
      collection(db, path),
      where('isPublic', '==', true),
      orderBy('createdAt', 'desc'),
      limit(50),
    );
    const snap = await getDocs(q);
    return snap.docs.map((d) => mapDocToGrievance(d.data()));
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export async function fetchGrievanceHistory(grievanceId: string): Promise<HistoryEvent[]> {
  const path = `grievances/${grievanceId}/history`;
  try {
    const q = query(collection(db, path), orderBy('createdAt', 'asc'), limit(30));
    const snap = await getDocs(q);
    return snap.docs.map((d) => {
      const data = d.data();
      return {
        id: String(data.id ?? d.id),
        grievanceId: String(data.grievanceId ?? grievanceId),
        status: data.status as GrievanceStatus,
        remark: String(data.remark ?? ''),
        actorId: String(data.actorId ?? ''),
        actorName: String(data.actorName ?? 'Officer'),
        actorRole: data.actorRole === 'officer' ? 'officer' : 'citizen',
        createdAtIso: toIso(data.createdAt),
      };
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export async function fetchUserUpvotedIds(userId: string, grievanceIds: string[]): Promise<Set<string>> {
  const upvoted = new Set<string>();
  if (grievanceIds.length === 0) return upvoted;
  const sample = grievanceIds.slice(0, 12);
  await Promise.all(
    sample.map(async (gid) => {
      try {
        const snap = await getDoc(doc(db, 'grievances', gid, 'upvotes', userId));
        if (snap.exists()) upvoted.add(gid);
      } catch {
        // Ignore individual lookup errors for non-existent upvote docs
      }
    }),
  );
  return upvoted;
}

export async function createGrievanceInFirestore(
  input: NewGrievanceInput,
  user: User,
  existingCodes: string[],
): Promise<Grievance> {
  const grievanceId = generateDocumentId('grv');
  const eventId = generateDocumentId('evt');
  const trackingCode = generateTrackingCode(new Date().getFullYear(), existingCodes);
  const ward = WARD_DEFINITIONS.find((w) => w.id === input.wardId) ?? WARD_DEFINITIONS[0];
  const cat = CATEGORY_CONFIG[input.category];

  const jitterX = (Math.random() - 0.5) * 14;
  const jitterY = (Math.random() - 0.5) * 14;
  const mapX = Math.max(8, Math.min(92, Math.round((input.mapX ?? ward.centerX + jitterX) * 10) / 10));
  const mapY = Math.max(10, Math.min(88, Math.round((input.mapY ?? ward.centerY + jitterY) * 10) / 10));
  const reporterName = input.reporterName.trim().slice(0, 80);
  const initialRemark = 'Complaint submitted by citizen and assigned to ward desk.';

  const batch = writeBatch(db);
  const grievanceRef = doc(db, 'grievances', grievanceId);
  const historyRef = doc(db, 'grievances', grievanceId, 'history', eventId);

  batch.set(grievanceRef, {
    id: grievanceId,
    trackingCode,
    title: input.title.trim().slice(0, 120),
    description: input.description.trim().slice(0, 1000),
    category: input.category,
    priority: input.priority,
    status: 'submitted',
    wardId: ward.id,
    wardName: ward.name,
    locationLabel: input.locationLabel.trim().slice(0, 140),
    mapX,
    mapY,
    department: cat.department,
    assignedOfficer: cat.defaultOfficer,
    slaHours: cat.defaultSlaHours,
    reporterId: user.uid,
    reporterName,
    photoKey: input.photoKey,
    upvotesCount: 0,
    latestRemark: initialRemark,
    isPublic: true,
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  });

  batch.set(historyRef, {
    id: eventId,
    grievanceId,
    status: 'submitted',
    remark: initialRemark,
    actorId: user.uid,
    actorName: reporterName,
    actorRole: 'citizen',
    createdAt: serverTimestamp(),
  });

  if (user.email) {
    const contactRef = doc(db, 'grievanceContacts', grievanceId);
    batch.set(contactRef, {
      grievanceId,
      reporterId: user.uid,
      reporterEmail: user.email.slice(0, 160),
      reporterPhone: input.reporterPhone.trim().slice(0, 24),
      createdAt: serverTimestamp(),
    });
  }

  try {
    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, `grievances/${grievanceId}`);
  }

  const nowIso = new Date().toISOString();
  return {
    id: grievanceId,
    trackingCode,
    title: input.title.trim().slice(0, 120),
    description: input.description.trim().slice(0, 1000),
    category: input.category,
    priority: input.priority,
    status: 'submitted',
    wardId: ward.id,
    wardName: ward.name,
    locationLabel: input.locationLabel.trim().slice(0, 140),
    mapX,
    mapY,
    department: cat.department,
    assignedOfficer: cat.defaultOfficer,
    slaHours: cat.defaultSlaHours,
    reporterId: user.uid,
    reporterName,
    photoKey: input.photoKey,
    upvotesCount: 0,
    latestRemark: initialRemark,
    isPublic: true,
    createdAtIso: nowIso,
    updatedAtIso: nowIso,
    history: [
      {
        id: eventId,
        grievanceId,
        status: 'submitted',
        remark: initialRemark,
        actorId: user.uid,
        actorName: reporterName,
        actorRole: 'citizen',
        createdAtIso: nowIso,
      },
    ],
  };
}

export async function toggleUpvoteInFirestore(
  grievanceId: string,
  user: User,
  currentlyUpvoted: boolean,
): Promise<void> {
  const batch = writeBatch(db);
  const grievanceRef = doc(db, 'grievances', grievanceId);
  const upvoteRef = doc(db, 'grievances', grievanceId, 'upvotes', user.uid);

  if (currentlyUpvoted) {
    batch.delete(upvoteRef);
    batch.update(grievanceRef, {
      upvotesCount: increment(-1),
      updatedAt: serverTimestamp(),
    });
  } else {
    batch.set(upvoteRef, {
      userId: user.uid,
      grievanceId,
      createdAt: serverTimestamp(),
    });
    batch.update(grievanceRef, {
      upvotesCount: increment(1),
      updatedAt: serverTimestamp(),
    });
  }

  try {
    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `grievances/${grievanceId}/upvotes/${user.uid}`);
  }
}

export async function updateGrievanceStatusInFirestore(
  grievanceId: string,
  nextStatus: GrievanceStatus,
  remark: string,
  user: User,
): Promise<HistoryEvent> {
  const eventId = generateDocumentId('evt');
  const cleanRemark = remark.trim().slice(0, 300);
  const actorName = (user.displayName || 'Municipal Officer').slice(0, 80);

  const batch = writeBatch(db);
  const grievanceRef = doc(db, 'grievances', grievanceId);
  const historyRef = doc(db, 'grievances', grievanceId, 'history', eventId);

  batch.update(grievanceRef, {
    status: nextStatus,
    latestRemark: cleanRemark,
    updatedAt: serverTimestamp(),
  });

  batch.set(historyRef, {
    id: eventId,
    grievanceId,
    status: nextStatus,
    remark: cleanRemark,
    actorId: user.uid,
    actorName,
    actorRole: 'officer',
    createdAt: serverTimestamp(),
  });

  try {
    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `grievances/${grievanceId}`);
  }

  return {
    id: eventId,
    grievanceId,
    status: nextStatus,
    remark: cleanRemark,
    actorId: user.uid,
    actorName,
    actorRole: 'officer',
    createdAtIso: new Date().toISOString(),
  };
}

export async function isDatabaseSeeded(): Promise<boolean> {
  try {
    const snap = await getDoc(doc(db, 'meta', 'seed'));
    return snap.exists() && Boolean(snap.data()?.seeded);
  } catch {
    return false;
  }
}

export async function seedSampleGrievancesOnce(user: User): Promise<number> {
  const alreadySeeded = await isDatabaseSeeded();
  if (alreadySeeded) return 0;

  const batch = writeBatch(db);
  for (const item of SEED_GRIEVANCES.slice(0, 8)) {
    const grievanceRef = doc(db, 'grievances', item.id);
    batch.set(grievanceRef, {
      id: item.id,
      trackingCode: item.trackingCode,
      title: item.title,
      description: item.description,
      category: item.category,
      priority: item.priority,
      status: item.status,
      wardId: item.wardId,
      wardName: item.wardName,
      locationLabel: item.locationLabel,
      mapX: item.mapX,
      mapY: item.mapY,
      department: item.department,
      assignedOfficer: item.assignedOfficer,
      slaHours: item.slaHours,
      reporterId: user.uid,
      reporterName: item.reporterName,
      photoKey: item.photoKey,
      upvotesCount: item.upvotesCount,
      latestRemark: item.latestRemark,
      isPublic: true,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });

    const firstEvt = item.history[0];
    if (firstEvt) {
      batch.set(doc(db, 'grievances', item.id, 'history', firstEvt.id), {
        id: firstEvt.id,
        grievanceId: item.id,
        status: firstEvt.status,
        remark: firstEvt.remark,
        actorId: user.uid,
        actorName: user.displayName || 'Municipal Admin',
        actorRole: 'officer',
        createdAt: serverTimestamp(),
      });
    }
  }

  batch.set(doc(db, 'meta', 'seed'), {
    seeded: true,
    seededBy: user.uid,
    seededAt: serverTimestamp(),
  });

  try {
    await batch.commit();
    return 8;
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, 'meta/seed');
  }
}
