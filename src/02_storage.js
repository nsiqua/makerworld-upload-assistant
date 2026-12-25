  // --- Persistence (GM_* storage, localStorage, and IndexedDB for Directory Handle) ---
  function gmGet(key, fallback = null) {
    try {
      if (typeof GM_getValue === "function") {
        const val = GM_getValue(key, undefined);
        return val === undefined ? fallback : val;
      }
    } catch {}
    return lsGet(key, fallback);
  }

  function gmSet(key, value) {
    try {
      if (typeof GM_setValue === "function") {
        GM_setValue(key, value);
        return;
      }
    } catch {}
    lsSet(key, value);
  }

  function lsGet(key, fallback = null) {
    try {
      const raw = localStorage.getItem(key);
      if (raw === null) return fallback;
      return JSON.parse(raw);
    } catch {
      return fallback;
    }
  }

  function lsSet(key, value) {
    try {
      localStorage.setItem(key, JSON.stringify(value));
    } catch {}
  }

  function loadBrief() {
    const saved = lsGet(STATE_KEY, {});
    const merged = { ...DEFAULT_BRIEF, ...(saved && typeof saved === "object" ? saved : {}) };
    merged.tagTarget = Math.min(MAX_V3_TAGS, Math.max(1, Number(merged.tagTarget) || MAX_V3_TAGS));
    return merged;
  }

  function saveBrief(brief) {
    lsSet(STATE_KEY, brief);
  }

  function mergeDefaultCatalog(saved) {
    const valid = saved.filter((x) => x && typeof x === "object" && x.id);
    const byId = new Map(valid.map((x) => [x.id, x]));
    let changed = false;
    for (const def of DEFAULT_CATALOG) {
      if (!byId.has(def.id)) {
        saved.push({ ...def });
        changed = true;
        continue;
      }
      const cur = byId.get(def.id);
      if (!cur.species) {
        cur.species = def.species;
        changed = true;
      }
      if (!cur.aliases && def.aliases) {
        cur.aliases = def.aliases;
        changed = true;
      }
      if (!cur.sculptHighlights && def.sculptHighlights) {
        cur.sculptHighlights = def.sculptHighlights;
        changed = true;
      }
    }
    return changed;
  }

  function loadCatalog() {
    const saved = lsGet(CATALOG_KEY, null);
    if (Array.isArray(saved) && saved.length) {
      if (mergeDefaultCatalog(saved)) saveCatalog(saved);
      return saved;
    }
    const fresh = DEFAULT_CATALOG.map((x) => ({ ...x }));
    saveCatalog(fresh);
    return fresh;
  }

  function saveCatalog(catalog) {
    lsSet(CATALOG_KEY, catalog);
  }

  function loadCategories() {
    const saved = lsGet(CATS_KEY, null);
    if (Array.isArray(saved) && saved.length) return saved;
    return [...DEFAULT_CATEGORIES];
  }

  function saveCategories(cats) {
    lsSet(CATS_KEY, cats);
  }

  function loadCache() {
    const raw = lsGet(CACHE_KEY, {});
    if (!raw || typeof raw !== "object" || Array.isArray(raw)) return {};
    const now = Date.now();
    for (const k of Object.keys(raw)) {
      if (!raw[k] || now - raw[k].ts > CACHE_TTL_MS) delete raw[k];
    }
    return raw;
  }

  function saveCache(cache) {
    lsSet(CACHE_KEY, cache);
  }

  function openIDB() {
    return new Promise((resolve, reject) => {
      const req = indexedDB.open(IDB_NAME, 1);
      req.onupgradeneeded = () => {
        if (!req.result.objectStoreNames.contains(IDB_STORE)) {
          req.result.createObjectStore(IDB_STORE);
        }
      };
      req.onsuccess = () => resolve(req.result);
      req.onerror = () => reject(req.error);
    });
  }

  async function saveDirHandle(handle) {
    const db = await openIDB();
    return new Promise((resolve, reject) => {
      const tx = db.transaction(IDB_STORE, "readwrite");
      tx.objectStore(IDB_STORE).put(handle, "uploadDir");
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error);
    });
  }

  async function loadDirHandle() {
    try {
      const db = await openIDB();
      return await new Promise((resolve, reject) => {
        const tx = db.transaction(IDB_STORE, "readonly");
        const req = tx.objectStore(IDB_STORE).get("uploadDir");
        req.onsuccess = () => resolve(req.result || null);
        req.onerror = () => reject(req.error);
      });
    } catch {
      return null;
    }
  }
