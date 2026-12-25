  // --- Draggable 6-Tab UI Panel (Pure DOM APIs Only) ---
  const PANEL_EDGE_PAD = 8;
  const PANEL_TABS = [
    ["studio", "Studio Queue"],
    ["folder", "Folder"],
    ["catalog", "Catalog"],
    ["brief", "Brief"],
    ["tags", "Tags"],
    ["fill", "Fill"]
  ];
  let uiState = null;

  function makeEl(tag, cls, text) {
    const node = document.createElement(tag);
    if (cls) node.className = cls;
    if (text !== undefined && text !== null) node.textContent = String(text);
    return node;
  }

  function clearChildren(node) {
    if (!node) return;
    while (node.firstChild) node.removeChild(node.firstChild);
  }

  function makeBtn(label, cls, onClick) {
    const b = makeEl("button", `mua-btn ${cls || ""}`.trim(), label);
    b.type = "button";
    b.addEventListener("click", onClick);
    return b;
  }

  function makeField(labelText, inputEl) {
    const wrap = makeEl("div", "mua-col");
    wrap.append(makeEl("label", "mua-label", labelText), inputEl);
    return wrap;
  }

  function makeInput(value, placeholder) {
    const inp = makeEl("input", "mua-input");
    inp.type = "text";
    inp.value = value == null ? "" : String(value);
    if (placeholder) inp.placeholder = placeholder;
    return inp;
  }

  function makeSelect(options, selectedValue) {
    const sel = makeEl("select", "mua-select");
    for (const [val, text] of options) {
      const opt = makeEl("option", "", text);
      opt.value = val;
      if (val === selectedValue) opt.selected = true;
      sel.appendChild(opt);
    }
    return sel;
  }

  function clampPanelPosition(root, left, top) {
    const rect = root.getBoundingClientRect();
    const width = rect.width || 340;
    const height = rect.height || 42;
    const maxLeft = Math.max(PANEL_EDGE_PAD, window.innerWidth - width - PANEL_EDGE_PAD);
    const maxTop = Math.max(PANEL_EDGE_PAD, window.innerHeight - height - PANEL_EDGE_PAD);
    return {
      left: Math.round(Math.min(maxLeft, Math.max(PANEL_EDGE_PAD, left))),
      top: Math.round(Math.min(maxTop, Math.max(PANEL_EDGE_PAD, top)))
    };
  }

  function applyPanelPosition(root, left, top) {
    const pos = clampPanelPosition(root, left, top);
    root.style.left = `${pos.left}px`;
    root.style.top = `${pos.top}px`;
    root.style.right = "auto";
    return pos;
  }

  function reclampPanelIfPositioned(root) {
    if (root && root.style.left && root.style.left !== "auto") {
      applyPanelPosition(
        root, parseFloat(root.style.left) || 0, parseFloat(root.style.top) || 0
      );
    }
  }

  function restorePanelPosition(root) {
    const raw = gmGet(STORE_KEYS.panelPos, "");
    if (!raw) return;
    try {
      const pos = typeof raw === "object" ? raw : JSON.parse(String(raw));
      if (pos && Number.isFinite(Number(pos.left)) && Number.isFinite(Number(pos.top))) {
        applyPanelPosition(root, Number(pos.left), Number(pos.top));
      }
    } catch {}
  }

  function resetPanelPosition(root) {
    gmSet(STORE_KEYS.panelPos, "");
    root.style.left = "auto";
    root.style.right = "16px";
    root.style.top = "64px";
  }

  function captureHeaderPointer(handle, pointerId) {
    if (handle.setPointerCapture && pointerId !== undefined) {
      try { handle.setPointerCapture(pointerId); } catch {}
    }
  }

  function releaseHeaderPointer(handle, pointerId) {
    if (handle.releasePointerCapture && pointerId !== undefined) {
      try { handle.releasePointerCapture(pointerId); } catch {}
    }
  }

  function isHeaderBtnEvent(ev) {
    return Boolean(ev.target && ev.target.closest && ev.target.closest("button"));
  }

  function setupPanelDrag(root, handle) {
    handle.title = "Drag to move (double-click to reset)";
    const st = { dragging: false, moved: false, id: null, dx: 0, dy: 0, sx: 0, sy: 0 };
    let lastPos = null;
    const finish = (ev) => {
      if (!st.dragging || (ev && ev.pointerId !== st.id)) return;
      const pid = st.id;
      st.dragging = false;
      st.id = null;
      handle.style.cursor = "grab";
      releaseHeaderPointer(handle, pid);
      if (st.moved && lastPos) gmSet(STORE_KEYS.panelPos, JSON.stringify(lastPos));
    };
    handle.addEventListener("pointerdown", (ev) => {
      if (st.dragging || ev.button !== 0 || isHeaderBtnEvent(ev)) return;
      const rect = root.getBoundingClientRect();
      st.dx = ev.clientX - rect.left;
      st.dy = ev.clientY - rect.top;
      st.sx = ev.clientX;
      st.sy = ev.clientY;
      st.id = ev.pointerId;
      st.dragging = true;
      st.moved = false;
      handle.style.cursor = "grabbing";
      captureHeaderPointer(handle, ev.pointerId);
    });
    window.addEventListener("pointermove", (ev) => {
      if (!st.dragging || ev.pointerId !== st.id) return;
      if (ev.pointerType === "mouse" && ev.buttons === 0) { finish(ev); return; }
      if (!st.moved && Math.hypot(ev.clientX - st.sx, ev.clientY - st.sy) < 3) return;
      lastPos = applyPanelPosition(root, ev.clientX - st.dx, ev.clientY - st.dy);
      st.moved = true;
    });
    window.addEventListener("pointerup", finish);
    window.addEventListener("pointercancel", finish);
    handle.addEventListener("dblclick", (ev) => {
      if (!isHeaderBtnEvent(ev)) resetPanelPosition(root);
    });
    window.addEventListener("resize", () => reclampPanelIfPositioned(root));
  }

  function appendLog(msg) {
    if (!uiState) return;
    const line = `[${new Date().toLocaleTimeString()}] ${String(msg || "")}`;
    uiState.logs.push(line);
    if (uiState.logs.length > 60) uiState.logs.shift();
    const text = uiState.logs.join("\n");
    for (const box of uiState.logBoxes) {
      box.textContent = text;
      box.scrollTop = box.scrollHeight;
    }
  }

  function setFinalActionAll(action) {
    const val = action === "publish" ? "publish" : "draft";
    gmSet(STORE_KEYS.finalAction, val);
    if (!uiState) return;
    for (const r of uiState.finalRadios) r.checked = r.value === val;
  }

  function buildFinalActionRow(groupSuffix) {
    const row = makeEl("div", "mua-radio-row");
    row.appendChild(makeEl("span", "mua-label", "Finish with:"));
    const current = getStoredFinalAction();
    for (const [val, label] of [["draft", "Save Draft"], ["publish", "Publish"]]) {
      const wrap = makeEl("label");
      const radio = makeEl("input");
      radio.type = "radio";
      radio.name = `mua-final-${groupSuffix}`;
      radio.value = val;
      radio.checked = val === current;
      radio.addEventListener("change", () => { if (radio.checked) setFinalActionAll(val); });
      wrap.append(radio, makeEl("span", "", label));
      uiState.finalRadios.push(radio);
      row.appendChild(wrap);
    }
    return row;
  }

  function switchTab(tabId) {
    if (!uiState) return;
    uiState.activeTab = tabId;
    for (const [id, b] of Object.entries(uiState.tabBtns)) {
      b.classList.toggle("active", id === tabId);
    }
    for (const [id, pane] of Object.entries(uiState.panes)) {
      pane.classList.toggle("mua-hidden", id !== tabId);
    }
    reclampPanelIfPositioned(uiState.root);
  }

  function buildStudioDraftRow(d) {
    const row = makeEl("div", "mua-item");
    row.appendChild(makeEl("span", "", d.slug));
    const right = makeEl("div", "mua-row");
    if (d.mw_url && d.mw_url.startsWith("https://makerworld.com/")) {
      const a = makeEl("a", "mua-link", d.mw_draft_id ? `Draft #${d.mw_draft_id}` : "Open");
      a.href = d.mw_url;
      a.target = "_blank";
      a.rel = "noopener noreferrer";
      right.appendChild(a);
    }
    const reqBtn = makeBtn("Re-queue", "", async () => {
      reqBtn.disabled = true;
      try {
        await resetStudioMwStatus(d.slug);
        appendLog(`Re-queued '${d.slug}' to Ready.`);
        await refreshStudioPane(false);
      } catch (e) {
        appendLog(`Re-queue error: ${e.message}`);
        reqBtn.disabled = false;
      }
    });
    right.appendChild(reqBtn);
    row.appendChild(right);
    return row;
  }

  function renderStudioQueueItems(queueData) {
    clearChildren(uiState.studioReadyList);
    clearChildren(uiState.studioDraftList);
    const ready = Array.isArray(queueData.ready) ? queueData.ready : [];
    const drafts = Array.isArray(queueData.drafts) ? queueData.drafts : [];
    uiState.studioDraftSummary.textContent = `Saved Drafts (${drafts.length})`;
    if (!ready.length) {
      uiState.studioReadyList.appendChild(
        makeEl("div", "mua-muted", "No upload-ready listings in Studio.")
      );
    }
    for (const item of ready) {
      const row = makeEl("div", "mua-item");
      const info = makeEl("div", "mua-col");
      info.append(
        makeEl("strong", "", item.slug),
        makeEl(
          "span", "mua-muted",
          `${item.real_photo_count || 0} reals • ${item.filament_count || 0} fil`
        )
      );
      const upBtn = makeBtn("Upload", "primary", () => {
        startStudioItem(item.slug, getStoredFinalAction(), false, appendLog)
          .catch((e) => appendLog(`Upload error: ${e.message}`));
      });
      row.append(info, upBtn);
      uiState.studioReadyList.appendChild(row);
    }
    for (const d of drafts) uiState.studioDraftList.appendChild(buildStudioDraftRow(d));
  }

  async function refreshStudioPane(autoSwitch = false) {
    try {
      const [st, q] = await Promise.all([fetchStudioStatus(), fetchStudioQueue()]);
      uiState.studioConnected = Boolean(st && st.connected);
      const drafts = st ? st.draft_count || 0 : 0;
      const pub = st ? st.published_count || 0 : 0;
      const rdy = st ? st.ready_count || 0 : 0;
      uiState.studioStatus.textContent =
        `Studio: Connected | Ready: ${rdy} | Drafts: ${drafts} | Pub: ${pub}`;
      uiState.studioStatus.style.color = "#51cf66";
      renderStudioQueueItems(q || {});
      if (autoSwitch && uiState.studioConnected) switchTab("studio");
      return { status: st, queue: q };
    } catch {
      uiState.studioConnected = false;
      uiState.studioStatus.textContent = "Studio: Offline (start run.bat or use Folder tab)";
      uiState.studioStatus.style.color = "#fcc419";
      if (autoSwitch) switchTab("folder");
      return null;
    }
  }

  function updateAutoDrainButton() {
    if (!uiState || !uiState.autoDrainBtn) return;
    const on = isAutoDrainArmed();
    uiState.autoDrainBtn.textContent = on ? "Auto-Drain: ON" : "Auto-Drain";
    uiState.autoDrainBtn.className = on ? "mua-btn ok" : "mua-btn";
  }

  function buildStudioSyncBtn() {
    const syncBtn = makeBtn("Sync MW", "", async () => {
      syncBtn.disabled = true;
      try {
        await syncStudioDraftsWithMakerWorld(appendLog, { verbose: true });
        await refreshStudioPane(false);
      } finally {
        syncBtn.disabled = false;
      }
    });
    return syncBtn;
  }

  function buildStudioPane() {
    const pane = makeEl("div", "mua-col");
    const status = makeEl("div", "mua-muted", "Studio: Checking...");
    const refreshBtn = makeBtn("Refresh", "", () => refreshStudioPane(false));
    const topBtns = makeEl("div", "mua-row");
    topBtns.append(buildStudioSyncBtn(), refreshBtn);
    const topRow = makeEl("div", "mua-row");
    topRow.style.justifyContent = "space-between";
    topRow.append(status, topBtns);

    const actions = makeEl("div", "mua-row");
    const run1 = makeBtn("Run 1 Next", "primary", async () => {
      try {
        const q = await fetchStudioQueue();
        const first = q && Array.isArray(q.ready) ? q.ready[0] : null;
        if (!first) { appendLog("Queue empty."); return; }
        await startStudioItem(first.slug, getStoredFinalAction(), false, appendLog);
      } catch (e) { appendLog(`Error: ${e.message}`); }
    });
    const drain = makeBtn("Auto-Drain", "ok", () => {
      toggleAutoDrain(getStoredFinalAction(), appendLog)
        .catch((e) => appendLog(`Error: ${e.message}`));
    });
    const stop = makeBtn("Stop", "danger", () => stopPipeline(appendLog));
    run1.style.flex = "1";
    drain.style.flex = "1";
    actions.append(run1, drain, stop);

    const readyList = makeEl("div", "mua-list");
    const draftDetails = makeEl("details");
    const draftSummary = makeEl("summary", "", "Saved Drafts (0)");
    const draftList = makeEl("div", "mua-list");
    draftDetails.append(draftSummary, draftList);
    const logBox = makeEl("div", "mua-log", "Ready.");
    uiState.logBoxes.push(logBox);
    uiState.studioStatus = status;
    uiState.autoDrainBtn = drain;
    uiState.studioReadyList = readyList;
    uiState.studioDraftSummary = draftSummary;
    uiState.studioDraftList = draftList;
    updateAutoDrainButton();
    pane.append(topRow, buildFinalActionRow("studio"), actions, readyList, draftDetails, logBox);
    return pane;
  }

  function renderFolderSummary(scanned) {
    clearChildren(uiState.folderCard);
    if (!scanned) {
      uiState.folderCard.appendChild(makeEl("div", "mua-muted", "No Upload folder linked."));
      return;
    }
    const mode = scanned.listing ? "Doorbell listing.json" : "Pet Memorial Urn (.3mf)";
    const reals = (scanned.realMain ? 1 : 0) + (scanned.realOthers ? scanned.realOthers.length : 0);
    uiState.folderCard.append(
      makeEl("div", "", `Folder: ${scanned.dirName || "Upload"}`),
      makeEl("div", "mua-muted", `Mode: ${mode}`),
      makeEl("div", "mua-muted", `.3mf: ${scanned.file3mf ? scanned.file3mf.name : "Missing"}`),
      makeEl(
        "div", "mua-muted",
        `Covers: ${scanned.cover1 ? "4:3" : "-"} / ${scanned.cover2 ? "3:4" : "-"} • Reals: ${reals}`
      )
    );
  }

  async function handleFolderRun(allowPrompt) {
    try {
      let handle = await loadDirHandle();
      if (!handle && allowPrompt && window.showDirectoryPicker) {
        handle = await window.showDirectoryPicker({ id: "mw-mua-upload-dir", mode: "read" });
        await saveDirHandle(handle);
      }
      if (!handle) { appendLog("Link an Upload folder first."); return; }
      const scanned = await scanUploadDirectory(handle, allowPrompt);
      uiState.lastScanned = scanned;
      renderFolderSummary(scanned);
      const brief = { ...loadBrief(), includeBom: uiState.folderBomCheck.checked };
      const payload = buildPayloadFromFolder(scanned, brief, loadCatalog());
      const state = {
        active: true, source: payload.source, slug: payload.slug,
        finalAction: getStoredFinalAction(), autoDrain: false, draftId: "", draftUrl: ""
      };
      savePipeline(state);
      await runPipelineOnCurrentPage({ state, payload, log: appendLog });
    } catch (e) { appendLog(`Folder error: ${e.message}`); }
  }

  function buildFolderPane() {
    const pane = makeEl("div", "mua-col");
    const linkBtn = makeBtn("Link Upload Folder", "", async () => {
      try {
        const handle = await window.showDirectoryPicker({ id: "mw-mua-upload-dir", mode: "read" });
        await saveDirHandle(handle);
        const scanned = await scanUploadDirectory(handle, true);
        uiState.lastScanned = scanned;
        renderFolderSummary(scanned);
        appendLog(`Linked '${handle.name}'.`);
      } catch (e) { appendLog(`Link error: ${e.message}`); }
    });
    const scanBtn = makeBtn("Scan", "", async () => {
      try {
        const h = await loadDirHandle();
        const scanned = await scanUploadDirectory(h, true);
        uiState.lastScanned = scanned;
        renderFolderSummary(scanned);
      } catch (e) { appendLog(`Scan error: ${e.message}`); }
    });
    const top = makeEl("div", "mua-row");
    linkBtn.style.flex = "1";
    top.append(linkBtn, scanBtn);
    const card = makeEl("div", "mua-card");
    const bomWrap = makeEl("label", "mua-row");
    const bomCheck = makeEl("input");
    bomCheck.type = "checkbox";
    bomCheck.checked = loadBrief().includeBom !== false;
    bomWrap.append(bomCheck, makeEl("span", "mua-muted", "Include PLA Matte BOM (Urn mode)"));
    const act = makeEl("div", "mua-row");
    const runBtn = makeBtn("1-Click Upload", "primary", () => handleFolderRun(true));
    const stopBtn = makeBtn("Stop", "danger", () => stopPipeline(appendLog));
    const resBtn = makeBtn("Resume", "ok", () => resumePipelineIfActive(appendLog));
    runBtn.style.flex = "1";
    act.append(runBtn, stopBtn, resBtn);
    const logBox = makeEl("div", "mua-log", "Ready.");
    uiState.logBoxes.push(logBox);
    uiState.folderCard = card;
    uiState.folderBomCheck = bomCheck;
    renderFolderSummary(null);
    pane.append(top, card, bomWrap, buildFinalActionRow("folder"), act, logBox);
    return pane;
  }

  function renderCatalogItems() {
    clearChildren(uiState.catalogList);
    const cat = loadCatalog();
    uiState.catalogCount.textContent = `${cat.length} breeds`;
    for (const item of cat) {
      const row = makeEl("div", "mua-item");
      row.appendChild(makeEl("span", "", `${item.breed} (#${item.releaseNum || "?"})`));
      const edit = makeBtn("Edit", "", () => openCatalogItemEditor(item));
      row.appendChild(edit);
      uiState.catalogList.appendChild(row);
    }
  }

  function openCatalogItemEditor(item) {
    const ed = uiState.catEd;
    ed.editingId = item ? item.id : null;
    ed.species.value = item && item.species ? item.species : "cat";
    ed.breed.value = item && item.breed ? item.breed : "";
    ed.sample.value = item && item.sampleName ? item.sampleName : "";
    ed.rel.value = item && item.releaseNum ? item.releaseNum : "";
    ed.del.classList.toggle("mua-hidden", !item);
    ed.wrap.classList.remove("mua-hidden");
  }

  function buildCatalogEditor() {
    const wrap = makeEl("div", "mua-card mua-hidden");
    const species = makeSelect(
      [["cat", "Cat"], ["dog", "Dog"], ["rabbit", "Rabbit"], ["bird", "Bird"], ["other", "Other"]],
      "cat"
    );
    const breed = makeInput("", "Breed name");
    const sample = makeInput("", "Sample base name");
    const rel = makeInput("", "Release #");
    const ed = { editingId: null, wrap, species, breed, sample, rel };
    const save = makeBtn("Save", "primary", () => {
      const name = ed.breed.value.trim();
      if (!name) return;
      const gen = autoGenerateBreedFields(name, ed.species.value);
      const list = loadCatalog();
      const id = ed.editingId || name.toLowerCase().replace(/[^a-z0-9]+/g, "_");
      const next = {
        ...gen, id, species: ed.species.value, breed: name,
        sampleName: ed.sample.value.trim() || "Milo",
        releaseNum: ed.rel.value.trim() || String(list.length + 1)
      };
      const idx = list.findIndex((x) => x.id === id);
      if (idx >= 0) list[idx] = { ...list[idx], ...next };
      else list.push(next);
      saveCatalog(list);
      wrap.classList.add("mua-hidden");
      renderCatalogItems();
    });
    const del = makeBtn("Delete", "danger", () => {
      if (!ed.editingId) return;
      saveCatalog(loadCatalog().filter((x) => x.id !== ed.editingId));
      wrap.classList.add("mua-hidden");
      renderCatalogItems();
    });
    const cancel = makeBtn("Cancel", "", () => wrap.classList.add("mua-hidden"));
    ed.del = del;
    const btns = makeEl("div", "mua-row");
    btns.append(save, del, cancel);
    wrap.append(
      makeField("Species", species), makeField("Breed", breed),
      makeField("Base Name", sample), makeField("Release #", rel), btns
    );
    return ed;
  }

  function buildCatalogPane() {
    const pane = makeEl("div", "mua-col");
    const top = makeEl("div", "mua-row");
    top.style.justifyContent = "space-between";
    const count = makeEl("span", "mua-muted", "30 breeds");
    const addBtn = makeBtn("+ New Breed", "primary", () => openCatalogItemEditor(null));
    top.append(count, addBtn);
    const list = makeEl("div", "mua-list");
    const ed = buildCatalogEditor();
    const ioRow = makeEl("div", "mua-row");
    ioRow.append(
      makeBtn("Export", "", () => {
        navigator.clipboard?.writeText(JSON.stringify(loadCatalog(), null, 2));
        appendLog("Catalog JSON copied to clipboard.");
      }),
      makeBtn("Import", "", () => {
        const raw = window.prompt("Paste Catalog JSON:");
        if (!raw) return;
        try {
          const parsed = JSON.parse(raw);
          if (Array.isArray(parsed)) { saveCatalog(parsed); renderCatalogItems(); }
        } catch (e) { appendLog(`Import failed: ${e.message}`); }
      }),
      makeBtn("Reset", "", () => { saveCatalog(DEFAULT_CATALOG); renderCatalogItems(); })
    );
    uiState.catalogCount = count;
    uiState.catalogList = list;
    uiState.catEd = ed;
    renderCatalogItems();
    pane.append(top, list, ed.wrap, ioRow);
    return pane;
  }

  function buildBriefPane() {
    const pane = makeEl("div", "mua-col");
    const b = loadBrief();
    const mode = makeSelect([["urn", "Pet Memorial Urn Series"], ["general", "General 3D Model"]], b.mode || "urn");
    const species = makeSelect([["cat", "Cat"], ["dog", "Dog"], ["other", "Other"]], b.species || "cat");
    const breed = makeInput(b.breed, "e.g. Maine Coon");
    const cap = makeInput(b.capacity, "240 ml (8.2 fl oz)");
    const wt = makeInput(b.petWeight, "5 kg (12 lbs)");
    const rel = makeInput(b.releaseNum, "1");
    const supports = makeSelect([["none", "None"], ["tree", "Tree supports"]], b.supports || "none");
    const saveBtn = makeBtn("Save Brief", "primary", () => {
      saveBrief({
        ...loadBrief(), mode: mode.value, species: species.value, breed: breed.value.trim(),
        capacity: cap.value.trim(), petWeight: wt.value.trim(),
        releaseNum: rel.value.trim(), supports: supports.value
      });
      appendLog("Brief saved.");
    });
    pane.append(
      makeField("Template Mode", mode), makeField("Species", species),
      makeField("Breed / Subject", breed), makeField("Capacity", cap),
      makeField("Pet Weight", wt), makeField("Release #", rel),
      makeField("Supports", supports), saveBtn
    );
    return pane;
  }

  function updateTagCountLabel() {
    const count = uiState.tagItems.filter((t) => t.checked).length;
    uiState.tagCount.textContent = `Selected: ${count} / ${MAX_V3_TAGS}`;
  }

  function renderTagCheckList() {
    clearChildren(uiState.tagList);
    for (const item of uiState.tagItems) {
      const row = makeEl("label", "mua-item");
      const cb = makeEl("input");
      cb.type = "checkbox";
      cb.checked = item.checked;
      cb.addEventListener("change", () => { item.checked = cb.checked; updateTagCountLabel(); });
      const left = makeEl("span", "mua-row");
      left.append(cb, makeEl("span", "", item.tag));
      row.append(left, makeEl("span", "mua-muted", item.count ? String(item.count) : "-"));
      uiState.tagList.appendChild(row);
    }
    updateTagCountLabel();
  }

  function buildTagsPane() {
    const pane = makeEl("div", "mua-col");
    const count = makeEl("span", "mua-muted", `Selected: 0 / ${MAX_V3_TAGS}`);
    const list = makeEl("div", "mua-list");
    const verifyBtn = makeBtn("Verify Tags", "primary", async () => {
      try {
        const res = await verifyTags(buildTagPlan(loadBrief()));
        uiState.tagItems = (res.verified || []).slice(0, MAX_V3_TAGS).map((x) => ({
          tag: x.tag, count: x.count, checked: true
        }));
        renderTagCheckList();
        appendLog(`Verified ${uiState.tagItems.length} tags (cap ${MAX_V3_TAGS}).`);
      } catch (e) { appendLog(`Tag error: ${e.message}`); }
    });
    const injectBtn = makeBtn(`Inject Tags (≤${MAX_V3_TAGS})`, "ok", async () => {
      try {
        const chosen = uiState.tagItems.filter((t) => t.checked).map((t) => t.tag);
        const n = await injectV3Tags(chosen.slice(0, MAX_V3_TAGS), appendLog);
        appendLog(`Injected ${n} tag(s).`);
      } catch (e) { appendLog(`Inject error: ${e.message}`); }
    });
    const addInp = makeInput("", "Add custom tag");
    const addBtn = makeBtn("Add", "", () => {
      const val = addInp.value.trim();
      if (!val) return;
      uiState.tagItems.push({ tag: val, count: 0, checked: uiState.tagItems.length < MAX_V3_TAGS });
      addInp.value = "";
      renderTagCheckList();
    });
    const addRow = makeEl("div", "mua-row");
    addRow.append(addInp, addBtn);
    const btnRow = makeEl("div", "mua-row");
    btnRow.append(verifyBtn, injectBtn);
    uiState.tagCount = count;
    uiState.tagList = list;
    pane.append(count, btnRow, addRow, list);
    return pane;
  }

  function buildFillPane() {
    const pane = makeEl("div", "mua-col");
    const getCopy = () => {
      const b = loadBrief();
      return b.mode === "general" ? generateGeneralWriteups(b) : generateUrnWriteups(b);
    };
    const fillTitle = makeBtn("Fill Title & Category", "", async () => {
      try {
        const c = getCopy();
        const inp = findControlNearLabel(/\*?\s*model name/i, "input", document, 5);
        if (inp) setNativeInputValue(inp, String(c.title || "").slice(0, MAX_TITLE_LEN));
        await selectMuiCategory({ name: "Pets", searchKeyword: "Pets" });
        appendLog("Filled title & category.");
      } catch (e) { appendLog(`Fill error: ${e.message}`); }
    });
    const fillDesc = makeBtn("Fill Description", "", () => {
      const html = markdownToEditorHtml(getCopy().description || "");
      if (setCKEditorHtml(document, html)) appendLog("Filled description.");
      else appendLog("Description editor not found.");
    });
    const fillBom = makeBtn("Fill Default BOM", "", async () => {
      try {
        await applyV3BomFilaments(DEFAULT_BOM_FILAMENTS, appendLog);
      } catch (e) { appendLog(`BOM error: ${e.message}`); }
    });
    const fillTags = makeBtn(`Fill Tags (≤${MAX_V3_TAGS})`, "", async () => {
      try {
        const chosen = uiState.tagItems.filter((t) => t.checked).map((t) => t.tag);
        await injectV3Tags(chosen.slice(0, MAX_V3_TAGS), appendLog);
      } catch (e) { appendLog(`Tags error: ${e.message}`); }
    });
    pane.append(
      makeEl("div", "mua-muted", "Manual Creator Center v3 helpers (Brief/Urn copy):"),
      fillTitle, fillDesc, fillTags, fillBom
    );
    return pane;
  }

  function updateStepPill() {
    if (!uiState || !uiState.stepPill) return;
    const labels = {
      step1_files: "Step 1/4", step2_info: "Step 2/4", step3_profiles: "Step 3/4",
      step4_publish: "Step 4/4", publish_manage: "Manager", other: "Idle"
    };
    uiState.stepPill.textContent = labels[getRouteStage()] || "Idle";
  }

  function mountUI() {
    if (document.getElementById(ROOT_ID) || !document.body) return;
    injectStyles();
    const root = makeEl("div");
    root.id = ROOT_ID;
    const pill = makeEl("div", "mua-pill");
    const head = makeEl("div", "mua-head");
    const left = makeEl("div", "mua-row");
    const stepPill = makeEl("span", "mua-step", "Idle");
    left.append(makeEl("span", "mua-head-title", "MUA v4.1.1"), stepPill);
    const collapseBtn = makeBtn("-", "", () => {
      const hidden = body.classList.toggle("mua-hidden");
      tabBar.classList.toggle("mua-hidden", hidden);
      collapseBtn.textContent = hidden ? "+" : "-";
      reclampPanelIfPositioned(root);
    });
    head.append(left, collapseBtn);
    const tabBar = makeEl("div", "mua-tabs");
    const body = makeEl("div", "mua-body");
    uiState = {
      root, body, tabBar, stepPill, activeTab: "studio",
      tabBtns: {}, panes: {}, logBoxes: [], logs: [],
      finalRadios: [], tagItems: [], studioConnected: false
    };
    const builders = {
      studio: buildStudioPane, folder: buildFolderPane, catalog: buildCatalogPane,
      brief: buildBriefPane, tags: buildTagsPane, fill: buildFillPane
    };
    for (const [id, label] of PANEL_TABS) {
      const b = makeEl("button", "mua-tab", label);
      b.type = "button";
      b.addEventListener("click", () => switchTab(id));
      uiState.tabBtns[id] = b;
      tabBar.appendChild(b);
      const pane = builders[id]();
      uiState.panes[id] = pane;
      body.appendChild(pane);
    }
    pill.append(head, tabBar, body);
    root.appendChild(pill);
    document.body.appendChild(root);
    restorePanelPosition(root);
    setupPanelDrag(root, head);
    switchTab("studio");
    updateStepPill();
  }
