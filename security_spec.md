# Security Specification & Payload-First Verification

## 1. Data Invariants
1. **Identity Integrity**: A `UserProfile` document at `/users/{userId}` can only be created by the verified owner (`request.auth.uid == userId`), and `uid` must match `userId`. Non-admin users cannot create a profile with `role: "admin"`, nor elevate their own `role` during updates.
2. **PII Isolation**: `/users/{userId}` contains `email` and `photoURL`. Both `get` and `list` are strictly restricted to `isOwner(userId) || isAdmin()`. Blanket `isSignedIn()` reads on `/users` are prohibited.
3. **Admin Privilege Separation**: `/admins/{adminId}` can only be read, created, or deleted by an existing verified Admin (`isAdmin()`). Bootstrapped admin email `jeidreckdosal@gmail.com` requires `request.auth.token.email_verified == true`.
4. **Invitation Ownership**: A `DateInvitation` at `/invitations/{invitationId}` must be created with `creatorId == request.auth.uid`, `status == 'pending'`, `noClicks == 0`, and server timestamps (`createdAt == request.time`, `updatedAt == request.time`).
5. **Query Isolation**: `allow list` on `/invitations` strictly enforces `resource.data.creatorId == request.auth.uid || isAdmin()`.
6. **Terminal State Locking**: Once an invitation reaches `status == 'accepted'`, non-admin users cannot modify or overwrite the accepted response (`selectedDate`, `respondentId`, `respondedAt`).
7. **Server Timestamps & Path Hardening**: Every single-document `get`, `create`, `update`, `delete` validates `isValidId(id)` (`^[a-zA-Z0-9_\\-]+$`, max 128 chars). Every string validates `.size()`. Every `create`/`update` enforces `request.time`.

## 2. The "Dirty Dozen" Attack Payloads (All Must Fail with PERMISSION_DENIED)
1. **Self-Admin Escalation on Create**: User creates `/users/{uid}` with `role: "admin"`.
2. **Self-Admin Escalation on Update**: User updates `/users/{uid}` changing `role` from `"user"` to `"admin"`.
3. **PII Scraping**: Non-admin user attempts `list` or `get` on `/users/{otherUid}`.
4. **Email Spoofing**: Unverified user (`email_verified: false`) attempts admin read/write.
5. **Shadow Field Injection**: User creates `/invitations/{id}` with extra field `isFeatured: true`.
6. **Creator Spoofing**: User creates `/invitations/{id}` with `creatorId: "someone_else"`.
7. **Pre-Accepted Invitation Create**: User creates `/invitations/{id}` directly with `status: "accepted"`.
8. **Fake Timestamp Injection**: User sets `createdAt` or `updatedAt` to a client timestamp instead of `request.time`.
9. **ID Poisoning**: User attempts write at `/invitations/invalid$id!with/badchars` or >128 chars.
10. **Invitation List Scraping**: Non-admin user attempts `list` on `/invitations` without `where('creatorId', '==', uid)`.
11. **Terminal State Tampering**: Respondent or creator attempts to alter `selectedDate` or `status` after `status == 'accepted'`.
12. **Value Poisoning**: Respondent sends `noClicks: -5` or `selectedDate: "not-a-date"` or a 10KB `question` string.
