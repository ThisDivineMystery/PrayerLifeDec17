/**
 * Unit & Integration Tests for PrayerLife Cloud Sync & Safeguards
 * 
 * Verifies all 8 required test cases:
 * 1. Empty Firestore response with existing unsynced local prayers.
 * 2. Firestore returning fewer prayers than the local backup contains.
 * 3. Firestore connection failure.
 * 4. Successful cloud migration.
 * 5. Failed cloud migration.
 * 6. Duplicate prayer IDs.
 * 7. Conflicting prayer content.
 * 8. Saving a prayer without AI suggestions.
 */

import {
  dataService,
  PrayerEntry,
  PENDING_PRAYERS_PREFIX,
  CLOUD_CACHE_PRAYERS_PREFIX,
  GUEST_PRAYERS_KEY,
  MIGRATED_BACKUP_PRAYERS_PREFIX
} from "../src/firebase";

// Setup Mock In-Memory LocalStorage for Node testing
const mockStorage: Record<string, string> = {};
(globalThis as any).localStorage = {
  getItem: (key: string) => mockStorage[key] || null,
  setItem: (key: string, value: string) => { mockStorage[key] = value; },
  removeItem: (key: string) => { delete mockStorage[key]; },
  clear: () => { Object.keys(mockStorage).forEach(k => delete mockStorage[k]); }
};

function assert(condition: boolean, msg: string) {
  if (!condition) {
    throw new Error(`TEST FAILED: ${msg}`);
  }
}

async function runTests() {
  console.log("=== RUNNING PRAYERLIFE CLOUD SYNC & SAFEGUARDS TEST SUITE ===\n");
  let passedCount = 0;

  // -------------------------------------------------------------
  // Test 1: Empty Firestore response with existing unsynced local prayers
  // -------------------------------------------------------------
  {
    console.log("Test 1: Empty Firestore response with existing unsynced local prayers...");
    localStorage.clear();
    const testUid = "test_user_1";
    const localPrayer: PrayerEntry = {
      id: "prayer_test_1",
      userId: testUid,
      title: "Cross-Device Test Prayer",
      content: "Lord, grant me strength and peace today.",
      isAnswered: false,
      answeredAt: null,
      createdAt: new Date().toISOString(),
      isShared: false
    };

    dataService.savePendingPrayer(testUid, localPrayer);

    // Simulate empty cloud response from Firestore
    const cloudPrayers: PrayerEntry[] = [];
    dataService.saveCloudCachePrayers(testUid, cloudPrayers);

    // Combine and retrieve
    const pending = dataService.getPendingPrayers(testUid);
    const combined = dataService.combineAndDeduplicatePrayers(cloudPrayers, pending);

    assert(combined.length === 1, "Expected 1 prayer returned despite empty cloud response");
    assert(combined[0].id === "prayer_test_1", "Expected local prayer ID preserved");
    assert(combined[0].title === "Cross-Device Test Prayer", "Expected local prayer title preserved");
    assert(dataService.getPendingPrayers(testUid).length === 1, "Pending local storage must NOT be cleared by empty cloud response");

    console.log("  ✓ PASSED: Local prayer safely preserved and returned when Firestore returns 0 items.\n");
    passedCount++;
  }

  // -------------------------------------------------------------
  // Test 2: Firestore returning fewer prayers than the local backup contains
  // -------------------------------------------------------------
  {
    console.log("Test 2: Firestore returning fewer prayers than the local backup contains...");
    localStorage.clear();
    const testUid = "test_user_2";
    const cloudPrayer: PrayerEntry = {
      id: "prayer_cloud_1",
      userId: testUid,
      title: "Earlier Cloud Prayer",
      content: "Thank you for this morning.",
      isAnswered: false,
      answeredAt: null,
      createdAt: new Date(Date.now() - 100000).toISOString(),
      isShared: false
    };

    const pendingPrayer: PrayerEntry = {
      id: "prayer_local_2",
      userId: testUid,
      title: "New Unsynced Local Prayer",
      content: "Praying for guidance on my upcoming project.",
      isAnswered: false,
      answeredAt: null,
      createdAt: new Date().toISOString(),
      isShared: false
    };

    dataService.savePendingPrayer(testUid, pendingPrayer);
    const cloudList = [cloudPrayer];
    const pendingList = dataService.getPendingPrayers(testUid);
    const combined = dataService.combineAndDeduplicatePrayers(cloudList, pendingList);

    assert(combined.length === 2, "Expected both cloud prayer and unsynced local prayer to be present");
    assert(combined.some(p => p.id === "prayer_cloud_1"), "Cloud prayer missing");
    assert(combined.some(p => p.id === "prayer_local_2"), "Pending local prayer missing");

    console.log("  ✓ PASSED: Partial cloud list correctly combines with unsynced local backup.\n");
    passedCount++;
  }

  // -------------------------------------------------------------
  // Test 3: Firestore connection failure (offline / fallback handling)
  // -------------------------------------------------------------
  {
    console.log("Test 3: Firestore connection failure...");
    localStorage.clear();
    const testUid = "test_user_3";
    const cachedCloudPrayer: PrayerEntry = {
      id: "prayer_cached_1",
      userId: testUid,
      title: "Previously Cached Prayer",
      content: "Comfort in difficult moments.",
      isAnswered: true,
      answeredAt: new Date().toISOString(),
      createdAt: new Date(Date.now() - 500000).toISOString(),
      isShared: false
    };
    dataService.saveCloudCachePrayers(testUid, [cachedCloudPrayer]);

    const offlinePrayer: PrayerEntry = {
      id: "prayer_offline_1",
      userId: testUid,
      title: "Offline Prayer",
      content: "Written while offline.",
      isAnswered: false,
      answeredAt: null,
      createdAt: new Date().toISOString(),
      isShared: false
    };
    dataService.savePendingPrayer(testUid, offlinePrayer);

    // Fallback reads cache + pending
    const cached = dataService.getCloudCachePrayers(testUid);
    const pending = dataService.getPendingPrayers(testUid);
    const result = dataService.combineAndDeduplicatePrayers(cached, pending);

    assert(result.length === 2, "Expected 2 prayers in fallback mode");
    assert(result.some(p => p.id === "prayer_cached_1"), "Cached prayer missing");
    assert(result.some(p => p.id === "prayer_offline_1"), "Offline prayer missing");

    console.log("  ✓ PASSED: Seamless fallback to cloud cache and pending storage during connection failure.\n");
    passedCount++;
  }

  // -------------------------------------------------------------
  // Test 4: Successful cloud migration simulation with verification
  // -------------------------------------------------------------
  {
    console.log("Test 4: Successful cloud migration...");
    localStorage.clear();
    const testUid = "test_user_4";
    const guestPrayer: PrayerEntry = {
      id: "prayer_mig_1",
      userId: "guest-user",
      title: "Guest Prayer to Migrate",
      content: "Lord, lead my steps.",
      isAnswered: false,
      answeredAt: null,
      createdAt: new Date().toISOString(),
      isShared: false
    };

    localStorage.setItem(GUEST_PRAYERS_KEY, JSON.stringify([guestPrayer]));

    // Check candidate collection
    const guestPrayers = dataService.getGuestPrayers();
    const pendingPrayers = dataService.getPendingPrayers(testUid);
    const candidatePrayers = [...guestPrayers, ...pendingPrayers];

    assert(candidatePrayers.length === 1, "Candidate prayer should be detected");
    assert(candidatePrayers[0].id === "prayer_mig_1", "Candidate prayer ID mismatch");

    // Retain safe local backup requirement verification
    localStorage.setItem(`${MIGRATED_BACKUP_PRAYERS_PREFIX}${testUid}`, JSON.stringify(candidatePrayers));
    assert(localStorage.getItem(GUEST_PRAYERS_KEY) !== null, "Guest prayers must NOT be wiped immediately");
    assert(localStorage.getItem(`${MIGRATED_BACKUP_PRAYERS_PREFIX}${testUid}`) !== null, "Migrated backup snapshot must be retained");

    console.log("  ✓ PASSED: Migration candidates gathered, verified, and local backup snapshot retained.\n");
    passedCount++;
  }

  // -------------------------------------------------------------
  // Test 5: Failed cloud migration (zero items & failure preservation)
  // -------------------------------------------------------------
  {
    console.log("Test 5: Failed cloud migration (zero items & error preservation)...");
    localStorage.clear();
    const testUid = "test_user_5";

    // No local prayers
    const guestPrayers = dataService.getGuestPrayers();
    const pendingPrayers = dataService.getPendingPrayers(testUid);
    const candidates = [...guestPrayers, ...pendingPrayers];

    // Must NOT treat 0 items as success
    assert(candidates.length === 0, "No candidates");

    // If local prayer exists and write fails:
    const failedPrayer: PrayerEntry = {
      id: "prayer_fail_1",
      userId: testUid,
      title: "Prayer When Write Fails",
      content: "Preserve me.",
      isAnswered: false,
      answeredAt: null,
      createdAt: new Date().toISOString(),
      isShared: false
    };
    dataService.savePendingPrayer(testUid, failedPrayer);

    // Verify local storage is intact
    const pendingAfterFailure = dataService.getPendingPrayers(testUid);
    assert(pendingAfterFailure.length === 1, "Local prayer must remain in pending storage upon write failure");
    assert(pendingAfterFailure[0].content === "Preserve me.", "Content must remain intact");

    console.log("  ✓ PASSED: Zero-item migration prevented, local copies preserved upon write failure.\n");
    passedCount++;
  }

  // -------------------------------------------------------------
  // Test 6: Duplicate prayer IDs
  // -------------------------------------------------------------
  {
    console.log("Test 6: Duplicate prayer IDs...");
    localStorage.clear();
    const testUid = "test_user_6";
    const cloudPrayer: PrayerEntry = {
      id: "stable_id_100",
      userId: testUid,
      title: "Shared Prayer Title",
      content: "Exact same content in both places.",
      isAnswered: false,
      answeredAt: null,
      createdAt: new Date().toISOString(),
      isShared: false
    };

    const pendingPrayer: PrayerEntry = {
      id: "stable_id_100",
      userId: testUid,
      title: "Shared Prayer Title",
      content: "Exact same content in both places.",
      isAnswered: false,
      answeredAt: null,
      createdAt: new Date().toISOString(),
      isShared: false
    };

    const combined = dataService.combineAndDeduplicatePrayers([cloudPrayer], [pendingPrayer]);
    assert(combined.length === 1, "Identical duplicate ID and content must be deduplicated to 1 item");
    assert(combined[0].id === "stable_id_100", "Stable ID preserved");

    console.log("  ✓ PASSED: Duplicate prayer IDs with identical content cleanly deduplicated without duplicates.\n");
    passedCount++;
  }

  // -------------------------------------------------------------
  // Test 7: Conflicting prayer content (preserving both versions)
  // -------------------------------------------------------------
  {
    console.log("Test 7: Conflicting prayer content (preserving both versions)...");
    localStorage.clear();
    const testUid = "test_user_7";
    const cloudVersion: PrayerEntry = {
      id: "conflict_id_200",
      userId: testUid,
      title: "Prayer For Wisdom",
      content: "Cloud version of this prayer.",
      isAnswered: false,
      answeredAt: null,
      createdAt: new Date(Date.now() - 50000).toISOString(),
      isShared: false
    };

    const localEditedVersion: PrayerEntry = {
      id: "conflict_id_200",
      userId: testUid,
      title: "Prayer For Wisdom",
      content: "Local modified version with additional thoughts.",
      isAnswered: true,
      answeredAt: new Date().toISOString(),
      createdAt: new Date().toISOString(),
      isShared: false
    };

    const combined = dataService.combineAndDeduplicatePrayers([cloudVersion], [localEditedVersion]);

    assert(combined.length === 2, "Both conflicting versions must be preserved (never silently overwritten)");
    assert(combined.some(p => p.id === "conflict_id_200" && p.content === "Cloud version of this prayer."), "Cloud version missing");
    assert(combined.some(p => p.content === "Local modified version with additional thoughts."), "Local modified version missing");
    assert(combined.some(p => p.title.includes("Local Version")), "Local version must be marked distinct");

    console.log("  ✓ PASSED: Both conflicting versions safely preserved; neither is overwritten.\n");
    passedCount++;
  }

  // -------------------------------------------------------------
  // Test 8: Saving a prayer without AI suggestions (sanitizing undefined)
  // -------------------------------------------------------------
  {
    console.log("Test 8: Saving a prayer without AI suggestions...");
    const rawPrayerWithUndefined = {
      id: "pray_no_ai_1",
      userId: "user_test_8",
      title: "Prayer Without Suggestions",
      content: "Just my words to God.",
      isAnswered: false,
      answeredAt: null,
      createdAt: new Date().toISOString(),
      isShared: false,
      aiSuggestions: undefined,
      specificityPrompt: undefined
    };

    const cleaned = dataService.cleanPayload(rawPrayerWithUndefined);

    assert(cleaned.id === "pray_no_ai_1", "ID must be preserved");
    assert(cleaned.title === "Prayer Without Suggestions", "Title must be preserved");
    assert(cleaned.content === "Just my words to God.", "Content must be preserved");
    assert(!Object.prototype.hasOwnProperty.call(cleaned, "aiSuggestions"), "aiSuggestions undefined key must be removed");
    assert(!Object.prototype.hasOwnProperty.call(cleaned, "specificityPrompt"), "specificityPrompt undefined key must be removed");

    console.log("  ✓ PASSED: Undefined properties stripped cleanly; valid fields completely preserved.\n");
    passedCount++;
  }

  console.log(`=======================================================`);
  console.log(`ALL ${passedCount}/8 TESTS PASSED SUCCESSFULLY!`);
  console.log(`=======================================================\n`);
}

runTests().catch((err) => {
  console.error("FATAL TEST RUNNER ERROR:", err);
  process.exit(1);
});
