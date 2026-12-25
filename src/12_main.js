  // --- Bootstrap, SPA Route Watcher & Auto-Resume ---
  function shouldMountOnPage() {
    const p = window.location.pathname || "";
    return /\/my\/creator-center\/(?:upload|publish-manage)/i.test(p) || /\/my\/models\//i.test(p);
  }

  function patchHistoryObj(hist, onChange) {
    if (!hist) return;
    try {
      const origPush = hist.pushState;
      const origReplace = hist.replaceState;
      if (typeof origPush === "function") {
        hist.pushState = function (...args) {
          const ret = origPush.apply(this, args);
          setTimeout(onChange, 120);
          return ret;
        };
      }
      if (typeof origReplace === "function") {
        hist.replaceState = function (...args) {
          const ret = origReplace.apply(this, args);
          setTimeout(onChange, 120);
          return ret;
        };
      }
    } catch {}
  }

  function hookHistoryRouteChanges(onChange) {
    patchHistoryObj(window.history, onChange);
    try {
      if (
        typeof unsafeWindow !== "undefined" &&
        unsafeWindow &&
        unsafeWindow.history &&
        unsafeWindow.history !== window.history
      ) {
        patchHistoryObj(unsafeWindow.history, onChange);
      }
    } catch {}
    window.addEventListener("popstate", () => setTimeout(onChange, 120));
  }

  let studioPollInFlight = false;

  async function pollStudioWatch() {
    if (studioPollInFlight || isPipelineRunning()) return;
    studioPollInFlight = true;
    try {
      const snap = await refreshStudioPane(false);
      if (!snap || !isAutoDrainArmed() || isPipelineRunning()) return;
      const cur = loadPipeline();
      if (cur && cur.active) return;
      const first = snap.queue && Array.isArray(snap.queue.ready) ? snap.queue.ready[0] : null;
      if (first && first.slug) {
        appendLog(`Auto-Drain detected READY '${first.slug}' — starting upload...`);
        await startStudioItem(first.slug, getStoredFinalAction(), true, appendLog);
      }
    } finally {
      studioPollInFlight = false;
    }
  }

  function runBackgroundMwSync() {
    syncStudioDraftsWithMakerWorld(appendLog, { verbose: false })
      .then((tally) => {
        if (tally && tally.published + tally.reset + tally.failed > 0) {
          refreshStudioPane(false);
        }
      })
      .catch(() => {});
  }

  function bootMuaV4() {
    if (!shouldMountOnPage()) return;
    mountUI();
    updateStepPill();
    updateAutoDrainButton();
    installManualPublishObserver(appendLog);
    hookHistoryRouteChanges(() => {
      updateStepPill();
      reclampPanelIfPositioned(uiState && uiState.root);
      if (getRouteStage() === "publish_manage") runBackgroundMwSync();
    });
    setInterval(updateStepPill, 2000);
    setInterval(() => {
      pollStudioWatch().catch(() => {});
    }, STUDIO_POLL_MS);
    refreshStudioPane(true).then(() => runBackgroundMwSync());
    setTimeout(() => {
      resumePipelineIfActive(appendLog).catch((e) => appendLog(`Resume error: ${e.message}`));
    }, 800);
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", bootMuaV4, { once: true });
  } else {
    bootMuaV4();
  }
