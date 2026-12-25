  // --- Creator Center v3 Route & Context-Based DOM Helpers ---
  const ROUTE_STEP1_RE = /^\/[^/]+\/my\/creator-center\/upload\/(?:new|[^/]+\/files)\/?$/;
  const ROUTE_STEP2_RE = /^\/[^/]+\/my\/creator-center\/upload\/[^/]+\/info\/?$/;
  const ROUTE_STEP3_RE = /^\/[^/]+\/my\/creator-center\/upload\/[^/]+\/profiles\/?$/;
  const ROUTE_STEP4_RE = /^\/[^/]+\/my\/creator-center\/upload\/[^/]+\/publish\/?$/;
  const ROUTE_MANAGE_RE = /^\/[^/]+\/my\/creator-center\/publish-manage\/?$/;
  const ROUTE_DRAFT_ID_RE = /\/my\/creator-center\/upload\/([^/?#]+)/;

  const BOM_DEFAULT_SPOOL_RE = /filament\s*with\s*spool/i;
  const BOM_REFILL_RE = /refill/i;

  function isOwnUi(el) {
    return Boolean(el && el.closest && el.closest(`#${ROOT_ID}`));
  }

  function pageContainsText(regex) {
    if (!document.body) return false;
    for (const child of document.body.children) {
      if (child.id === ROOT_ID || isOwnUi(child)) continue;
      const txt = typeof child.innerText === "string"
        ? child.innerText
        : (child.textContent || "");
      if (txt && regex.test(txt)) return true;
    }
    return false;
  }

  function isUsableUploadFileInput(inp) {
    return Boolean(
      inp &&
      !isOwnUi(inp) &&
      !inp.classList.contains("ck-hidden") &&
      !(inp.closest && inp.closest(".ck, .ck-editor, .ck-toolbar"))
    );
  }

  function findVisibleInputByPlaceholder(subRe, scope) {
    const root = scope || document;
    for (const inp of root.querySelectorAll("input")) {
      if (!isVisible(inp)) continue;
      const ph = String(inp.getAttribute("placeholder") || inp.placeholder || "");
      if (ph && subRe.test(ph)) return inp;
    }
    return null;
  }

  function isVisible(el) {
    if (!el || isOwnUi(el) || !el.isConnected) return false;
    const style = window.getComputedStyle(el);
    if (style.display === "none" || style.visibility === "hidden") return false;
    if (Number(style.opacity) === 0) return false;
    const rect = el.getBoundingClientRect();
    return rect.width > 0 && rect.height > 0;
  }

  async function waitUntil(fn, opts = {}) {
    const timeoutMs = opts.timeoutMs || 30000;
    const intervalMs = opts.intervalMs || 250;
    const label = opts.label || "Condition timed out";
    const isAborted = typeof opts.isAborted === "function" ? opts.isAborted : null;
    const deadline = Date.now() + timeoutMs;
    while (Date.now() <= deadline) {
      if (isAborted && isAborted()) throw new Error("Aborted");
      const val = fn();
      if (val) return val;
      await sleep(intervalMs);
    }
    if (opts.optional) return null;
    throw new Error(label);
  }

  function getRouteStage(pathname) {
    const path = String(pathname || window.location.pathname || "");
    if (ROUTE_STEP1_RE.test(path)) return "step1_files";
    if (ROUTE_STEP2_RE.test(path)) return "step2_info";
    if (ROUTE_STEP3_RE.test(path)) return "step3_profiles";
    if (ROUTE_STEP4_RE.test(path)) return "step4_publish";
    if (ROUTE_MANAGE_RE.test(path)) return "publish_manage";
    return "other";
  }

  function extractDraftIdFromUrl(url) {
    const raw = String(url || window.location.href || "");
    const match = ROUTE_DRAFT_ID_RE.exec(raw);
    if (!match || match[1] === "new") return "";
    return match[1];
  }

  function setNativeInputValue(el, val) {
    if (!el) return false;
    const text = String(val == null ? "" : val);
    const proto = el.tagName === "TEXTAREA"
      ? window.HTMLTextAreaElement.prototype
      : window.HTMLInputElement.prototype;
    const desc = Object.getOwnPropertyDescriptor(proto, "value");
    if (desc && desc.set) {
      desc.set.call(el, text);
    } else {
      el.value = text;
    }
    el.dispatchEvent(new Event("input", { bubbles: true }));
    el.dispatchEvent(new Event("change", { bubbles: true }));
    return true;
  }

  function injectFilesToInput(inputEl, files) {
    if (!inputEl) throw new Error("File input not found");
    const list = (Array.isArray(files) ? files : [files]).filter(Boolean);
    if (!list.length) throw new Error("No files supplied for upload");
    const dt = new DataTransfer();
    for (const file of list) dt.items.add(file);
    const desc = Object.getOwnPropertyDescriptor(window.HTMLInputElement.prototype, "files");
    if (desc && desc.set) {
      desc.set.call(inputEl, dt.files);
    } else {
      inputEl.files = dt.files;
    }
    inputEl.dispatchEvent(new Event("change", { bubbles: true }));
    inputEl.dispatchEvent(new Event("input", { bubbles: true }));
    return list.length;
  }

  function isDisabledEl(el) {
    if (!el) return true;
    return Boolean(el.disabled || el.getAttribute("aria-disabled") === "true");
  }

  function findButtonByText(regex, scope, opts = {}) {
    const root = scope || document;
    const nodes = root.querySelectorAll('button, [role="button"]');
    for (const el of nodes) {
      if (!isVisible(el)) continue;
      if (opts.enabledOnly && isDisabledEl(el)) continue;
      const label = (el.innerText || el.textContent || "").trim();
      if (regex.test(label)) return el;
    }
    return null;
  }

  function findSmallestMatchingElement(textRe, scope, selector) {
    const root = scope || document;
    const sel = selector || "label, h1, h2, h3, h4, p, span, div";
    let best = null;
    let bestLen = Infinity;
    for (const el of root.querySelectorAll(sel)) {
      if (isOwnUi(el) || !isVisible(el)) continue;
      const txt = (el.innerText || el.textContent || "").trim();
      if (!txt || !textRe.test(txt)) continue;
      if (txt.length < bestLen) {
        best = el;
        bestLen = txt.length;
      }
    }
    return best;
  }

  function findControlNearLabel(labelRe, controlSelector, scope, maxDepth = 6) {
    const anchor = findSmallestMatchingElement(labelRe, scope);
    if (!anchor) return null;
    let node = anchor;
    for (let depth = 0; depth < maxDepth && node && node !== document.body; depth++) {
      const hits = node.querySelectorAll(controlSelector);
      for (const hit of hits) {
        if (!isOwnUi(hit)) return hit;
      }
      node = node.parentElement;
    }
    return null;
  }

  function findStep1FileInput() {
    const bySection = findControlNearLabel(
      /model files/i, 'input[type="file"]', document, 7
    );
    if (bySection) return bySection;
    for (const input of document.querySelectorAll('input[type="file"]')) {
      if (!isOwnUi(input)) return input;
    }
    return null;
  }

  function findFileInputForSlot(labelRe, wantMultiple, usedSet) {
    const anchor = findSmallestMatchingElement(labelRe, document);
    if (!anchor) return null;
    let node = anchor;
    for (let depth = 0; depth < 4 && node && node !== document.body; depth++) {
      const inputs = node.querySelectorAll('input[type="file"]');
      for (const inp of inputs) {
        if (!isUsableUploadFileInput(inp)) continue;
        if (usedSet.has(inp) || Boolean(inp.multiple) !== Boolean(wantMultiple)) continue;
        usedSet.add(inp);
        return inp;
      }
      node = node.parentElement;
    }
    return null;
  }

  function assignRemainingFileInputs(slots, usedSet) {
    const all = [...document.querySelectorAll('input[type="file"]')].filter(
      (inp) => isUsableUploadFileInput(inp) && !usedSet.has(inp)
    );
    const singles = all.filter((inp) => !inp.multiple);
    const multis = all.filter((inp) => Boolean(inp.multiple));
    if (!slots.cover4x3 && singles.length) slots.cover4x3 = singles.shift();
    if (!slots.cover3x4 && singles.length) slots.cover3x4 = singles.shift();
    if (!slots.video && singles.length) slots.video = singles.shift();
    if (!slots.realPhotos && multis.length) slots.realPhotos = multis.shift();
    if (!slots.modelImages && multis.length) slots.modelImages = multis.shift();
    return slots;
  }

  function findStep2FileInputs() {
    const used = new Set();
    const slots = {
      cover4x3: findFileInputForSlot(/Web\/App cover:\s*4:3/i, false, used),
      cover3x4: findFileInputForSlot(/App prefers 3:4 cover/i, false, used),
      video: findFileInputForSlot(/Model video/i, false, used),
      realPhotos: findFileInputForSlot(/Real photos/i, true, used),
      modelImages: findFileInputForSlot(/Model images/i, true, used)
    };
    return assignRemainingFileInputs(slots, used);
  }

  function findDrawerElement() {
    const candidates = document.querySelectorAll(
      '[role="dialog"], .MuiDrawer-paper, [class*="drawer" i], .semi-sidesheet, aside'
    );
    for (const el of candidates) {
      if (!isVisible(el)) continue;
      const txt = el.innerText || el.textContent || "";
      if (/print profile name|profile images|profile description/i.test(txt)) return el;
    }
    return null;
  }

  function findDrawerFileInput(drawer) {
    const scope = drawer || findDrawerElement();
    if (!scope) return null;
    const byLabel = findControlNearLabel(
      /profile images|add/i, 'input[type="file"]', scope, 5
    );
    if (byLabel) return byLabel;
    for (const input of scope.querySelectorAll('input[type="file"]')) {
      if (!isOwnUi(input)) return input;
    }
    return null;
  }

  function findScopedCKEditor(scope) {
    const root = scope || document;
    const drawer = root === document ? findDrawerElement() : null;
    const editables = root.querySelectorAll(".ck-editor__editable");
    for (const el of editables) {
      if (!isVisible(el)) continue;
      if (drawer && drawer.contains(el)) continue;
      if (el.ckeditorInstance && typeof el.ckeditorInstance.setData === "function") {
        return el.ckeditorInstance;
      }
    }
    return null;
  }

  function findDialogByText(textRe) {
    const dialogs = document.querySelectorAll('[role="dialog"], .MuiModal-root, .semi-modal');
    for (const el of dialogs) {
      if (!isVisible(el)) continue;
      const txt = el.innerText || el.textContent || "";
      if (textRe.test(txt)) return el;
    }
    return null;
  }

  async function confirmCoverCropModal(timeoutMs = 8000, isAborted = null) {
    const dialog = await waitUntil(
      () => findDialogByText(/cover|crop/i),
      { timeoutMs, intervalMs: 200, optional: true, isAborted }
    );
    if (!dialog) return false;
    const submitBtn = await waitUntil(
      () => findButtonByText(/^\s*submit\s*$/i, dialog, { enabledOnly: true }),
      { timeoutMs: 4000, intervalMs: 150, label: "Crop modal Submit not ready", isAborted }
    );
    submitBtn.click();
    await waitUntil(
      () => !isVisible(dialog),
      { timeoutMs: 8000, intervalMs: 200, optional: true, isAborted }
    );
    return true;
  }

  function findMatchingListboxOption(targetRe) {
    const options = document.querySelectorAll('[role="listbox"] [role="option"]');
    for (const opt of options) {
      if (!isVisible(opt)) continue;
      const txt = (opt.innerText || opt.textContent || "").trim();
      if (txt && targetRe.test(txt)) return opt;
    }
    return null;
  }

  function escapeRegExp(str) {
    return String(str || "").replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
  }

  async function selectMuiCategory(category, isAborted = null) {
    const cat = category && typeof category === "object" ? category : { name: String(category) };
    const parent = String(cat.parent || "").trim();
    const name = String(cat.name || "").trim();
    const keyword = String(cat.searchKeyword || name || "").trim();
    if (!keyword) throw new Error("Missing category name");
    const input = await waitUntil(
      () => findControlNearLabel(/\*?\s*category/i, "input", document, 6)
        || findVisibleInputByPlaceholder(/category keyword/i, document),
      { timeoutMs: 10000, label: "Category input not found", isAborted }
    );
    input.click();
    input.focus();
    setNativeInputValue(input, keyword);
    const bothRe = parent && name
      ? new RegExp(`${escapeRegExp(parent)}[\\s\\S]*${escapeRegExp(name)}`, "i")
      : null;
    const exactRe = new RegExp(`^\\s*${escapeRegExp(name)}\\s*$`, "i");
    const looseRe = new RegExp(escapeRegExp(name), "i");
    const opt = await waitUntil(
      () => (bothRe && findMatchingListboxOption(bothRe))
        || findMatchingListboxOption(exactRe)
        || findMatchingListboxOption(looseRe),
      { timeoutMs: 6000, intervalMs: 200, label: `Category option not found: ${name}`, isAborted }
    );
    opt.click();
    await sleep(250);
    return true;
  }

  function getExistingTagTexts(scope) {
    const root = scope || document;
    const set = new Set();
    for (const chip of root.querySelectorAll(".MuiChip-root")) {
      if (!isVisible(chip)) continue;
      const txt = (chip.innerText || chip.textContent || "").trim().toLowerCase();
      if (txt) set.add(txt);
    }
    return set;
  }

  function dispatchEnterKey(el) {
    for (const type of ["keydown", "keypress", "keyup"]) {
      el.dispatchEvent(new KeyboardEvent(type, {
        key: "Enter", code: "Enter", keyCode: 13, which: 13, bubbles: true
      }));
    }
  }

  async function injectSingleTag(input, tag, isAborted) {
    input.focus();
    setNativeInputValue(input, tag);
    await sleep(200);
    if (isAborted && isAborted()) throw new Error("Aborted");
    const exactRe = new RegExp(`^\\s*${escapeRegExp(tag)}\\s*(?:\\(\\d+\\))?\\s*$`, "i");
    const opt = findMatchingListboxOption(exactRe);
    if (opt) {
      opt.click();
    } else {
      dispatchEnterKey(input);
    }
    await sleep(220);
  }

  async function injectV3Tags(tags, logFn, isAborted = null) {
    const list = dedupeStrings(Array.isArray(tags) ? tags : []).slice(0, MAX_V3_TAGS);
    if (!list.length) return 0;
    const input = await waitUntil(
      () => findControlNearLabel(/\btags\b/i, "input", document, 6)
        || findVisibleInputByPlaceholder(/separate tags/i, document),
      { timeoutMs: 10000, label: "Tags input not found", isAborted }
    );
    const existing = getExistingTagTexts(document);
    let added = 0;
    for (const tag of list) {
      if (isAborted && isAborted()) throw new Error("Aborted");
      if (existing.size + added >= MAX_V3_TAGS) break;
      if (existing.has(tag.toLowerCase())) continue;
      await injectSingleTag(input, tag, isAborted);
      existing.add(tag.toLowerCase());
      added += 1;
      if (logFn) logFn(`Tag added (${existing.size}/${MAX_V3_TAGS}): ${tag}`);
    }
    return added;
  }

  function findCascaderSearchInput() {
    const inputs = document.querySelectorAll(
      'input.semi-input[placeholder*="filaments" i], .semi-cascader input.semi-input'
    );
    for (const el of inputs) {
      if (isVisible(el)) return el;
    }
    return null;
  }

  function findMatchingCascaderOption(item) {
    const codeRe = new RegExp(`\\b${escapeRegExp(item.code)}\\b`, "i");
    const spoolRe = item.spoolRe || BOM_DEFAULT_SPOOL_RE;
    const labels = document.querySelectorAll(".semi-cascader-option-label");
    for (const lbl of labels) {
      if (!isVisible(lbl)) continue;
      const row = lbl.closest(".semi-cascader-option") || lbl.parentElement || lbl;
      const txt = (row.innerText || row.textContent || "").trim();
      if (!codeRe.test(txt)) continue;
      if (BOM_REFILL_RE.test(txt)) continue;
      if (!spoolRe.test(txt)) continue;
      return row.querySelector('input[type="checkbox"], .semi-checkbox') || lbl;
    }
    return null;
  }

  function isElementChecked(target) {
    if (!target) return false;
    if (target.checked || target.getAttribute("aria-checked") === "true") return true;
    return Boolean(target.querySelector && target.querySelector("input:checked"));
  }

  async function selectCascaderSku(item, isAborted) {
    const searchInput = await waitUntil(
      () => findCascaderSearchInput(),
      { timeoutMs: 8000, label: "Filament cascader search input not found", isAborted }
    );
    searchInput.click();
    searchInput.focus();
    setNativeInputValue(searchInput, String(item.code || "").trim());
    const target = await waitUntil(
      () => findMatchingCascaderOption(item),
      { timeoutMs: 6000, intervalMs: 200, optional: true, isAborted }
    );
    if (!target) return false;
    if (!isElementChecked(target)) {
      target.click();
      await sleep(250);
    }
    return true;
  }

  function dedupeBomItems(bomList) {
    const seen = new Set();
    return (Array.isArray(bomList) ? bomList : []).filter((item) => {
      const code = String(item && item.code ? item.code : "").trim();
      if (!code || seen.has(code)) return false;
      seen.add(code);
      return true;
    });
  }

  async function applyV3BomFilaments(bomList, logFn, isAborted = null) {
    const unique = dedupeBomItems(bomList);
    if (!unique.length) return 0;
    const openBtn = await waitUntil(
      () => findButtonByText(/add more filaments/i, document),
      { timeoutMs: 10000, optional: true, isAborted }
    );
    if (!openBtn) {
      if (logFn) logFn("BOM button 'Add more filaments' not found; skipping.");
      return 0;
    }
    openBtn.click();
    let matched = 0;
    for (const item of unique) {
      if (isAborted && isAborted()) throw new Error("Aborted");
      const ok = await selectCascaderSku(item, isAborted);
      if (ok) {
        matched += 1;
        if (logFn) logFn(`BOM selected: ${item.code} (${item.label || "spool"})`);
      } else if (logFn) {
        logFn(`BOM SKU not matched (Filament with spool): ${item.code}`);
      }
    }
    const confirmBtn = findButtonByText(/^\s*confirm\s*$/i, document, { enabledOnly: true });
    if (confirmBtn) {
      confirmBtn.click();
      await waitUntil(
        () => !findCascaderSearchInput(),
        { timeoutMs: 5000, intervalMs: 200, optional: true, isAborted }
      );
    }
    await sleep(250);
    return matched;
  }

  function findSwitchInputNearLabel(labelRe, scope) {
    const root = scope || document;
    const control = findControlNearLabel(
      labelRe, 'input[type="checkbox"], [role="switch"]', root, 6
    );
    return control;
  }

  function toggleMuiSwitchByLabel(labelRe, wantChecked, scope) {
    const sw = findSwitchInputNearLabel(labelRe, scope);
    if (!sw) return false;
    const isChecked = sw.getAttribute("role") === "switch"
      ? sw.getAttribute("aria-checked") === "true"
      : Boolean(sw.checked);
    if (isChecked !== Boolean(wantChecked)) sw.click();
    return true;
  }

  function selectRadioByLabel(labelRe, scope) {
    const root = scope || document;
    const wrappers = root.querySelectorAll(
      'label, .MuiFormControlLabel-root, .semi-radio, [role="radio"]'
    );
    for (const el of wrappers) {
      if (!isVisible(el)) continue;
      const isRoleRadio = el.getAttribute("role") === "radio";
      const input = el.querySelector('input[type="radio"]');
      if (!isRoleRadio && !input) continue;
      const txt = (el.innerText || el.textContent || "").trim();
      if (!txt || !labelRe.test(txt)) continue;
      if (input) {
        if (!input.checked) input.click();
      } else {
        el.click();
      }
      return true;
    }
    return false;
  }
