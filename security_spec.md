# Security Specification for PrayerLife

## 1. Data Invariants
1. **User Profile Ownership**: A user profile at `/users/{userId}` can only be accessed or modified by the authenticated user whose `request.auth.uid == userId`.
2. **Prayer Confidentiality**: A user's personal prayer journal entry at `/prayers/{prayerId}` is strictly private. Only the user with `userId == request.auth.uid` can read, create, update, or delete it.
3. **Immutability of Identity**: `userId` in prayers and `uid` in profiles can never be changed after creation.
4. **Community Prayer Integrity**: Community posts can be viewed by all signed-in users. An author can edit their own content. Any authenticated believer may increment/toggle prayers (`prayersCount` and `prayedUsers`), but cannot change the original author's identity or content.
5. **ID Boundaries**: All path IDs must conform to `isValidId` (alphanumeric, underscores, hyphens, <= 128 characters) to prevent ID poisoning.

## 2. Dirty Dozen Threat Payloads (Targeting Security Denial)
1. **Payload 1 (Identity Spoofing - Profile)**: Creating a user profile document with `uid` set to another person's UID -> REJECTED.
2. **Payload 2 (Shadow Field Injection - Profile)**: Adding an unallowed property `isAdmin: true` into `users/{userId}` -> REJECTED.
3. **Payload 3 (Cross-User Profile Read)**: Authenticated User A attempting `get` on `/users/UserB` -> REJECTED.
4. **Payload 4 (Profile Scraping List Query)**: Listing the entire `/users` collection -> REJECTED (`allow list: if false`).
5. **Payload 5 (Prayer Hijacking)**: Creating a prayer with `userId: "anotherUser"` -> REJECTED.
6. **Payload 6 (Cross-User Prayer Read)**: Attempting to `get` `/prayers/{prayerId}` where `resource.data.userId != request.auth.uid` -> REJECTED.
7. **Payload 7 (Unbounded Prayer Text Attack)**: Sending a 500KB payload into prayer `content` -> REJECTED (max size enforced).
8. **Payload 8 (Foreign Prayer Deletion)**: Attempting to delete another believer's prayer entry -> REJECTED.
9. **Payload 9 (Community Author Impersonation)**: Creating a community post with `userId` of another account -> REJECTED.
10. **Payload 10 (Community Post Content Tampering by Peer)**: Non-author attempting to modify `content` or `authorName` when updating community post -> REJECTED (only `prayedUsers` and `prayersCount` can be changed by non-authors).
11. **Payload 11 (Path Variable Poisoning)**: Accessing path with junk chars or excessive length -> REJECTED by `isValidId`.
12. **Payload 12 (Unauthenticated Access)**: Unauthenticated visitor attempting to read or write any private records -> REJECTED by default deny.
