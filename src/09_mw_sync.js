  // --- MakerWorld Publish Manager <-> Studio Reconciliation & Manual Publish Watch ---
  const MW_SYNC_TABS = ["draft", "succeeded", "verifying", "scheduled", "failed"];
  const MW_PUBLISHED_TABS = ["succeeded", "verifying", "scheduled"];
  const MW_SYNC_PAGE_SIZE = 50;
  const MW_SYNC_MAX_PAGES = 20;
  let mwSyncInFlight = false;
  let manualPubHooked = false;

  function getMakerWorldLocale() {
    const match = /^\/([^/]+)\/my\//i.exec(String(window.location.pathname || ""));
    return match && match[1] ? match[1] : "en";
  }

  function getNextBuildId() {
    try {
      const node = document.getElementById("__NEXT_DATA__");
      if (!node || !node.textContent) return "";
      const parsed = JSON.parse(node.textContent);
      return parsed && typeof parsed.buildId === "string" ? parsed.buildId : "";
    } catch {
      return "";
    }
  }

  function extractPagePropsFromHtml(html) {
    const re = /<script[^>]*id=["']__NEXT_DATA__["'][^>]*>([\s\S]*?)<\/script>/i;
    const hit = re.exec(String(html || ""));
    if (!hit) return null;
    try {
      const parsed = JSON.parse(hit[1]);
      return parsed && parsed.props && parsed.props.pageProps ? parsed.props.pageProps : null;
    } catch {
      return null;
    }
  }

  function buildPublishManageQuery(tab, page, size) {
    const params = [];
    if (tab && tab !== "succeeded") params.push(`tab=${encodeURIComponent(tab)}`);
    params.push(`page=${Number(page) || 1}`);
    params.push(`size=${Number(size) || MW_SYNC_PAGE_SIZE}`);
    return `?${params.join("&")}`;
  }

  function isValidPublishManageProps(props) {
    return Boolean(props && props.counts && typeof props.counts === "object" &&
      Array.isArray(props.items));
  }

  async function fetchPublishManagePage(tab, page = 1, size = MW_SYNC_PAGE_SIZE) {
    const locale = getMakerWorldLocale();
    const qs = buildPublishManageQuery(tab, page, size);
    const buildId = getNextBuildId();
    if (buildId) {
      const dataUrl = `/_next/data/${encodeURIComponent(buildId)}` +
        `/${encodeURIComponent(locale)}/my/creator-center/publish-manage.json${qs}`;
      try {
        const res = await fetch(dataUrl, { credentials: "include" });
        if (res.ok) {
          const json = await res.json();
          if (json && isValidPublishManageProps(json.pageProps)) return json.pageProps;
        }
      } catch {}
    }
    const htmlUrl = `/${encodeURIComponent(locale)}/my/creator-center/publish-manage${qs}`;
    const htmlRes = await fetch(htmlUrl, { credentials: "include" });
    if (!htmlRes.ok) throw new Error(`Publish Manager HTTP ${htmlRes.status}`);
    const props = extractPagePropsFromHtml(await htmlRes.text());
    if (!isValidPublishManageProps(props)) {
      throw new Error("MakerWorld Publish Manager data unavailable");
    }
    return props;
  }

  function hasValidCountsObject(counts) {
    for (const tab of MW_SYNC_TABS) {
      const val = Number(counts[tab]);
      if (!Number.isFinite(val) || val < 0) return false;
    }
    return true;
  }

  async function fetchAllItemsForTab(tab, expectedCount, firstProps) {
    if (expectedCount <= 0) return { items: [], complete: true };
    const byKey = new Map();
    const addBatch = (arr) => {
      for (const it of Array.isArray(arr) ? arr : []) {
        if (!it || typeof it !== "object") continue;
        const key = String(it.draftId || it.designId || "");
        if (key && !byKey.has(key)) byKey.set(key, it);
      }
    };
    let page = 1;
    let curProps = firstProps || await fetchPublishManagePage(tab, 1, MW_SYNC_PAGE_SIZE);
    addBatch(curProps.items);
    while (byKey.size < expectedCount && page < MW_SYNC_MAX_PAGES) {
      if (!Array.isArray(curProps.items) || !curProps.items.length) break;
      page += 1;
      curProps = await fetchPublishManagePage(tab, page, MW_SYNC_PAGE_SIZE);
      const prevSize = byKey.size;
      addBatch(curProps.items);
      if (byKey.size === prevSize) break;
    }
    const items = [...byKey.values()];
    return { items, complete: items.length >= expectedCount };
  }

  function indexSnapshotTab(tab, items, draftIds, publishedMap, failedMap) {
    for (const it of items) {
      const did = String(it.draftId || "").trim();
      if (!did) continue;
      if (tab === "draft") {
        draftIds.add(did);
      } else if (MW_PUBLISHED_TABS.includes(tab)) {
        const designId = it.designId ? String(it.designId).trim() : "";
        publishedMap.set(did, { tab, designId, title: String(it.title || "") });
      } else if (tab === "failed") {
        failedMap.set(did, { desc: String(it.resultDesc || "MakerWorld publish failed") });
      }
    }
  }

  async function fetchMakerWorldPublishSnapshot() {
    const firstDraft = await fetchPublishManagePage("draft", 1, MW_SYNC_PAGE_SIZE);
    const counts = firstDraft.counts;
    if (!hasValidCountsObject(counts)) {
      throw new Error("MakerWorld Publish Manager counts incomplete");
    }
    const draftIds = new Set();
    const publishedMap = new Map();
    const failedMap = new Map();
    let allTabsComplete = true;
    for (const tab of MW_SYNC_TABS) {
      const expected = Number(counts[tab]) || 0;
      const reuse = tab === "draft" ? firstDraft : null;
      const res = await fetchAllItemsForTab(tab, expected, reuse);
      if (!res.complete) allTabsComplete = false;
      indexSnapshotTab(tab, res.items, draftIds, publishedMap, failedMap);
    }
    return { counts, draftIds, publishedMap, failedMap, allTabsComplete };
  }

  async function reconcileOneStudioDraft(draft, snap, locale, logFn) {
    const slug = String(draft && draft.slug ? draft.slug : "").trim();
    const did = String(draft && draft.mw_draft_id ? draft.mw_draft_id : "").trim();
    if (!slug || !did) return "skip";
    if (snap.publishedMap.has(did)) {
      const info = snap.publishedMap.get(did);
      const url = info.designId
        ? `https://makerworld.com/${locale}/models/${info.designId}`
        : String(draft.mw_url || "");
      await reportStudioMwStatus(slug, { status: "PUBLISHED", draft_id: did, url });
      if (logFn) logFn(`Sync MW: '${slug}' -> PUBLISHED (${info.tab}).`);
      return "published";
    }
    if (snap.draftIds.has(did)) return "kept";
    if (snap.failedMap.has(did)) {
      const info = snap.failedMap.get(did);
      await reportStudioMwStatus(slug, { status: "FAILED", draft_id: did, error: info.desc });
      if (logFn) logFn(`Sync MW: '${slug}' -> FAILED.`);
      return "failed";
    }
    if (snap.allTabsComplete) {
      await resetStudioMwStatus(slug);
      if (logFn) logFn(`Sync MW: '${slug}' draft #${did} deleted on MW -> Re-queued.`);
      return "reset";
    }
    return "skip";
  }

  async function syncStudioDraftsWithMakerWorld(logFn, opts = {}) {
    if (mwSyncInFlight || isPipelineRunning()) return null;
    mwSyncInFlight = true;
    try {
      const q = await fetchStudioQueue();
      const drafts = Array.isArray(q && q.drafts) ? q.drafts : [];
      if (!drafts.length) {
        if (opts.verbose && logFn) logFn("Sync MW: no Studio drafts to reconcile.");
        return { checked: 0, published: 0, reset: 0, failed: 0 };
      }
      const snap = await fetchMakerWorldPublishSnapshot();
      const locale = getMakerWorldLocale();
      const tally = { checked: drafts.length, published: 0, reset: 0, failed: 0 };
      for (const draft of drafts) {
        const outcome = await reconcileOneStudioDraft(draft, snap, locale, logFn);
        if (outcome === "published" || outcome === "reset" || outcome === "failed") {
          tally[outcome] += 1;
        }
      }
      const changed = tally.published + tally.reset + tally.failed;
      if (logFn && (changed > 0 || opts.verbose)) {
        logFn(
          `Sync MW: checked ${tally.checked} | pub ${tally.published} | ` +
          `re-queued ${tally.reset} | failed ${tally.failed}`
        );
      }
      return tally;
    } catch (err) {
      if (opts.verbose && logFn) logFn(`Sync MW error: ${err.message}`);
      return null;
    } finally {
      mwSyncInFlight = false;
    }
  }

  async function watchManualPublishForDraft(draftId, logFn) {
    const did = String(draftId || "").trim();
    if (!did) return;
    const q = await fetchStudioQueue();
    const drafts = Array.isArray(q && q.drafts) ? q.drafts : [];
    const match = drafts.find((d) => String(d.mw_draft_id || "") === did);
    if (!match || !match.slug) return;
    const confirmed = await waitUntil(
      () => getRouteStage(window.location.pathname) !== "step4_publish" ||
        pageContainsText(/published|submitted|under review/i),
      { timeoutMs: 45000, intervalMs: 400, optional: true }
    );
    if (!confirmed) return;
    await sleep(600);
    const tally = await syncStudioDraftsWithMakerWorld(logFn, { verbose: false });
    if (!tally || !tally.published) {
      await reportStudioMwStatus(match.slug, { status: "PUBLISHED", draft_id: did });
      if (logFn) logFn(`Detected manual Publish for '${match.slug}'.`);
    }
    if (typeof refreshStudioPane === "function") await refreshStudioPane(false);
  }

  function installManualPublishObserver(logFn) {
    if (manualPubHooked) return;
    manualPubHooked = true;
    document.addEventListener("click", (ev) => {
      if (isPipelineRunning() || getRouteStage() !== "step4_publish") return;
      const target = ev.target && ev.target.closest
        ? ev.target.closest('button, [role="button"]')
        : null;
      if (!target || isOwnUi(target)) return;
      const label = (target.innerText || target.textContent || "").trim();
      if (!/^\s*publish\s*$/i.test(label)) return;
      const draftId = extractDraftIdFromUrl();
      if (!draftId) return;
      watchManualPublishForDraft(draftId, logFn).catch(() => {});
    }, true);
  }
