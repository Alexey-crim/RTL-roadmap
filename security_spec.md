# Security Specification & Payload-First TDD (YADRO RTL Level Tracker)

## 1. Data Invariants
1. **Strict Ownership Isolation**: `/users/{userId}` and all subcollections (`taskStates`, `customTasks`, `skillRatings`, `levelSnapshots`) are readable and writable strictly by `request.auth.uid == userId`.
2. **Master Gate Integrity**: All subcollection operations (`get`, `create`, `update`, `delete`) verify that the parent `/users/{userId}` document exists and its `uid == request.auth.uid`.
3. **Verified Email Writes**: All write operations require `request.auth.token.email_verified == true`.
4. **Strict Skill & Snapshot Bounds**:
   - `skillRatings/{skillId}` only accepts the exact 8 RTL competency IDs and integer `selfLevel` in `0..5`.
   - `levelSnapshots/{snapshotId}` enforces strict `YYYY-MM-DD` date format, `overallLevel`/`autoLevel`/`selfAvg` in `0..5`, `completedTasks` integer in `0..5000`, `source` in `['calibration', 'manual', 'milestone']`, and `skillScores` map containing ONLY the 8 competency IDs with numeric values in `0..5`.
5. **No Shadow Fields & Temporal Integrity**: Every `create` and `update` passes through `isValid[Entity]` with `hasAll` + `hasOnly`, immutable `createdAt`, and `updatedAt == request.time`.
6. **Secure List Queries**: Every `allow list` explicitly checks `resource.data.userId == request.auth.uid`.

## 2. The "Dirty Dozen" Attack Payloads (Must Return PERMISSION_DENIED)
1. **Cross-user skill rating write**: User A writing `/users/userB/skillRatings/rtl_fsm_cdc`.
2. **Invalid skillId injection**: Writing `/users/userA/skillRatings/hacked_skill` with `skillId: "hacked_skill"`.
3. **Out-of-range selfLevel**: Setting `selfLevel: 6` or `selfLevel: -1` or float `3.5`.
4. **Shadow field on SkillRating**: Adding `isAdmin: true` to `skillRatings/rtl_fsm_cdc`.
5. **Out-of-range snapshot level**: Writing `overallLevel: 9.5` in `levelSnapshots/snap_1`.
6. **Invalid snapshot source enum**: Writing `source: "hacked"` in `levelSnapshots/snap_1`.
7. **Shadow key inside skillScores map**: Adding `extraAxis: 5` inside `levelSnapshots/snap_1.skillScores`.
8. **Malformed snapshot recordedDate**: Writing `recordedDate: "12/11/2026"` instead of `YYYY-MM-DD`.
9. **Spoofed timestamp on snapshot**: Sending client `createdAt` not equal to `request.time`.
10. **Immutable snapshotId tampering on update**: Changing `snapshotId` or `userId` during update.
11. **Unverified email write**: Authenticated user with `email_verified: false` creating a `skillRating`.
12. **Blanket cross-user list scraping**: Listing `/users/userB/levelSnapshots` without ownership match.
