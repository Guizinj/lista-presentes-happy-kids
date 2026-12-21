const DATABASE = "happy-kids-item-drafts";
const VERSION = 1;
const uuid = /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
let connection;

function openDatabase() {
  if (connection) return connection;
  connection = new Promise((resolve, reject) => {
    let blocked = false;
    const request = indexedDB.open(DATABASE, VERSION);
    request.onupgradeneeded = () => {
      for (const name of ["entries", "images"]) {
        if (!request.result.objectStoreNames.contains(name)) {
          request.result.createObjectStore(name, { keyPath: "key" });
        }
      }
    };
    request.onerror = () => reject(request.error);
    request.onblocked = () => {
      blocked = true;
      reject(new Error("Feche outras abas do site para liberar o rascunho."));
    };
    request.onsuccess = () => {
      const database = request.result;
      if (blocked) { database.close(); return; }
      database.onversionchange = () => { database.close(); connection = null; };
      resolve(database);
    };
  }).catch((error) => { connection = null; throw error; });
  return connection;
}

function complete(transaction) {
  return new Promise((resolve, reject) => {
    transaction.oncomplete = resolve;
    transaction.onabort = () => reject(transaction.error || new Error("O rascunho não pôde ser guardado."));
    transaction.onerror = () => {};
  });
}

export function createItemDraftStore(userId, listId, onState = () => {}) {
  const range = () => IDBKeyRange.bound([userId, listId, ""], [userId, listId, "\uffff"]);
  const keyFor = (id) => [userId, listId, id];
  let tail = Promise.resolve();
  let revision = 0;
  let state = { phase: "idle", error: null };

  function report(phase, error = null) {
    state = { phase, error };
    onState(state);
  }

  async function write(entries) {
    const database = await openDatabase();
    const transaction = database.transaction(["entries", "images"], "readwrite");
    const done = complete(transaction);
    const records = transaction.objectStore("entries");
    const images = transaction.objectStore("images");
    const retained = new Set(entries.map((entry) => entry.id));
    let failure = null;
    try {
      const existing = records.getAllKeys(range());
      existing.onsuccess = () => {
        for (const key of existing.result) {
          if (!retained.has(key[2])) { records.delete(key); images.delete(key); }
        }
      };
      for (const [position, entry] of entries.entries()) {
        const { file, ...metadata } = entry;
        const key = keyFor(entry.id);
        records.put({ ...metadata, position, key });
        const photo = images.getKey(key);
        photo.onsuccess = () => {
          try { if (!photo.result) images.put({ key, file }); }
          catch (error) { failure = error; transaction.abort(); }
        };
      }
    } catch (error) {
      transaction.abort();
      await done.catch(() => {});
      throw error;
    }
    try { await done; } catch (error) { throw failure || error; }
  }

  function save(entries) {
    const snapshot = entries.map((entry) => ({ ...entry, attempt: entry.attempt ? structuredClone(entry.attempt) : null }));
    const currentRevision = ++revision;
    report("pending");
    tail = tail.then(() => write(snapshot)).then(() => {
      if (currentRevision === revision) report("saved");
    }, (error) => {
      if (currentRevision === revision) report("error", error);
    });
    return tail;
  }

  return {
    save,
    getState: () => state,
    async flush() {
      await tail;
      if (state.phase === "error") throw state.error;
    },
    async load() {
      await tail;
      const database = await openDatabase();
      const transaction = database.transaction(["entries", "images"], "readonly");
      const done = complete(transaction);
      const records = transaction.objectStore("entries").getAll(range());
      const images = transaction.objectStore("images").getAll(range());
      await done;
      const photos = new Map(images.result.map((photo) => [photo.key[2], photo.file]));
      let invalidCount = 0;
      const entries = records.result.sort((first, second) => first.position - second.position).flatMap((entry) => {
        const file = photos.get(entry.id);
        if (!uuid.test(entry.id) || !(file instanceof Blob) || file.size > 10 * 1024 * 1024 ||
            !["image/jpeg", "image/png", "image/webp"].includes(file.type) ||
            typeof entry.title !== "string" || typeof entry.price !== "string") {
          invalidCount += 1;
          return [];
        }
        const { key, position, ...metadata } = entry;
        const image = metadata.attempt?.image;
        if (image && (typeof image.path !== "string" || !image.path.startsWith(`gift-lists/${listId}/`) ||
            !/^https?:\/\//.test(image.publicUrl || ""))) metadata.attempt = null;
        return [{ ...metadata, file: new File([file], metadata.originalName || "foto.jpg", { type: file.type }) }];
      });
      return { entries, invalidCount };
    },
  };
}
