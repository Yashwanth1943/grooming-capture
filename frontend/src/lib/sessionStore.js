const DB_NAME = "grooming-capture";
const DB_VERSION = 3;
const STORE_NAME = "sessions";
const DEFAULTS_STORE_NAME = "defaults";
const DEFAULT_CONFIG_KEY = "instructor-template";
const LEGACY_STORE_NAME = "photos";

function assertIndexedDB() {
  if (typeof indexedDB === "undefined") {
    throw new Error("IndexedDB is not supported in this browser.");
  }
}

function openDatabase() {
  assertIndexedDB();

  return new Promise((resolve, reject) => {
    const request = indexedDB.open(DB_NAME, DB_VERSION);

    request.onupgradeneeded = (event) => {
      const db = request.result;
      const transaction = request.transaction;

      let sessionsStore;
      if (!db.objectStoreNames.contains(STORE_NAME)) {
        sessionsStore = db.createObjectStore(STORE_NAME, { keyPath: "id" });
        sessionsStore.createIndex("createdAt", "createdAt", { unique: false });
      } else {
        sessionsStore = transaction.objectStore(STORE_NAME);
        if (!sessionsStore.indexNames.contains("createdAt")) {
          sessionsStore.createIndex("createdAt", "createdAt", { unique: false });
        }
      }

      if (!db.objectStoreNames.contains(DEFAULTS_STORE_NAME)) {
        db.createObjectStore(DEFAULTS_STORE_NAME, { keyPath: "key" });
      }

      // Migrate any legacy v1 records from "photos" store if present
      if (event.oldVersion < 2 && db.objectStoreNames.contains(LEGACY_STORE_NAME)) {
        const legacyStore = transaction.objectStore(LEGACY_STORE_NAME);
        const getAllReq = legacyStore.getAll();
        getAllReq.onsuccess = () => {
          const legacyItems = getAllReq.result || [];
          for (const item of legacyItems) {
            if (!item || !item.id) continue;
            const blob = item.imageBlob || item.image;
            if (!(blob instanceof Blob)) continue;
            sessionsStore.put({
              id: item.id,
              heading: item.heading || "GROOMING SESSION",
              instructors: Array.isArray(item.instructors) ? item.instructors : [],
              imageBlob: blob,
              createdAt: item.createdAt || item.capturedAt || new Date().toISOString(),
              mimeType: item.mimeType || blob.type || "image/jpeg",
              width: Number(item.width) || 0,
              height: Number(item.height) || 0,
            });
          }
        };
      }
    };

    request.onsuccess = () => resolve(request.result);
    request.onerror = () =>
      reject(request.error || new Error("Could not open local IndexedDB storage."));
  });
}

async function runTransaction(mode, operation, storeName = STORE_NAME) {
  const db = await openDatabase();
  return new Promise((resolve, reject) => {
    let resultValue;
    const transaction = db.transaction(storeName, mode);
    const store = transaction.objectStore(storeName);

    let request;
    try {
      request = operation(store);
    } catch (err) {
      db.close();
      reject(err);
      return;
    }

    request.onsuccess = () => {
      resultValue = request.result;
    };
    request.onerror = () => {
      reject(request.error || new Error("Local storage operation failed."));
    };
    transaction.oncomplete = () => {
      db.close();
      resolve(resultValue);
    };
    transaction.onerror = () => {
      db.close();
      const err = transaction.error;
      if (err && err.name === "QuotaExceededError") {
        reject(
          new Error(
            "Browser storage quota exceeded. Delete older photos from the library or free up disk space."
          )
        );
        return;
      }
      reject(err || new Error("Local storage transaction failed."));
    };
    transaction.onabort = () => {
      db.close();
      const err = transaction.error;
      if (err && err.name === "QuotaExceededError") {
        reject(
          new Error(
            "Browser storage quota exceeded. Delete older photos from the library or free up disk space."
          )
        );
        return;
      }
      reject(err || new Error("Local storage transaction aborted."));
    };
  });
}

/**
 * Initializes IndexedDB and requests persistent storage when supported.
 */
export async function initializeDatabase() {
  const db = await openDatabase();
  db.close();

  let persisted = false;
  if (typeof navigator !== "undefined" && navigator.storage?.persist) {
    try {
      persisted = await navigator.storage.persisted();
      if (!persisted) {
        persisted = await navigator.storage.persist();
      }
    } catch {
      persisted = false;
    }
  }

  return { ready: true, persisted };
}

/**
 * Saves a captured grooming session with its JPEG Blob to IndexedDB.
 */
export async function saveSession(session) {
  if (!session || !(session.imageBlob instanceof Blob)) {
    throw new Error("Invalid session payload: imageBlob must be a Blob.");
  }

  const record = {
    id: session.id || crypto.randomUUID(),
    heading: (session.heading || "GROOMING SESSION").trim() || "GROOMING SESSION",
    instructors: Array.isArray(session.instructors)
      ? session.instructors
          .map((item) => ({
            name: String(item?.name || "").trim(),
            instructorId: String(item?.instructorId || "").trim(),
          }))
          .filter((item) => item.name || item.instructorId)
      : [],
    imageBlob: session.imageBlob,
    createdAt: session.createdAt || new Date().toISOString(),
    mimeType: session.mimeType || session.imageBlob.type || "image/jpeg",
    width: Number(session.width) || 0,
    height: Number(session.height) || 0,
  };

  try {
    await runTransaction("readwrite", (store) => store.put(record));
    return record;
  } catch (err) {
    if (err?.name === "QuotaExceededError") {
      throw new Error(
        "Browser storage quota exceeded. Delete older photos from the library or free up disk space."
      );
    }
    throw err;
  }
}

/**
 * Returns all saved sessions sorted newest first.
 */
export async function getSessions() {
  const items = await runTransaction("readonly", (store) =>
    store.index("createdAt").getAll()
  );
  return (items || []).sort(
    (a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime()
  );
}

/**
 * Retrieves a single session by ID.
 */
export async function getSessionById(id) {
  if (!id) return null;
  const item = await runTransaction("readonly", (store) => store.get(id));
  return item || null;
}

/**
 * Deletes a session by ID.
 */
export async function deleteSession(id) {
  if (!id) return;
  await runTransaction("readwrite", (store) => store.delete(id));
}

/**
 * Saves default instructor names, IDs, and customized label/arrow layout template.
 */
export async function saveDefaultConfig(config) {
  const record = {
    key: DEFAULT_CONFIG_KEY,
    heading: String(config?.heading || "GROOMING SESSION").trim() || "GROOMING SESSION",
    instructors: Array.isArray(config?.instructors)
      ? config.instructors.map((item, idx) => ({
          uid: item?.uid || `inst-${idx + 1}`,
          name: String(item?.name || ""),
          instructorId: String(item?.instructorId || ""),
        }))
      : [],
    layoutTemplate: Array.isArray(config?.layoutTemplate) ? config.layoutTemplate : [],
    updatedAt: new Date().toISOString(),
  };

  await runTransaction("readwrite", (store) => store.put(record), DEFAULTS_STORE_NAME);
  return record;
}

/**
 * Loads saved default instructor configuration and layout template if present.
 */
export async function getDefaultConfig() {
  try {
    const item = await runTransaction(
      "readonly",
      (store) => store.get(DEFAULT_CONFIG_KEY),
      DEFAULTS_STORE_NAME
    );
    return item || null;
  } catch {
    return null;
  }
}

/**
 * Returns the 7 starter instructors used only on first installation.
 */
export function createStarterInstructors() {
  return Array.from({ length: 7 }, (_, i) => ({
    uid: `inst-${i + 1}`,
    name: `Instructor ${i + 1}`,
    instructorId: `INS00${i + 1}`,
  }));
}

/**
 * Loads saved default instructor configuration if present, or null.
 */
export async function getDefaultInstructors() {
  return getDefaultConfig();
}

/**
 * Saves the default instructor list to IndexedDB while preserving any
 * previously saved layoutTemplate and heading.
 */
export async function saveDefaultInstructors(instructors, headingOverride) {
  const existing = await getDefaultConfig();
  return saveDefaultConfig({
    heading:
      headingOverride !== undefined
        ? headingOverride
        : existing?.heading || "GROOMING SESSION",
    instructors,
    layoutTemplate: existing?.layoutTemplate || [],
  });
}

/**
 * Updates the persisted default instructor list in IndexedDB.
 */
export async function updateDefaultInstructors(instructors, headingOverride) {
  return saveDefaultInstructors(instructors, headingOverride);
}

/**
 * Checks IndexedDB for saved default instructors; only initializes starter
 * instructors on first installation when no saved configuration exists.
 */
export async function initializeDefaultInstructors() {
  const existing = await getDefaultConfig();
  if (existing && Array.isArray(existing.instructors)) {
    return existing;
  }

  return saveDefaultConfig({
    heading: "GROOMING SESSION",
    instructors: createStarterInstructors(),
    layoutTemplate: [],
  });
}

/**
 * Returns browser storage estimate and persistence status.
 */
export async function getStorageEstimate() {
  if (typeof navigator === "undefined" || !navigator.storage?.estimate) {
    return { supported: false, usage: 0, quota: 0, persisted: false };
  }

  try {
    const [estimate, persisted] = await Promise.all([
      navigator.storage.estimate(),
      navigator.storage.persisted ? navigator.storage.persisted() : Promise.resolve(false),
    ]);
    return {
      supported: true,
      usage: estimate.usage || 0,
      quota: estimate.quota || 0,
      persisted: Boolean(persisted),
    };
  } catch {
    return { supported: false, usage: 0, quota: 0, persisted: false };
  }
}
