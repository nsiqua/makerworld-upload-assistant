  // --- Creator Center v3 Four-Step Automation Engine ---
  function guardAbort(ctx) {
    if (ctx && typeof ctx.isAborted === "function" && ctx.isAborted()) {
      throw new Error("Aborted");
    }
  }

  function logStep(ctx, msg) {
    if (ctx && typeof ctx.log === "function") ctx.log(msg);
  }

  function reportStatus(ctx, patch) {
    if (ctx && typeof ctx.report === "function") return ctx.report(patch);
    return null;
  }

  function buildStepResult(ctx) {
    const url = window.location.href;
    const draftId = extractDraftIdFromUrl(url) || (ctx && ctx.draftId) || "";
    const finalAction = (ctx && ctx.finalAction) === "publish" ? "publish" : "draft";
    return { draftId, url, finalAction };
  }

  const NEXT_BTN_RE = /^\s*next(?:\s*→)?\s*$/i;
  const SLICE_FAIL_RE = /slice failed|failed to slice|upload failed/i;

  function findStep1SliceError() {
    const roots = [];
    for (const alertEl of document.querySelectorAll('[role="alert"]')) {
      if (!isOwnUi(alertEl) && isVisible(alertEl)) roots.push(alertEl);
    }
    const anchor = findSmallestMatchingElement(/model files/i, document);
    let node = anchor;
    for (let d = 0; d < 4 && node && node !== document.body; d++) {
      node = node.parentElement;
    }
    if (node && node !== document.body && !isOwnUi(node)) roots.push(node);
    return findVisibleTextMatch(SLICE_FAIL_RE, roots);
  }

  function isStep1Sliced(file3mf) {
    if (!pageContainsText(/Sliced successfully/i)) return false;
    const name = file3mf && file3mf.name ? String(file3mf.name).trim() : "";
    return !name || pageContainsText(new RegExp(escapeRegExp(name), "i"));
  }

  async function clickNextAndWaitStage(targetStage, ctx, timeoutMs = 45000) {
    guardAbort(ctx);
    const nextBtn = await waitUntil(
      () => findButtonByText(NEXT_BTN_RE, document, { enabledOnly: true }),
      { timeoutMs: 15000, label: "Next button not enabled", isAborted: ctx && ctx.isAborted }
    );
    nextBtn.click();
    await waitUntil(
      () => getRouteStage(window.location.pathname) === targetStage,
      { timeoutMs, label: `Timed out waiting for ${targetStage}`, isAborted: ctx && ctx.isAborted }
    );
    await sleep(400);
  }

  async function runStep1Files(payload, ctx = {}) {
    guardAbort(ctx);
    const files = payload && payload.files ? payload.files : {};
    if (isStep1Sliced(files.file3mf) &&
      findButtonByText(NEXT_BTN_RE, document, { enabledOnly: true })) {
      logStep(ctx, "Step 1/4: File already sliced; advancing to Model Information...");
      await clickNextAndWaitStage("step2_info", ctx, 45000);
      return buildStepResult(ctx);
    }
    if (!files.file3mf || !files.file3mf.size) throw new Error("Step 1 missing .3mf file");
    await reportStatus(ctx, { status: "UPLOADING" });
    const kb = Math.round(files.file3mf.size / 1024);
    logStep(ctx, `Step 1/4: Injecting ${files.file3mf.name} (${kb} KB)...`);
    const input = await waitUntil(
      () => findStep1FileInput(),
      { timeoutMs: 15000, label: "Step 1 file input not found", isAborted: ctx.isAborted }
    );
    injectFilesToInput(input, [files.file3mf]);
    logStep(ctx, "Step 1/4: Waiting for MakerWorld slicing to finish...");
    let failHits = 0;
    await waitUntil(
      () => {
        const errTxt = findStep1SliceError();
        if (errTxt) {
          failHits += 1;
          if (failHits >= 2) throw new Error(`MakerWorld .3mf error: ${errTxt}`);
        } else {
          failHits = 0;
        }
        return Boolean(
          isStep1Sliced(files.file3mf) &&
          findButtonByText(NEXT_BTN_RE, document, { enabledOnly: true })
        );
      },
      { timeoutMs: 180000, intervalMs: 500, label: "Slicing timed out", isAborted: ctx.isAborted }
    );
    await sleep(400);
    logStep(ctx, "Step 1/4: Slicing finished; clicking Next...");
    await clickNextAndWaitStage("step2_info", ctx, 45000);
    const res = buildStepResult(ctx);
    logStep(ctx, `Step 1/4 complete (draftId=${res.draftId || "pending"}).`);
    return res;
  }

  function countRealPhotosNearLabel() {
    const anchor = findSmallestMatchingElement(/Real photos/i, document);
    if (!anchor) return 0;
    let node = anchor;
    for (let d = 0; d < 6 && node && node !== document.body; d++) {
      const txt = node.innerText || node.textContent || "";
      const capBadge = /\(\s*(\d+)\s*\/\s*16\s*\)/.exec(txt);
      if (capBadge) return Number(capBadge[1]);
      const badge = /\b(\d+)\s*\/\s*\d+\b/.exec(txt);
      if (badge) return Number(badge[1]);
      const imgs = node.querySelectorAll("img").length;
      if (imgs > 0) return imgs;
      node = node.parentElement;
    }
    return 0;
  }

  async function uploadCoverSlot(inputEl, file, label, ctx) {
    if (!file) return;
    if (!inputEl) throw new Error(`Missing file input for ${label}`);
    guardAbort(ctx);
    logStep(ctx, `Step 2/4: Uploading ${label}...`);
    injectFilesToInput(inputEl, [file]);
    await confirmCoverCropModal(10000, ctx.isAborted);
    await sleep(300);
  }

  async function uploadRealPhotosOrdered(inputEl, realMain, realOthers, ctx) {
    const others = Array.isArray(realOthers) ? realOthers.filter(Boolean) : [];
    if (!realMain && !others.length) return;
    if (!inputEl) throw new Error("Missing Real photos file input");
    if (realMain) {
      guardAbort(ctx);
      const before = countRealPhotosNearLabel();
      logStep(ctx, "Step 2/4: Uploading main real photo (slot #1)...");
      injectFilesToInput(inputEl, [realMain]);
      await waitUntil(
        () => countRealPhotosNearLabel() > before,
        { timeoutMs: 25000, intervalMs: 300, optional: true, isAborted: ctx.isAborted }
      );
      await sleep(350);
    }
    if (others.length) {
      guardAbort(ctx);
      const expected = countRealPhotosNearLabel() + others.length;
      logStep(ctx, `Step 2/4: Uploading ${others.length} additional real photos...`);
      injectFilesToInput(inputEl, others);
      await waitUntil(
        () => countRealPhotosNearLabel() >= expected,
        { timeoutMs: 45000, intervalMs: 400, optional: true, isAborted: ctx.isAborted }
      );
      await sleep(350);
    }
  }

  async function resolveTagObject(tagObj, ctx) {
    const plan = buildDoorbellTagPlan(tagObj);
    try {
      const verified = await verifyTags(plan, (done, total) => {
        logStep(ctx, `Verifying tags (${done}/${total})...`);
      });
      if (verified && Array.isArray(verified.recommended)) {
        return verified.recommended.slice(0, MAX_V3_TAGS);
      }
    } catch {}
    return (plan.fallback || []).slice(0, MAX_V3_TAGS);
  }

  async function resolveV3TagList(payload, ctx) {
    const raw = payload && payload.tags;
    if (Array.isArray(raw)) return raw.slice(0, MAX_V3_TAGS);
    if (!raw || typeof raw !== "object") return [];
    if (raw.tier_doorbell || raw.tier_theme || raw.tier_design) {
      return resolveTagObject(raw, ctx);
    }
    if (raw.tierPrimary || raw.tierSecondary || raw.tierTertiary) {
      return resolveTagObject({
        tier_doorbell: raw.tierPrimary || [],
        tier_theme: raw.tierSecondary || [],
        tier_design: raw.tierTertiary || [],
        fallback_top_10: raw.fallback || []
      }, ctx);
    }
    return dedupeStrings(raw.fallback || raw.fallback_top_10 || []).slice(0, MAX_V3_TAGS);
  }

  async function runStep2Info(payload, ctx = {}) {
    guardAbort(ctx);
    const files = payload && payload.files ? payload.files : {};
    const inputs = await waitUntil(
      () => {
        const found = findStep2FileInputs();
        return found.cover4x3 || found.cover3x4 || found.realPhotos ? found : null;
      },
      { timeoutMs: 15000, label: "Step 2 file inputs not found", isAborted: ctx.isAborted }
    );
    await uploadCoverSlot(inputs.cover4x3, files.cover1, "Web/App cover: 4:3", ctx);
    await uploadCoverSlot(inputs.cover3x4, files.cover2, "App prefers 3:4 cover", ctx);
    if (files.video && inputs.video) {
      logStep(ctx, "Step 2/4: Uploading model video...");
      injectFilesToInput(inputs.video, [files.video]);
      await sleep(500);
    }
    await uploadRealPhotosOrdered(inputs.realPhotos, files.realMain, files.realOthers, ctx);
    const title = String(payload.title || "").trim().slice(0, MAX_TITLE_LEN);
    if (title) {
      const titleInput = findControlNearLabel(/\*?\s*model name/i, "input", document, 5)
        || findVisibleInputByPlaceholder(/Give your model a good name/i, document);
      if (titleInput) setNativeInputValue(titleInput, title);
    }
    if (payload.category) await selectMuiCategory(payload.category, ctx.isAborted);
    if (payload.descriptionHtml) {
      const editorEl = await waitUntil(
        () => findScopedCKEditorEl(document),
        { timeoutMs: 8000, optional: true, isAborted: ctx.isAborted }
      );
      if (editorEl) setCKEditorHtml(document, payload.descriptionHtml);
    }
    const tags = await resolveV3TagList(payload, ctx);
    await injectV3Tags(tags, (m) => logStep(ctx, m), ctx.isAborted);
    await clickNextAndWaitStage("step3_profiles", ctx, 45000);
    return buildStepResult(ctx);
  }

  async function fillProfileDrawerImages(drawer, files, ctx) {
    const removeBtn = findButtonByText(/^\s*remove\s*$/i, drawer);
    if (removeBtn) {
      const beforeRem = drawer.querySelectorAll("img").length;
      logStep(ctx, "Step 3/4: Removing default drawer Cover image...");
      removeBtn.click();
      await waitUntil(
        () => drawer.querySelectorAll("img").length < beforeRem,
        { timeoutMs: 5000, intervalMs: 200, optional: true, isAborted: ctx.isAborted }
      );
      await sleep(250);
    }
    const others = Array.isArray(files.realOthers) ? files.realOthers.filter(Boolean) : [];
    if (!files.realMain && !others.length) return;
    const drawerInput = findDrawerFileInput(drawer);
    if (!drawerInput) throw new Error("Drawer profile images file input not found");
    if (files.realMain) {
      const beforeMain = drawer.querySelectorAll("img").length;
      logStep(ctx, "Step 3/4: Uploading main profile image...");
      injectFilesToInput(drawerInput, [files.realMain]);
      await waitUntil(
        () => drawer.querySelectorAll("img").length > beforeMain,
        { timeoutMs: 25000, intervalMs: 300, optional: true, isAborted: ctx.isAborted }
      );
      await sleep(300);
    }
    if (others.length) {
      const beforeOthers = drawer.querySelectorAll("img").length;
      logStep(ctx, `Step 3/4: Uploading ${others.length} extra profile image(s)...`);
      injectFilesToInput(drawerInput, others);
      await sleep(500);
      await waitUntil(
        () => drawer.querySelectorAll("img").length >= beforeOthers + others.length,
        { timeoutMs: 45000, intervalMs: 350, optional: true, isAborted: ctx.isAborted }
      );
    }
    await waitUntil(
      () => findButtonByText(/^\s*save\s*$/i, drawer, { enabledOnly: true }),
      {
        timeoutMs: 60000, intervalMs: 350,
        label: "Drawer Save not re-enabled", isAborted: ctx.isAborted
      }
    );
  }

  async function runStep3Profiles(payload, ctx = {}) {
    guardAbort(ctx);
    const files = payload && payload.files ? payload.files : {};
    const editBtn = await waitUntil(
      () => findButtonByText(/^\s*edit\s*$/i, document, { enabledOnly: true }),
      { timeoutMs: 15000, label: "Profile Edit button not found", isAborted: ctx.isAborted }
    );
    editBtn.click();
    const drawer = await waitUntil(
      () => findDrawerElement(),
      { timeoutMs: 10000, label: "Print profile drawer did not open", isAborted: ctx.isAborted }
    );
    const profileName = String(payload.profileName || "").trim().slice(0, MAX_PROFILE_NAME_LEN);
    if (profileName) {
      const nameInput = findControlNearLabel(/\*?\s*print profile name/i, "input", drawer, 5);
      if (nameInput) setNativeInputValue(nameInput, profileName);
    }
    await fillProfileDrawerImages(drawer, files, ctx);
    if (payload.profileDescriptionHtml) {
      setCKEditorHtml(drawer, payload.profileDescriptionHtml);
    }
    const saveBtn = await waitUntil(
      () => findButtonByText(/^\s*save\s*$/i, drawer, { enabledOnly: true }),
      { timeoutMs: 15000, label: "Drawer Save button not enabled", isAborted: ctx.isAborted }
    );
    saveBtn.click();
    await waitUntil(
      () => !findDrawerElement(),
      {
        timeoutMs: 15000, intervalMs: 250,
        label: "Profile drawer did not close", isAborted: ctx.isAborted
      }
    );
    await applyV3BomFilaments(payload.bomFilaments || [], (m) => logStep(ctx, m), ctx.isAborted);
    await clickNextAndWaitStage("step4_publish", ctx, 45000);
    return buildStepResult(ctx);
  }

  async function applyExclusiveProgram(pub, ctx) {
    const mode = pub.exclusiveProgram || "none";
    if (mode !== "full_exclusive" && mode !== "14d_exclusive") return;
    guardAbort(ctx);
    toggleMuiSwitchByLabel(/Join the Exclusive Model Program/i, true, document);
    const termsModal = await waitUntil(
      () => findDialogByText(/Check Terms before Joining/i),
      { timeoutMs: 4000, intervalMs: 200, optional: true, isAborted: ctx.isAborted }
    );
    if (termsModal) {
      const agreeBtn = findButtonByText(/Agree & Join/i, termsModal, { enabledOnly: true });
      if (agreeBtn) agreeBtn.click();
      await waitUntil(
        () => !isVisible(termsModal),
        { timeoutMs: 6000, intervalMs: 200, optional: true, isAborted: ctx.isAborted }
      );
    }
    await waitUntil(
      () => selectExclusiveProgramCard(mode, document),
      { timeoutMs: 5000, intervalMs: 200, optional: true, isAborted: ctx.isAborted }
    );
    await sleep(200);
  }

  async function applyCommunityAndSchedule(pub, ctx) {
    if (pub.linkCommunityPost && pub.communityPost) {
      toggleMuiSwitchByLabel(/Link a community post/i, true, document);
      const area = await waitUntil(
        () => findControlNearLabel(/Link a community post/i, "textarea", document, 6)
          || findVisibleInputByPlaceholder(
            /Share the story of this model/i, document, "textarea"
          ),
        { timeoutMs: 5000, intervalMs: 200, optional: true, isAborted: ctx.isAborted }
      );
      if (area) setNativeInputValue(area, String(pub.communityPost).slice(0, MAX_POST_LEN));
    }
    if (pub.publishTime === "schedule" && pub.scheduledAt) {
      selectRadioByLabel(/^Schedule publish/i, document);
      const dtInput = await waitUntil(
        () => findControlNearLabel(
          /Schedule publish/i, 'input[type="datetime-local"]', document, 6
        ) || document.querySelector('input[type="datetime-local"]'),
        { timeoutMs: 4000, intervalMs: 200, optional: true, isAborted: ctx.isAborted }
      );
      if (dtInput) setNativeInputValue(dtInput, pub.scheduledAt);
    } else {
      selectRadioByLabel(/^Publish now/i, document);
    }
  }

  async function executeFinalPublishAction(action, ctx) {
    guardAbort(ctx);
    if (action === "publish") {
      const pubBtn = await waitUntil(
        () => findButtonByText(/^\s*publish\s*$/i, document, { enabledOnly: true }),
        { timeoutMs: 15000, label: "Publish button not enabled", isAborted: ctx.isAborted }
      );
      pubBtn.click();
      await waitUntil(
        () => getRouteStage(window.location.pathname) !== "step4_publish" ||
          pageContainsText(/published|submitted|under review/i),
        { timeoutMs: 45000, intervalMs: 350, label: "Publish confirmation timed out",
          isAborted: ctx.isAborted }
      );
      return;
    }
    const saveBtn = await waitUntil(
      () => findButtonByText(/^\s*save(\s+draft)?\s*$/i, document, { enabledOnly: true }),
      { timeoutMs: 15000, label: "Save button not enabled", isAborted: ctx.isAborted }
    );
    saveBtn.click();
    await waitUntil(
      () => pageContainsText(/Saved successfully/i),
      { timeoutMs: 45000, intervalMs: 300, label: "Save confirmation timed out",
        isAborted: ctx.isAborted }
    );
  }

  async function runStep4Publish(payload, ctx = {}) {
    guardAbort(ctx);
    const pub = payload && payload.publishSettings ? payload.publishSettings : {};
    const finalAction = ctx.finalAction === "publish" ? "publish" : "draft";
    if (pub.uploadSource) {
      selectRadioByLabel(new RegExp(`^${escapeRegExp(pub.uploadSource)}\\b`, "i"), document);
    }
    if (pub.visibility) {
      selectRadioByLabel(new RegExp(`^${escapeRegExp(pub.visibility)}\\b`, "i"), document);
    }
    await applyExclusiveProgram(pub, ctx);
    await applyCommunityAndSchedule(pub, ctx);
    await sleep(250);
    logStep(ctx, `Step 4/4: Executing '${finalAction}'...`);
    await executeFinalPublishAction(finalAction, ctx);
    const res = buildStepResult(ctx);
    logStep(ctx, `Step 4/4 complete (${finalAction}).`);
    return res;
  }
