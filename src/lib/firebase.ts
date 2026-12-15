import { initializeApp } from 'firebase/app';
import {
  getAuth,
  GoogleAuthProvider,
  signInWithPopup,
  signOut,
} from 'firebase/auth';
import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocFromServer,
  getFirestore,
  initializeFirestore,
  limit,
  onSnapshot,
  persistentLocalCache,
  persistentMultipleTabManager,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
  writeBatch,
  type Firestore,
  type Unsubscribe,
} from 'firebase/firestore';
import firebaseConfig from '../../firebase-applet-config.json';
import {
  AcceptanceChecklist,
  COMPETENCY_IDS,
  CompetencyId,
  CustomTaskFormValues,
  CustomTaskRecord,
  DEFAULT_SKILL_RATINGS,
  Difficulty,
  LevelSnapshotRecord,
  LevelSnapshotSource,
  MAX_CUSTOM_NOTE_LENGTH,
  MAX_CUSTOM_TITLE_LENGTH,
  MAX_CUSTOM_URL_LENGTH,
  MAX_DAILY_TARGET_MINUTES,
  MAX_PERSONAL_NOTE_LENGTH,
  MAX_TASK_MINUTES,
  MIN_DAILY_TARGET_MINUTES,
  MIN_TASK_MINUTES,
  normalizeChecklist,
  sanitizeSkillLevel,
  SkillRatingsMap,
  TaskOverride,
  TrackBranch,
  TrackPreference,
  UserPreferences,
} from '../types/roadmap';

const app = initializeApp(firebaseConfig);

function createFirestoreInstance(): Firestore {
  try {
    return initializeFirestore(
      app,
      {
        experimentalForceLongPolling: true,
        localCache: persistentLocalCache({
          tabManager: persistentMultipleTabManager(),
        }),
      },
      firebaseConfig.firestoreDatabaseId
    );
  } catch {
    try {
      return initializeFirestore(
        app,
        {
          experimentalForceLongPolling: true,
        },
        firebaseConfig.firestoreDatabaseId
      );
    } catch {
      return getFirestore(app, firebaseConfig.firestoreDatabaseId);
    }
  }
}

export const db = createFirestoreInstance();
export const auth = getAuth(app);
export const googleProvider = new GoogleAuthProvider();

export enum OperationType {
  CREATE = 'create',
  UPDATE = 'update',
  DELETE = 'delete',
  LIST = 'list',
  GET = 'get',
  WRITE = 'write',
}

export interface FirestoreErrorInfo {
  error: string;
  operationType: OperationType;
  path: string | null;
  authInfo: {
    userId?: string | null;
    email?: string | null;
    emailVerified?: boolean | null;
    isAnonymous?: boolean | null;
    tenantId?: string | null;
    providerInfo?: {
      providerId?: string | null;
      email?: string | null;
    }[];
  };
}

export interface SnapshotMeta {
  fromCache: boolean;
}

export function isOfflineFirestoreError(error: unknown): boolean {
  const rawMessage = error instanceof Error ? error.message : String(error ?? '');
  let normalized = rawMessage.toLowerCase();

  // Unwrap JSON-encoded FirestoreErrorInfo if present
  try {
    const parsed = JSON.parse(rawMessage);
    if (parsed && typeof parsed.error === 'string') {
      normalized = `${normalized} ${parsed.error.toLowerCase()}`;
    }
  } catch {
    // Not JSON
  }

  if (
    normalized.includes('permission-denied') ||
    normalized.includes('missing or insufficient permissions')
  ) {
    return false;
  }

  return (
    normalized.includes('the client is offline') ||
    normalized.includes('code=unavailable') ||
    normalized.includes('unavailable') ||
    normalized.includes('could not reach cloud firestore backend') ||
    normalized.includes('network-request-failed') ||
    normalized.includes('failed to fetch')
  );
}

export function handleFirestoreError(
  error: unknown,
  operationType: OperationType,
  path: string | null
): never {
  const errInfo: FirestoreErrorInfo = {
    error: error instanceof Error ? error.message : String(error),
    authInfo: {
      userId: auth.currentUser?.uid,
      email: auth.currentUser?.email,
      emailVerified: auth.currentUser?.emailVerified,
      isAnonymous: auth.currentUser?.isAnonymous,
      tenantId: auth.currentUser?.tenantId,
      providerInfo:
        auth.currentUser?.providerData?.map((provider) => ({
          providerId: provider.providerId,
          email: provider.email,
        })) || [],
    },
    operationType,
    path,
  };
  console.error('Firestore Error: ', JSON.stringify(errInfo));
  throw new Error(JSON.stringify(errInfo));
}

export async function testConnection(): Promise<boolean> {
  try {
    await getDocFromServer(doc(db, 'test', 'connection'));
    return true;
  } catch (error) {
    if (isOfflineFirestoreError(error)) {
      console.warn('Firestore backend is currently unreachable; operating in offline mode.');
      return false;
    }
    // Permission error or not-found still proves the backend responded
    return true;
  }
}

void testConnection();

export async function signInWithGoogle() {
  return signInWithPopup(auth, googleProvider);
}

export async function signOutUser() {
  return signOut(auth);
}

const VALID_ID_REGEX = /^[a-zA-Z0-9_-]+$/;
const VALID_ISO_DATE_REGEX = /^\d{4}-\d{2}-\d{2}$/;

function sanitizeTrack(track: TrackPreference): TrackPreference {
  if (track === 'cpu' || track === 'asic') return track;
  return 'all';
}

function sanitizeDailyTarget(minutes: number): number {
  const rounded = Math.round(Number(minutes) || 120);
  return Math.max(MIN_DAILY_TARGET_MINUTES, Math.min(MAX_DAILY_TARGET_MINUTES, rounded));
}

function sanitizeTaskMinutes(minutes: number): number {
  const rounded = Math.round(Number(minutes) || 30);
  return Math.max(MIN_TASK_MINUTES, Math.min(MAX_TASK_MINUTES, rounded));
}

function sanitizePersonalNote(note: string): string {
  return (note ?? '').slice(0, MAX_PERSONAL_NOTE_LENGTH);
}

function sanitizeOptionalIsoDate(val?: string | null): string {
  const trimmed = (val ?? '').trim();
  if (!trimmed) return '';
  return VALID_ISO_DATE_REGEX.test(trimmed) ? trimmed : '';
}

function sanitizeBranch(branch: string): TrackBranch {
  if (
    branch === 'Общая база' ||
    branch === 'Ветка А: CPU (RISC-V)' ||
    branch === 'Ветка Б: ASIC (GDSII)' ||
    branch === 'Резерв'
  ) {
    return branch;
  }
  return 'Общая база';
}

function sanitizeDifficulty(diff: string): Difficulty {
  if (
    diff === 'Easy' ||
    diff === 'Medium' ||
    diff === 'Hard' ||
    diff === 'Expert' ||
    diff === 'Практика'
  ) {
    return diff;
  }
  return 'Medium';
}

function assertValidUid(uid: string): void {
  if (!uid || uid.length > 128 || !VALID_ID_REGEX.test(uid)) {
    throw new Error('Invalid user identifier');
  }
}

function assertValidTaskId(taskId: string): void {
  if (!taskId || taskId.length > 64 || !VALID_ID_REGEX.test(taskId)) {
    throw new Error('Invalid task identifier');
  }
}

export async function loadOrCreateUserProfile(
  uid: string,
  defaults: UserPreferences
): Promise<UserPreferences> {
  assertValidUid(uid);
  const path = `users/${uid}`;
  const ref = doc(db, 'users', uid);

  let snap;
  try {
    snap = await getDoc(ref);
  } catch (error) {
    handleFirestoreError(error, OperationType.GET, path);
  }

  if (snap.exists()) {
    const data = snap.data();
    return {
      selectedTrack: sanitizeTrack(data.selectedTrack as TrackPreference),
      includeReserve: Boolean(data.includeReserve),
      dailyTargetMinutes: sanitizeDailyTarget(data.dailyTargetMinutes as number),
    };
  }

  const sanitized: UserPreferences = {
    selectedTrack: sanitizeTrack(defaults.selectedTrack),
    includeReserve: Boolean(defaults.includeReserve),
    dailyTargetMinutes: sanitizeDailyTarget(defaults.dailyTargetMinutes),
  };

  try {
    await setDoc(ref, {
      uid,
      selectedTrack: sanitized.selectedTrack,
      includeReserve: sanitized.includeReserve,
      dailyTargetMinutes: sanitized.dailyTargetMinutes,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }

  return sanitized;
}

export function subscribeUserProfile(
  uid: string,
  defaults: UserPreferences,
  onData: (prefs: UserPreferences, meta: SnapshotMeta) => void,
  onError: (err: Error) => void
): Unsubscribe {
  assertValidUid(uid);
  const path = `users/${uid}`;
  const ref = doc(db, 'users', uid);
  let bootstrapped = false;

  return onSnapshot(
    ref,
    (snap) => {
      const meta: SnapshotMeta = { fromCache: snap.metadata.fromCache };
      if (snap.exists()) {
        const data = snap.data();
        onData(
          {
            selectedTrack: sanitizeTrack(data.selectedTrack as TrackPreference),
            includeReserve: Boolean(data.includeReserve),
            dailyTargetMinutes: sanitizeDailyTarget(data.dailyTargetMinutes as number),
          },
          meta
        );
        return;
      }

      // Create initial user profile once server confirms document does not exist
      if (!snap.metadata.fromCache && !bootstrapped) {
        bootstrapped = true;
        const sanitized: UserPreferences = {
          selectedTrack: sanitizeTrack(defaults.selectedTrack),
          includeReserve: Boolean(defaults.includeReserve),
          dailyTargetMinutes: sanitizeDailyTarget(defaults.dailyTargetMinutes),
        };
        void setDoc(ref, {
          uid,
          selectedTrack: sanitized.selectedTrack,
          includeReserve: sanitized.includeReserve,
          dailyTargetMinutes: sanitized.dailyTargetMinutes,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        }).catch((err) => {
          try {
            handleFirestoreError(err, OperationType.CREATE, path);
          } catch (wrapped) {
            onError(wrapped instanceof Error ? wrapped : new Error(String(wrapped)));
          }
        });
        onData(sanitized, meta);
      }
    },
    (error) => {
      try {
        handleFirestoreError(error, OperationType.GET, path);
      } catch (wrapped) {
        onError(wrapped instanceof Error ? wrapped : new Error(String(wrapped)));
      }
    }
  );
}

export async function updateUserProfile(
  uid: string,
  nextPrefs: UserPreferences
): Promise<void> {
  assertValidUid(uid);
  const path = `users/${uid}`;
  const ref = doc(db, 'users', uid);
  const cleanTrack = sanitizeTrack(nextPrefs.selectedTrack);
  const cleanReserve = Boolean(nextPrefs.includeReserve);
  const cleanDaily = sanitizeDailyTarget(nextPrefs.dailyTargetMinutes);

  try {
    await updateDoc(ref, {
      selectedTrack: cleanTrack,
      includeReserve: cleanReserve,
      dailyTargetMinutes: cleanDaily,
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    const msg = error instanceof Error ? error.message.toLowerCase() : '';
    if (msg.includes('no document to update') || msg.includes('not-found')) {
      try {
        await setDoc(ref, {
          uid,
          selectedTrack: cleanTrack,
          includeReserve: cleanReserve,
          dailyTargetMinutes: cleanDaily,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
        return;
      } catch (createErr) {
        handleFirestoreError(createErr, OperationType.CREATE, path);
      }
    }
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export function subscribeTaskStates(
  uid: string,
  onData: (states: Record<string, TaskOverride>, meta: SnapshotMeta) => void,
  onError: (err: Error) => void
): Unsubscribe {
  assertValidUid(uid);
  const path = `users/${uid}/taskStates`;
  const q = query(
    collection(db, 'users', uid, 'taskStates'),
    where('userId', '==', uid),
    limit(500)
  );

  return onSnapshot(
    q,
    (snapshot) => {
      const map: Record<string, TaskOverride> = {};
      snapshot.forEach((docSnap) => {
        const d = docSnap.data();
        const tid = typeof d.taskId === 'string' ? d.taskId : docSnap.id;
        map[tid] = {
          done: Boolean(d.done),
          review: Boolean(d.review),
          personalNote: typeof d.personalNote === 'string' ? d.personalNote : '',
          checklist: normalizeChecklist(d.checklist as Partial<AcceptanceChecklist> | undefined),
          customDueDate: sanitizeOptionalIsoDate(
            typeof d.customDueDate === 'string' ? d.customDueDate : ''
          ),
          updatedAtMs:
            d.updatedAt && typeof d.updatedAt.toMillis === 'function'
              ? d.updatedAt.toMillis()
              : undefined,
        };
      });
      onData(map, { fromCache: snapshot.metadata.fromCache });
    },
    (error) => {
      try {
        handleFirestoreError(error, OperationType.LIST, path);
      } catch (wrapped) {
        onError(wrapped instanceof Error ? wrapped : new Error(String(wrapped)));
      }
    }
  );
}

export function subscribeCustomTasks(
  uid: string,
  onData: (tasks: CustomTaskRecord[], meta: SnapshotMeta) => void,
  onError: (err: Error) => void
): Unsubscribe {
  assertValidUid(uid);
  const path = `users/${uid}/customTasks`;
  const q = query(
    collection(db, 'users', uid, 'customTasks'),
    where('userId', '==', uid),
    limit(200)
  );

  return onSnapshot(
    q,
    (snapshot) => {
      const list: CustomTaskRecord[] = [];
      snapshot.forEach((docSnap) => {
        const d = docSnap.data();
        list.push({
          id: typeof d.taskId === 'string' ? d.taskId : docSnap.id,
          title: typeof d.title === 'string' ? d.title : 'Новая задача',
          branch: sanitizeBranch(String(d.branch ?? '')),
          minutes: sanitizeTaskMinutes(Number(d.minutes ?? 30)),
          isoDate: sanitizeOptionalIsoDate(typeof d.isoDate === 'string' ? d.isoDate : ''),
          stage: typeof d.stage === 'string' ? d.stage : '1. База RTL & Тайминги',
          section: typeof d.section === 'string' ? d.section : 'R1-R11',
          difficulty: sanitizeDifficulty(String(d.difficulty ?? 'Medium')),
          roadmapNote: typeof d.roadmapNote === 'string' ? d.roadmapNote : '',
          materialUrl: typeof d.materialUrl === 'string' ? d.materialUrl : '',
          done: Boolean(d.done),
          review: Boolean(d.review),
          personalNote: typeof d.personalNote === 'string' ? d.personalNote : '',
          checklist: normalizeChecklist(d.checklist as Partial<AcceptanceChecklist> | undefined),
          updatedAtMs:
            d.updatedAt && typeof d.updatedAt.toMillis === 'function'
              ? d.updatedAt.toMillis()
              : undefined,
        });
      });
      onData(list, { fromCache: snapshot.metadata.fromCache });
    },
    (error) => {
      try {
        handleFirestoreError(error, OperationType.LIST, path);
      } catch (wrapped) {
        onError(wrapped instanceof Error ? wrapped : new Error(String(wrapped)));
      }
    }
  );
}

export async function saveTaskState(
  uid: string,
  taskId: string,
  nextState: TaskOverride,
  existsInCloud: boolean
): Promise<void> {
  assertValidUid(uid);
  assertValidTaskId(taskId);
  const path = `users/${uid}/taskStates/${taskId}`;
  const ref = doc(db, 'users', uid, 'taskStates', taskId);
  const cleanNote = sanitizePersonalNote(nextState.personalNote);
  const cleanChecklist = normalizeChecklist(nextState.checklist);
  const cleanDueDate = sanitizeOptionalIsoDate(nextState.customDueDate);

  if (existsInCloud) {
    try {
      await updateDoc(ref, {
        done: Boolean(nextState.done),
        review: Boolean(nextState.review),
        personalNote: cleanNote,
        checklist: cleanChecklist,
        customDueDate: cleanDueDate,
        updatedAt: serverTimestamp(),
      });
      return;
    } catch (error) {
      handleFirestoreError(error, OperationType.UPDATE, path);
    }
  } else {
    try {
      await setDoc(ref, {
        userId: uid,
        taskId,
        done: Boolean(nextState.done),
        review: Boolean(nextState.review),
        personalNote: cleanNote,
        checklist: cleanChecklist,
        customDueDate: cleanDueDate,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
      return;
    } catch (error) {
      handleFirestoreError(error, OperationType.CREATE, path);
    }
  }
}

export async function deleteTaskStateOverride(
  uid: string,
  taskId: string
): Promise<void> {
  assertValidUid(uid);
  assertValidTaskId(taskId);
  const path = `users/${uid}/taskStates/${taskId}`;
  const ref = doc(db, 'users', uid, 'taskStates', taskId);

  try {
    await deleteDoc(ref);
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

export async function batchUpdateTaskDatesInCloud(
  uid: string,
  baseUpdates: { taskId: string; state: TaskOverride; existsInCloud: boolean }[],
  customUpdates: { taskId: string; isoDate: string }[]
): Promise<void> {
  assertValidUid(uid);

  type DateOp =
    | { kind: 'base'; taskId: string; state: TaskOverride; existsInCloud: boolean }
    | { kind: 'custom'; taskId: string; isoDate: string };

  const ops: DateOp[] = [
    ...baseUpdates.map((item) => ({ kind: 'base' as const, ...item })),
    ...customUpdates.map((item) => ({ kind: 'custom' as const, ...item })),
  ];

  if (ops.length === 0) return;

  for (let i = 0; i < ops.length; i += 350) {
    const chunk = ops.slice(i, i + 350);
    const batch = writeBatch(db);
    for (const op of chunk) {
      assertValidTaskId(op.taskId);
      if (op.kind === 'base') {
        const ref = doc(db, 'users', uid, 'taskStates', op.taskId);
        const cleanNote = sanitizePersonalNote(op.state.personalNote);
        const cleanChecklist = normalizeChecklist(op.state.checklist);
        const cleanDueDate = sanitizeOptionalIsoDate(op.state.customDueDate);
        if (op.existsInCloud) {
          batch.update(ref, {
            done: Boolean(op.state.done),
            review: Boolean(op.state.review),
            personalNote: cleanNote,
            checklist: cleanChecklist,
            customDueDate: cleanDueDate,
            updatedAt: serverTimestamp(),
          });
        } else {
          batch.set(ref, {
            userId: uid,
            taskId: op.taskId,
            done: Boolean(op.state.done),
            review: Boolean(op.state.review),
            personalNote: cleanNote,
            checklist: cleanChecklist,
            customDueDate: cleanDueDate,
            createdAt: serverTimestamp(),
            updatedAt: serverTimestamp(),
          });
        }
      } else {
        const ref = doc(db, 'users', uid, 'customTasks', op.taskId);
        batch.update(ref, {
          isoDate: sanitizeOptionalIsoDate(op.isoDate),
          updatedAt: serverTimestamp(),
        });
      }
    }

    try {
      await batch.commit();
    } catch (error) {
      handleFirestoreError(error, OperationType.WRITE, `users/${uid}`);
    }
  }
}

export async function createCustomTaskInCloud(
  uid: string,
  record: CustomTaskRecord
): Promise<void> {
  assertValidUid(uid);
  assertValidTaskId(record.id);
  const path = `users/${uid}/customTasks/${record.id}`;
  const ref = doc(db, 'users', uid, 'customTasks', record.id);

  try {
    await setDoc(ref, {
      userId: uid,
      taskId: record.id,
      title: record.title.trim().slice(0, MAX_CUSTOM_TITLE_LENGTH) || 'Новая задача',
      branch: sanitizeBranch(record.branch),
      minutes: sanitizeTaskMinutes(record.minutes),
      isoDate: sanitizeOptionalIsoDate(record.isoDate),
      stage: record.stage.trim().slice(0, 80) || '1. База RTL & Тайминги',
      section: record.section.trim().slice(0, 60) || 'R1-R11',
      difficulty: sanitizeDifficulty(record.difficulty),
      roadmapNote: record.roadmapNote.trim().slice(0, MAX_CUSTOM_NOTE_LENGTH),
      materialUrl: record.materialUrl.trim().slice(0, MAX_CUSTOM_URL_LENGTH),
      done: Boolean(record.done),
      review: Boolean(record.review),
      personalNote: sanitizePersonalNote(record.personalNote),
      checklist: normalizeChecklist(record.checklist),
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function updateCustomTaskProgressInCloud(
  uid: string,
  taskId: string,
  next: {
    done: boolean;
    review: boolean;
    personalNote: string;
    checklist: AcceptanceChecklist;
    isoDate: string;
  }
): Promise<void> {
  assertValidUid(uid);
  assertValidTaskId(taskId);
  const path = `users/${uid}/customTasks/${taskId}`;
  const ref = doc(db, 'users', uid, 'customTasks', taskId);

  try {
    await updateDoc(ref, {
      done: Boolean(next.done),
      review: Boolean(next.review),
      personalNote: sanitizePersonalNote(next.personalNote),
      checklist: normalizeChecklist(next.checklist),
      isoDate: sanitizeOptionalIsoDate(next.isoDate),
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function updateCustomTaskMetadataInCloud(
  uid: string,
  taskId: string,
  values: CustomTaskFormValues
): Promise<void> {
  assertValidUid(uid);
  assertValidTaskId(taskId);
  const path = `users/${uid}/customTasks/${taskId}`;
  const ref = doc(db, 'users', uid, 'customTasks', taskId);

  try {
    await updateDoc(ref, {
      title: values.title.trim().slice(0, MAX_CUSTOM_TITLE_LENGTH) || 'Новая задача',
      branch: sanitizeBranch(values.branch),
      minutes: sanitizeTaskMinutes(values.minutes),
      isoDate: sanitizeOptionalIsoDate(values.isoDate),
      stage: values.stage.trim().slice(0, 80) || '1. База RTL & Тайминги',
      section: values.section.trim().slice(0, 60) || 'R1-R11',
      difficulty: sanitizeDifficulty(values.difficulty),
      roadmapNote: values.roadmapNote.trim().slice(0, MAX_CUSTOM_NOTE_LENGTH),
      materialUrl: values.materialUrl.trim().slice(0, MAX_CUSTOM_URL_LENGTH),
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function deleteCustomTaskInCloud(
  uid: string,
  taskId: string
): Promise<void> {
  assertValidUid(uid);
  assertValidTaskId(taskId);
  const path = `users/${uid}/customTasks/${taskId}`;
  const ref = doc(db, 'users', uid, 'customTasks', taskId);

  try {
    await deleteDoc(ref);
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

function isValidCompetencyId(id: string): id is CompetencyId {
  return (COMPETENCY_IDS as string[]).includes(id);
}

function clampScore(val: unknown): number {
  const num = Number(val);
  if (!Number.isFinite(num)) return 0;
  return Math.max(0, Math.min(5, Math.round(num * 100) / 100));
}

function sanitizeSkillScoresMap(scores?: Partial<Record<string, unknown>> | null): SkillRatingsMap {
  return {
    digital_timing: clampScore(scores?.digital_timing ?? 0),
    rtl_fsm_cdc: clampScore(scores?.rtl_fsm_cdc ?? 0),
    amba_buses: clampScore(scores?.amba_buses ?? 0),
    verification_sva: clampScore(scores?.verification_sva ?? 0),
    debug_bugs: clampScore(scores?.debug_bugs ?? 0),
    specialization: clampScore(scores?.specialization ?? 0),
    embedded_c: clampScore(scores?.embedded_c ?? 0),
    project_interview: clampScore(scores?.project_interview ?? 0),
  };
}

function sanitizeSnapshotSource(src: unknown): LevelSnapshotSource {
  if (src === 'calibration' || src === 'milestone') return src;
  return 'manual';
}

export function subscribeSkillRatings(
  uid: string,
  onData: (
    payload: {
      ratings: SkillRatingsMap;
      existingIds: Set<CompetencyId>;
    },
    meta: SnapshotMeta
  ) => void,
  onError: (err: Error) => void
): Unsubscribe {
  assertValidUid(uid);
  const path = `users/${uid}/skillRatings`;
  const q = query(
    collection(db, 'users', uid, 'skillRatings'),
    where('userId', '==', uid),
    limit(20)
  );

  return onSnapshot(
    q,
    (snapshot) => {
      const ratings: SkillRatingsMap = { ...DEFAULT_SKILL_RATINGS };
      const existingIds = new Set<CompetencyId>();
      snapshot.forEach((docSnap) => {
        const d = docSnap.data();
        const sid = typeof d.skillId === 'string' ? d.skillId : docSnap.id;
        if (isValidCompetencyId(sid)) {
          ratings[sid] = sanitizeSkillLevel(d.selfLevel);
          existingIds.add(sid);
        }
      });
      onData({ ratings, existingIds }, { fromCache: snapshot.metadata.fromCache });
    },
    (error) => {
      try {
        handleFirestoreError(error, OperationType.LIST, path);
      } catch (wrapped) {
        onError(wrapped instanceof Error ? wrapped : new Error(String(wrapped)));
      }
    }
  );
}

export async function saveSkillRatingInCloud(
  uid: string,
  skillId: CompetencyId,
  selfLevel: number,
  existsInCloud: boolean
): Promise<void> {
  assertValidUid(uid);
  const path = `users/${uid}/skillRatings/${skillId}`;
  const ref = doc(db, 'users', uid, 'skillRatings', skillId);
  const cleanLevel = sanitizeSkillLevel(selfLevel);

  if (existsInCloud) {
    try {
      await updateDoc(ref, {
        selfLevel: cleanLevel,
        updatedAt: serverTimestamp(),
      });
      return;
    } catch (error) {
      handleFirestoreError(error, OperationType.UPDATE, path);
    }
  } else {
    try {
      await setDoc(ref, {
        userId: uid,
        skillId,
        selfLevel: cleanLevel,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
      return;
    } catch (error) {
      handleFirestoreError(error, OperationType.CREATE, path);
    }
  }
}

export async function saveAllSkillRatingsInCloud(
  uid: string,
  ratings: SkillRatingsMap,
  existingIds: Set<CompetencyId>
): Promise<void> {
  assertValidUid(uid);
  const batch = writeBatch(db);
  for (const skillId of COMPETENCY_IDS) {
    const ref = doc(db, 'users', uid, 'skillRatings', skillId);
    const cleanLevel = sanitizeSkillLevel(ratings[skillId]);
    if (existingIds.has(skillId)) {
      batch.update(ref, {
        selfLevel: cleanLevel,
        updatedAt: serverTimestamp(),
      });
    } else {
      batch.set(ref, {
        userId: uid,
        skillId,
        selfLevel: cleanLevel,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    }
  }

  try {
    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, `users/${uid}/skillRatings`);
  }
}

export function subscribeLevelSnapshots(
  uid: string,
  onData: (snapshots: LevelSnapshotRecord[], meta: SnapshotMeta) => void,
  onError: (err: Error) => void
): Unsubscribe {
  assertValidUid(uid);
  const path = `users/${uid}/levelSnapshots`;
  const q = query(
    collection(db, 'users', uid, 'levelSnapshots'),
    where('userId', '==', uid),
    limit(120)
  );

  return onSnapshot(
    q,
    (snapshot) => {
      const list: LevelSnapshotRecord[] = [];
      snapshot.forEach((docSnap) => {
        const d = docSnap.data();
        const recordedDate =
          typeof d.recordedDate === 'string' && VALID_ISO_DATE_REGEX.test(d.recordedDate)
            ? d.recordedDate
            : '';
        if (!recordedDate) return;
        list.push({
          id: typeof d.snapshotId === 'string' ? d.snapshotId : docSnap.id,
          recordedDate,
          overallLevel: clampScore(d.overallLevel),
          autoLevel: clampScore(d.autoLevel),
          selfAvg: clampScore(d.selfAvg),
          completedTasks: Math.max(0, Math.min(5000, Math.round(Number(d.completedTasks ?? 0)))),
          source: sanitizeSnapshotSource(d.source),
          skillScores: sanitizeSkillScoresMap(
            d.skillScores as Partial<Record<string, unknown>> | undefined
          ),
          updatedAtMs:
            d.updatedAt && typeof d.updatedAt.toMillis === 'function'
              ? d.updatedAt.toMillis()
              : undefined,
        });
      });
      list.sort((a, b) => a.recordedDate.localeCompare(b.recordedDate));
      onData(list, { fromCache: snapshot.metadata.fromCache });
    },
    (error) => {
      try {
        handleFirestoreError(error, OperationType.LIST, path);
      } catch (wrapped) {
        onError(wrapped instanceof Error ? wrapped : new Error(String(wrapped)));
      }
    }
  );
}

export async function saveLevelSnapshotInCloud(
  uid: string,
  snapshot: LevelSnapshotRecord,
  existsInCloud: boolean
): Promise<void> {
  assertValidUid(uid);
  assertValidTaskId(snapshot.id);
  const path = `users/${uid}/levelSnapshots/${snapshot.id}`;
  const ref = doc(db, 'users', uid, 'levelSnapshots', snapshot.id);
  const cleanPayload = {
    recordedDate: snapshot.recordedDate,
    overallLevel: clampScore(snapshot.overallLevel),
    autoLevel: clampScore(snapshot.autoLevel),
    selfAvg: clampScore(snapshot.selfAvg),
    completedTasks: Math.max(0, Math.min(5000, Math.round(Number(snapshot.completedTasks)))),
    source: sanitizeSnapshotSource(snapshot.source),
    skillScores: sanitizeSkillScoresMap(snapshot.skillScores),
  };

  if (existsInCloud) {
    try {
      await updateDoc(ref, {
        ...cleanPayload,
        updatedAt: serverTimestamp(),
      });
      return;
    } catch (error) {
      handleFirestoreError(error, OperationType.UPDATE, path);
    }
  } else {
    try {
      await setDoc(ref, {
        userId: uid,
        snapshotId: snapshot.id,
        ...cleanPayload,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
      return;
    } catch (error) {
      handleFirestoreError(error, OperationType.CREATE, path);
    }
  }
}

export async function batchUploadLocalData(
  uid: string,
  localOverrides: Record<string, TaskOverride>,
  existingCloudOverrideIds: Set<string>,
  localCustomTasks: CustomTaskRecord[],
  existingCloudCustomIds: Set<string>,
  localSkillRatings?: SkillRatingsMap | null,
  existingCloudSkillIds?: Set<CompetencyId>,
  localSnapshots?: LevelSnapshotRecord[],
  existingCloudSnapshotIds?: Set<string>
): Promise<number> {
  assertValidUid(uid);

  type BatchOp =
    | { kind: 'override'; id: string; state: TaskOverride }
    | { kind: 'custom'; record: CustomTaskRecord }
    | { kind: 'skill'; id: CompetencyId; selfLevel: number }
    | { kind: 'snapshot'; record: LevelSnapshotRecord };

  const ops: BatchOp[] = [
    ...Object.entries(localOverrides).map(([id, state]) => ({
      kind: 'override' as const,
      id,
      state,
    })),
    ...localCustomTasks.map((record) => ({
      kind: 'custom' as const,
      record,
    })),
  ];

  if (localSkillRatings) {
    for (const sid of COMPETENCY_IDS) {
      ops.push({
        kind: 'skill',
        id: sid,
        selfLevel: sanitizeSkillLevel(localSkillRatings[sid]),
      });
    }
  }

  if (localSnapshots && localSnapshots.length > 0) {
    for (const snap of localSnapshots) {
      ops.push({ kind: 'snapshot', record: snap });
    }
  }

  if (ops.length === 0) return 0;

  let uploaded = 0;
  for (let i = 0; i < ops.length; i += 350) {
    const chunk = ops.slice(i, i + 350);
    const batch = writeBatch(db);
    for (const op of chunk) {
      if (op.kind === 'override') {
        assertValidTaskId(op.id);
        const ref = doc(db, 'users', uid, 'taskStates', op.id);
        const cleanNote = sanitizePersonalNote(op.state.personalNote);
        const cleanChecklist = normalizeChecklist(op.state.checklist);
        const cleanDueDate = sanitizeOptionalIsoDate(op.state.customDueDate);
        if (existingCloudOverrideIds.has(op.id)) {
          batch.update(ref, {
            done: Boolean(op.state.done),
            review: Boolean(op.state.review),
            personalNote: cleanNote,
            checklist: cleanChecklist,
            customDueDate: cleanDueDate,
            updatedAt: serverTimestamp(),
          });
        } else {
          batch.set(ref, {
            userId: uid,
            taskId: op.id,
            done: Boolean(op.state.done),
            review: Boolean(op.state.review),
            personalNote: cleanNote,
            checklist: cleanChecklist,
            customDueDate: cleanDueDate,
            createdAt: serverTimestamp(),
            updatedAt: serverTimestamp(),
          });
        }
      } else if (op.kind === 'custom') {
        const rec = op.record;
        assertValidTaskId(rec.id);
        const ref = doc(db, 'users', uid, 'customTasks', rec.id);
        if (existingCloudCustomIds.has(rec.id)) {
          batch.update(ref, {
            done: Boolean(rec.done),
            review: Boolean(rec.review),
            personalNote: sanitizePersonalNote(rec.personalNote),
            checklist: normalizeChecklist(rec.checklist),
            isoDate: sanitizeOptionalIsoDate(rec.isoDate),
            updatedAt: serverTimestamp(),
          });
        } else {
          batch.set(ref, {
            userId: uid,
            taskId: rec.id,
            title: rec.title.trim().slice(0, MAX_CUSTOM_TITLE_LENGTH) || 'Новая задача',
            branch: sanitizeBranch(rec.branch),
            minutes: sanitizeTaskMinutes(rec.minutes),
            isoDate: sanitizeOptionalIsoDate(rec.isoDate),
            stage: rec.stage.trim().slice(0, 80) || '1. База RTL & Тайминги',
            section: rec.section.trim().slice(0, 60) || 'R1-R11',
            difficulty: sanitizeDifficulty(rec.difficulty),
            roadmapNote: rec.roadmapNote.trim().slice(0, MAX_CUSTOM_NOTE_LENGTH),
            materialUrl: rec.materialUrl.trim().slice(0, MAX_CUSTOM_URL_LENGTH),
            done: Boolean(rec.done),
            review: Boolean(rec.review),
            personalNote: sanitizePersonalNote(rec.personalNote),
            checklist: normalizeChecklist(rec.checklist),
            createdAt: serverTimestamp(),
            updatedAt: serverTimestamp(),
          });
        }
      } else if (op.kind === 'skill') {
        const ref = doc(db, 'users', uid, 'skillRatings', op.id);
        if (existingCloudSkillIds?.has(op.id)) {
          batch.update(ref, {
            selfLevel: op.selfLevel,
            updatedAt: serverTimestamp(),
          });
        } else {
          batch.set(ref, {
            userId: uid,
            skillId: op.id,
            selfLevel: op.selfLevel,
            createdAt: serverTimestamp(),
            updatedAt: serverTimestamp(),
          });
        }
      } else {
        const snap = op.record;
        assertValidTaskId(snap.id);
        const ref = doc(db, 'users', uid, 'levelSnapshots', snap.id);
        const cleanPayload = {
          recordedDate: snap.recordedDate,
          overallLevel: clampScore(snap.overallLevel),
          autoLevel: clampScore(snap.autoLevel),
          selfAvg: clampScore(snap.selfAvg),
          completedTasks: Math.max(0, Math.min(5000, Math.round(Number(snap.completedTasks)))),
          source: sanitizeSnapshotSource(snap.source),
          skillScores: sanitizeSkillScoresMap(snap.skillScores),
        };
        if (existingCloudSnapshotIds?.has(snap.id)) {
          batch.update(ref, {
            ...cleanPayload,
            updatedAt: serverTimestamp(),
          });
        } else {
          batch.set(ref, {
            userId: uid,
            snapshotId: snap.id,
            ...cleanPayload,
            createdAt: serverTimestamp(),
            updatedAt: serverTimestamp(),
          });
        }
      }
      uploaded += 1;
    }

    try {
      await batch.commit();
    } catch (error) {
      handleFirestoreError(error, OperationType.WRITE, `users/${uid}`);
    }
  }

  return uploaded;
}
