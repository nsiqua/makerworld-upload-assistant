  // --- Persistent Cross-Step Pipeline Runner (Studio Bridge & Local Folder) ---
  let pipelineRunning = false;
  let pipelineAborted = false;
  let cachedPayload = null;
  let cachedSlug = "";

  function loadPipeline() {
    const raw = gmGet(STORE_KEYS.pipeline, "");
    if (!raw) return null;
    if (typeof raw === "object") return raw;
    try {
      const parsed = JSON.parse(String(raw));
      return parsed && typeof parsed === "object" ? parsed : null;
    } catch {
      return null;
    }
  }

  function savePipeline(state) {
    if (!state) {
      gmSet(STORE_KEYS.pipeline, "");
      return;
    }
    gmSet(STORE_KEYS.pipeline, JSON.stringify(state));
  }

  function clearPipeline() {
    cachedPayload = null;
    cachedSlug = "";
    savePipeline(null);
  }

  function isPipelineRunning() {
    return pipelineRunning;
  }

  function isAutoDrainArmed() {
    return Boolean(gmGet(STORE_KEYS.autoDrain, false));
  }

  function setAutoDrainArmed(on) {
    gmSet(STORE_KEYS.autoDrain, Boolean(on));
    if (typeof updateAutoDrainButton === "function") updateAutoDrainButton();
  }

  function stopPipeline(logFn) {
    pipelineAborted = true;
    setAutoDrainArmed(false);
    const cur = loadPipeline();
    if (cur) {
      savePipeline({ ...cur, active: false, autoDrain: false });
    }
    if (logFn) logFn("Pipeline & Auto-Drain stopped.");
  }

  function getStoredFinalAction() {
    return gmGet(STORE_KEYS.finalAction, "draft") === "publish" ? "publish" : "draft";
  }

  function makeStepCtx(state, logFn) {
    return {
      draftId: state.draftId || "",
      finalAction: state.finalAction === "publish" ? "publish" : "draft",
      log: logFn,
      isAborted: () => pipelineAborted,
      report: (patch) => {
        if (state.source !== "studio" || !state.slug) return null;
        return reportStudioMwStatus(state.slug, patch);
      }
    };
  }

  async function resolveActivePayload(state, stage, logFn) {
    if (cachedPayload && cachedSlug === state.slug && cachedPayload.source === state.source) {
      return cachedPayload;
    }
    if (state.source === "studio") {
      if (logFn) logFn(`Fetching Studio bundle for '${state.slug}' (${stage})...`);
      const payload = await fetchStudioPayload(state.slug, { stage });
      cachedPayload = payload;
      cachedSlug = state.slug;
      return payload;
    }
    const handle = await loadDirHandle();
    if (!handle) throw new Error("No Upload folder linked.");
    const scanned = await scanUploadDirectory(handle, false);
    const payload = buildPayloadFromFolder(scanned, loadBrief(), loadCatalog());
    cachedPayload = payload;
    cachedSlug = state.slug || payload.slug;
    return payload;
  }

  async function runStepsSequentially(state, payload, logFn) {
    let stage = getRouteStage();
    const ctx = makeStepCtx(state, logFn);
    if (stage === "step1_files") {
      const r1 = await runStep1Files(payload, ctx);
      state = { ...state, draftId: r1.draftId || state.draftId, draftUrl: r1.url };
      savePipeline(state);
      stage = getRouteStage();
    }
    if (stage === "step2_info") {
      const r2 = await runStep2Info(payload, makeStepCtx(state, logFn));
      state = { ...state, draftId: r2.draftId || state.draftId, draftUrl: r2.url };
      savePipeline(state);
      stage = getRouteStage();
    }
    if (stage === "step3_profiles") {
      const r3 = await runStep3Profiles(payload, makeStepCtx(state, logFn));
      state = { ...state, draftId: r3.draftId || state.draftId, draftUrl: r3.url };
      savePipeline(state);
      stage = getRouteStage();
    }
    if (stage === "step4_publish") {
      const r4 = await runStep4Publish(payload, makeStepCtx(state, logFn));
      return { state, result: r4 };
    }
    throw new Error(`Unexpected Creator Center route stage: ${stage}`);
  }

  async function finalizeCompletedUpload(state, result, logFn) {
    const finalStatus = result.finalAction === "publish" ? "PUBLISHED" : "DRAFT";
    if (state.source === "studio" && state.slug) {
      await reportStudioMwStatus(state.slug, {
        status: finalStatus,
        draft_id: result.draftId || state.draftId || "",
        url: result.url || window.location.href
      });
    }
    if (logFn) logFn(`Completed '${state.slug}' as ${finalStatus}.`);
    if ((state.autoDrain || isAutoDrainArmed()) && state.source === "studio") {
      const queue = await fetchStudioQueue();
      const next = queue && Array.isArray(queue.ready) ? queue.ready[0] : null;
      if (next && next.slug) {
        cachedPayload = null;
        cachedSlug = "";
        savePipeline({
          active: true, source: "studio", slug: next.slug,
          finalAction: state.finalAction, autoDrain: true, draftId: "", draftUrl: ""
        });
        if (logFn) logFn(`Auto-Drain advancing to '${next.slug}'...`);
        window.location.href = CREATOR_UPLOAD_NEW_URL;
        return;
      }
      clearPipeline();
      if (logFn) logFn("Auto-Drain: queue empty — watching Studio for new READY listings...");
      if (typeof refreshStudioPane === "function") await refreshStudioPane(false);
      return;
    }
    clearPipeline();
  }

  async function handlePipelineFailure(state, err, logFn) {
    const msg = err && err.message ? err.message : String(err);
    if (msg === "Aborted") {
      setAutoDrainArmed(false);
      savePipeline({ ...state, active: false, autoDrain: false });
      if (logFn) logFn("Pipeline aborted by user.");
      return;
    }
    if (msg === "PERMISSION_REQUIRED") {
      if (logFn) logFn("Folder permission needed; click Resume to continue.");
      return;
    }
    setAutoDrainArmed(false);
    savePipeline({ ...state, active: false, autoDrain: false, lastError: msg });
    if (state.source === "studio" && state.slug) {
      await reportStudioMwStatus(state.slug, {
        status: "FAILED",
        draft_id: state.draftId || "",
        url: window.location.href,
        error: msg
      });
    }
    if (logFn) logFn(`Error (Auto-Drain paused): ${msg}`);
  }

  async function runPipelineOnCurrentPage(opts = {}) {
    if (pipelineRunning) return;
    const state = opts.state || loadPipeline();
    if (!state || !state.active) return;
    const logFn = typeof opts.log === "function" ? opts.log : null;
    pipelineRunning = true;
    pipelineAborted = false;
    try {
      const stage = getRouteStage();
      if (stage === "other" || stage === "publish_manage") {
        throw new Error(`Open a Creator Center upload page first (stage: ${stage}).`);
      }
      const payload = opts.payload || await resolveActivePayload(state, stage, logFn);
      const { state: doneState, result } = await runStepsSequentially(state, payload, logFn);
      await finalizeCompletedUpload(doneState, result, logFn);
    } catch (err) {
      await handlePipelineFailure(state, err, logFn);
    } finally {
      pipelineRunning = false;
    }
  }

  async function startStudioItem(slug, finalAction, autoDrain, logFn) {
    if (!slug) throw new Error("Missing Studio slug.");
    const action = finalAction === "publish" ? "publish" : "draft";
    const state = {
      active: true, source: "studio", slug: String(slug),
      finalAction: action, autoDrain: Boolean(autoDrain), draftId: "", draftUrl: ""
    };
    cachedPayload = null;
    cachedSlug = "";
    savePipeline(state);
    if (/\/upload\/new\/?$/i.test(String(window.location.pathname || ""))) {
      await runPipelineOnCurrentPage({ state, log: logFn });
      return;
    }
    if (logFn) logFn(`Navigating to Creator Center Upload for '${slug}'...`);
    window.location.href = CREATOR_UPLOAD_NEW_URL;
  }

  async function startAutoDrain(finalAction, logFn) {
    setAutoDrainArmed(true);
    const queue = await fetchStudioQueue();
    const first = queue && Array.isArray(queue.ready) ? queue.ready[0] : null;
    if (!first || !first.slug) {
      if (logFn) logFn("Auto-Drain: ON — watching Studio every 15s for new READY listings...");
      return false;
    }
    await startStudioItem(first.slug, finalAction, true, logFn);
    return true;
  }

  async function toggleAutoDrain(finalAction, logFn) {
    if (isAutoDrainArmed()) {
      setAutoDrainArmed(false);
      const cur = loadPipeline();
      if (cur && cur.autoDrain) savePipeline({ ...cur, autoDrain: false });
      if (logFn) logFn("Auto-Drain paused.");
      return false;
    }
    return startAutoDrain(finalAction, logFn);
  }

  async function resumePipelineIfActive(logFn) {
    const state = loadPipeline();
    if (!state || !state.active) return false;
    const stage = getRouteStage();
    if (stage === "other" || stage === "publish_manage") return false;
    if (logFn) logFn(`Resuming '${state.slug}' on ${stage}...`);
    await runPipelineOnCurrentPage({ state, log: logFn });
    return true;
  }
