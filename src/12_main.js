  // --- Bootstrap, SPA Route Watcher & Auto-Resume ---
  function shouldMountOnPage() {
    const p = window.location.pathname || "";
    return /\/my\/creator-center\/(?:upload|publish-manage)/i.test(p) || /\/my\/models\//i.test(p);
  }

  function hookHistoryRouteChanges(onChange) {
    const origPush = window.history.pushState;
    const origReplace = window.history.replaceState;
    if (typeof origPush === "function") {
      window.history.pushState = function (...args) {
        const ret = origPush.apply(this, args);
        setTimeout(onChange, 120);
        return ret;
      };
    }
    if (typeof origReplace === "function") {
      window.history.replaceState = function (...args) {
        const ret = origReplace.apply(this, args);
        setTimeout(onChange, 120);
        return ret;
      };
    }
    window.addEventListener("popstate", () => setTimeout(onChange, 120));
  }

  function bootMuaV4() {
    if (!shouldMountOnPage()) return;
    mountUI();
    updateStepPill();
    hookHistoryRouteChanges(() => {
      updateStepPill();
      reclampPanelIfPositioned(uiState && uiState.root);
    });
    setInterval(updateStepPill, 2000);
    refreshStudioPane(true);
    setTimeout(() => {
      resumePipelineIfActive(appendLog).catch((e) => appendLog(`Resume error: ${e.message}`));
    }, 800);
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", bootMuaV4, { once: true });
  } else {
    bootMuaV4();
  }
