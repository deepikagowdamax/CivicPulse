# Security Specification — CivicDesk Public Grievance System

## 1. Data Invariants
1. **Zero PII on Public Feeds**: `/grievances/{grievanceId}` never stores `email`, `phone`, or home street addresses belonging to citizens. Private contact details live exclusively in `/grievanceContacts/{grievanceId}` and `/users/{userId}/private/{docId}`, readable only by the document owner or verified admin.
2. **Identity Integrity**: Every created grievance, history event, upvote, and contact record enforces `reporterId == request.auth.uid` / `actorId == request.auth.uid` / `userId == request.auth.uid`.
3. **Strict Initial Status & Role Escalation Guard**: Citizens may only create grievances with `status == 'submitted'` and `upvotesCount == 0`. Users may only create `/users/{userId}` with `role == 'citizen'`.
4. **Immutable Fields**: `id`, `trackingCode`, `reporterId`, and `createdAt` cannot be modified after creation.
5. **Terminal State Locking**: Once a grievance reaches `resolved` or `rejected`, non-admins cannot alter its fields or status.
6. **Temporal Integrity**: All `createdAt` and `updatedAt` timestamps must equal `request.time`.
7. **Email Verification Guard**: Admin email check and all authenticated writes mandate `request.auth.token.email_verified == true`.
8. **Atomic Upvotes**: Citizens can create/delete only their own `/upvotes/{uid}` document and update parent `upvotesCount` by exactly `+1` or `-1` in the same batch (`existsAfter` / `getAfter`).

## 2. The "Dirty Dozen" Payloads (Expected: PERMISSION_DENIED)
1. **Spoofed Reporter ID**: Citizen creates `/grievances/g1` with `reporterId: "other-user-uid"`.
2. **Initial Status Shortcut**: Citizen creates `/grievances/g2` with `status: "resolved"`.
3. **Shadow Field Injection**: Citizen creates `/grievances/g3` with extra `"isVerified": true`.
4. **Role Escalation**: User creates `/users/u1` with `role: "admin"` or updates their own `role`.
5. **Unverified Admin Email Spoof**: Request with `email: "deepikagowdab@gmail.com"` and `email_verified: false` attempts admin update.
6. **PII Leak Attempt**: Citizen B reads `/grievanceContacts/g1` belonging to Citizen A.
7. **ID Poisoning**: Write to `/grievances/<150-char-invalid-id!@#>` or non-matching `id`.
8. **Fake Timestamp**: Create grievance with `createdAt` set to a past client date instead of `request.time`.
9. **Unauthorized Status Transition**: Citizen A tries to update `status` on their own grievance to `'resolved'`.
10. **Non-atomic Upvote Spam**: Citizen updates `upvotesCount` by `+50` without creating `/upvotes/{uid}`.
11. **Terminal State Tamper**: Non-admin attempts to update a grievance where existing `status == 'resolved'`.
12. **Blanket Unscoped List**: Client executes `collection('grievances')` without `where('isPublic', '==', true)` as an unauthenticated user.
