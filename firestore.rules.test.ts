/**
 * Payload-First Security TDD specification for Firestore rules
 * Covers UserRoadmapProfile, TaskProgressState, CustomRoadmapTask, SkillRating, and LevelSnapshot.
 * Every payload in DIRTY_DOZEN_PAYLOADS must evaluate to PERMISSION_DENIED.
 */

export interface DirtyPayloadSpec {
  id: string;
  description: string;
  auth: { uid: string; email_verified: boolean } | null;
  operation: 'get' | 'list' | 'create' | 'update' | 'delete';
  path: string;
  payload?: Record<string, unknown>;
}

export const DIRTY_DOZEN_PAYLOADS: DirtyPayloadSpec[] = [
  {
    id: 'DD-01',
    description: 'Cross-user skill rating write',
    auth: { uid: 'userA', email_verified: true },
    operation: 'create',
    path: 'users/userB/skillRatings/rtl_fsm_cdc',
    payload: { userId: 'userB', skillId: 'rtl_fsm_cdc', selfLevel: 3 },
  },
  {
    id: 'DD-02',
    description: 'Arbitrary skillId outside allowlist',
    auth: { uid: 'userA', email_verified: true },
    operation: 'create',
    path: 'users/userA/skillRatings/arbitrary_skill',
    payload: { userId: 'userA', skillId: 'arbitrary_skill', selfLevel: 2 },
  },
  {
    id: 'DD-03',
    description: 'Out-of-range selfLevel (> 5)',
    auth: { uid: 'userA', email_verified: true },
    operation: 'create',
    path: 'users/userA/skillRatings/rtl_fsm_cdc',
    payload: { userId: 'userA', skillId: 'rtl_fsm_cdc', selfLevel: 6 },
  },
  {
    id: 'DD-04',
    description: 'Shadow field injection on SkillRating',
    auth: { uid: 'userA', email_verified: true },
    operation: 'create',
    path: 'users/userA/skillRatings/rtl_fsm_cdc',
    payload: { userId: 'userA', skillId: 'rtl_fsm_cdc', selfLevel: 3, isAdmin: true },
  },
  {
    id: 'DD-05',
    description: 'Out-of-range overallLevel in LevelSnapshot',
    auth: { uid: 'userA', email_verified: true },
    operation: 'create',
    path: 'users/userA/levelSnapshots/snap_2026-12-11',
    payload: {
      userId: 'userA',
      snapshotId: 'snap_2026-12-11',
      recordedDate: '2026-12-11',
      overallLevel: 9.5,
      autoLevel: 1.0,
      selfAvg: 2.0,
      completedTasks: 5,
      source: 'calibration',
    },
  },
  {
    id: 'DD-06',
    description: 'Invalid source enum in LevelSnapshot',
    auth: { uid: 'userA', email_verified: true },
    operation: 'create',
    path: 'users/userA/levelSnapshots/snap_2026-12-11',
    payload: {
      userId: 'userA',
      snapshotId: 'snap_2026-12-11',
      recordedDate: '2026-12-11',
      overallLevel: 2.1,
      autoLevel: 1.0,
      selfAvg: 2.0,
      completedTasks: 5,
      source: 'injected',
    },
  },
  {
    id: 'DD-07',
    description: 'Shadow key inside skillScores map',
    auth: { uid: 'userA', email_verified: true },
    operation: 'create',
    path: 'users/userA/levelSnapshots/snap_2026-12-11',
    payload: {
      userId: 'userA',
      snapshotId: 'snap_2026-12-11',
      recordedDate: '2026-12-11',
      overallLevel: 2.0,
      autoLevel: 1.0,
      selfAvg: 2.0,
      completedTasks: 5,
      source: 'manual',
      skillScores: { extraAxis: 5 },
    },
  },
  {
    id: 'DD-08',
    description: 'Malformed recordedDate string',
    auth: { uid: 'userA', email_verified: true },
    operation: 'create',
    path: 'users/userA/levelSnapshots/snap_bad_date',
    payload: {
      userId: 'userA',
      snapshotId: 'snap_bad_date',
      recordedDate: '12/11/2026',
      overallLevel: 2.0,
      autoLevel: 1.0,
      selfAvg: 2.0,
      completedTasks: 5,
      source: 'manual',
    },
  },
  {
    id: 'DD-09',
    description: 'Unverified email user creating SkillRating',
    auth: { uid: 'userA', email_verified: false },
    operation: 'create',
    path: 'users/userA/skillRatings/amba_buses',
    payload: { userId: 'userA', skillId: 'amba_buses', selfLevel: 2 },
  },
  {
    id: 'DD-10',
    description: 'Cross-user list scraping on levelSnapshots',
    auth: { uid: 'userA', email_verified: true },
    operation: 'list',
    path: 'users/userB/levelSnapshots',
  },
  {
    id: 'DD-11',
    description: 'Unauthenticated read of skillRatings',
    auth: null,
    operation: 'get',
    path: 'users/userA/skillRatings/rtl_fsm_cdc',
  },
  {
    id: 'DD-12',
    description: 'Mutating immutable userId on SkillRating update',
    auth: { uid: 'userA', email_verified: true },
    operation: 'update',
    path: 'users/userA/skillRatings/rtl_fsm_cdc',
    payload: { userId: 'userB', selfLevel: 4 },
  },
];
