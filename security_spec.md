# Security Specification — Pjs Venture Firestore Rules

## 1. Data Invariants
1. **Public Catalog Integrity**: Any visitor can read `/vehicles/{vehicleId}` (including optional `portArrivalDate`, `vesselName`, `trackingStage`, and `portShippingMethod` dispatch fields), `/vehicles/{vehicleId}/photos/{photoId}`, `/portal_settings/inventory`, `/chassisReports/{reportId}`, and published `/blogPosts/{postId}`, but ONLY verified administrators (`isAdmin()`) may create, update, or delete inventory, settings, blog posts, or chassis reports.
2. **Path Variable Hardening**: Every document ID (`vehicleId`, `photoId`, `settingId`, `queryId`, `postId`, `reportId`, `adminUid`) must satisfy `isValidId(id)` (`^[a-zA-Z0-9_-]+$`, max 128 chars).
3. **Subcollection Master Gate**: Every photo in `/vehicles/{vehicleId}/photos/{photoId}` must reference a valid existing (or atomically batched via `existsAfter`) parent `/vehicles/{vehicleId}` document and enforce `incoming().vehicleId == vehicleId`.
4. **PII Isolation on Buyer Queries**: Public buyers can create `/queries/{queryId}` ONLY with `status == 'New'`, `createdAtTs == request.time`, and bounded strings. Only `isAdmin()` can `get`, `list`, `update`, or `delete` `/queries/{queryId}`.
5. **No Shadow Fields / Type Poisoning**: Every collection validates required + allowed keys via `hasAll(...) && hasOnly(...)` on create and `affectedKeys().hasOnly(...)` + full `isValid[Entity](incoming())` on update.
6. **Immutability & Temporal Integrity**: `createdAt` / `createdAtTs` / `id` / `vehicleId` cannot change on update; server timestamps (`request.time`) are enforced on `updatedAt`, `createdAt` (on create), and `createdAtTs`.
7. **Owner-Only Staff User Management**: Only the verified Primary Store Owner (`prosigtechnologies@gmail.com`) satisfies `isPrimaryOwner()` and may list, create, update, or delete `/admins/{adminUid}` or `/staff_invites/{inviteId}` — even non-owner staff with `role == 'Super Admin'` are denied user management writes.

## 2. Dirty Dozen Adversarial Payloads
1. Unauthenticated `create` on `/vehicles/evil1` -> PERMISSION_DENIED.
2. Unverified admin email (`email_verified: false` spoofing `prosigtechnologies@gmail.com`) `create` on `/vehicles/evil2` -> PERMISSION_DENIED.
3. Unauthenticated `read` (`get` or `list`) on `/queries` -> PERMISSION_DENIED (PII leak blocked).
4. Public `create` on `/queries/q1` with `status: "Completed"` (state shortcutting) -> PERMISSION_DENIED.
5. Public `create` on `/queries/q2` with extra shadow field `isAdmin: true` -> PERMISSION_DENIED.
6. Public `update` or `delete` on `/queries/q1` -> PERMISSION_DENIED.
7. Public `list` on `/blogPosts` requesting `status == 'Draft'` -> PERMISSION_DENIED.
8. Admin `create` on `/vehicles/bad..id` (invalid path characters) -> PERMISSION_DENIED.
9. Admin `create` on `/vehicles/v1` with 2MB `imageUrl` string -> PERMISSION_DENIED (`.size()` guard).
10. Admin `create` on `/vehicles/v1/photos/p1` where parent `/vehicles/v1` does not exist -> PERMISSION_DENIED.
11. Non-owner authenticated user (including non-owner `Super Admin`) listing/creating/updating/deleting `/admins/*` or `/staff_invites/*` -> PERMISSION_DENIED.
12. Public `create` or `update` on `/portal_settings/inventory` -> PERMISSION_DENIED.
