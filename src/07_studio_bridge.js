  // --- Studio Publish Bridge Client (http://127.0.0.1:8010/api/mw/*) ---
  const MW_URL_PREFIX = "https://makerworld.com/";
  const MUA_CLIENT_VERSION = "4.1.0";

  function buildStudioUrl(path) {
    const raw = String(path || "");
    if (/^https?:\/\//i.test(raw)) return raw;
    return STUDIO_BASE + (raw.startsWith("/") ? raw : `/${raw}`);
  }

  function parseStudioJson(rawText) {
    if (!rawText) return null;
    try {
      return JSON.parse(rawText);
    } catch {
      return null;
    }
  }

  function handleStudioResponse(res, respType, resolve, reject) {
    if (res.status === 204) {
      resolve(null);
      return;
    }
    if (res.status >= 200 && res.status < 300) {
      resolve(
        respType === "blob" || respType === "text"
          ? res.response
          : parseStudioJson(res.responseText)
      );
      return;
    }
    const parsed = respType === "blob" ? null : parseStudioJson(res.responseText);
    const msg = (parsed && parsed.error) || `Studio HTTP ${res.status}`;
    reject(new Error(msg));
  }

  function studioFetch(method, path, opts = {}) {
    const respType = opts.responseType || "json";
    const headers = { ...(opts.headers || {}), "X-MUA-Version": MUA_CLIENT_VERSION };
    let data = undefined;
    if (opts.json !== undefined) {
      headers["Content-Type"] = "application/json";
      data = JSON.stringify(opts.json);
    }
    return new Promise((resolve, reject) => {
      if (typeof GM_xmlhttpRequest !== "function") {
        reject(new Error("GM_xmlhttpRequest unavailable"));
        return;
      }
      GM_xmlhttpRequest({
        method,
        url: buildStudioUrl(path),
        headers,
        data,
        responseType: respType === "blob" ? "blob" : "text",
        timeout: opts.timeout || (respType === "blob" ? 60000 : 30000),
        onload: (res) => handleStudioResponse(res, respType, resolve, reject),
        onerror: () => reject(new Error("Studio bridge unreachable")),
        ontimeout: () => reject(new Error("Studio bridge timed out"))
      });
    });
  }

  function fetchStudioStatus() {
    return studioFetch("GET", "/api/mw/status?ping=1");
  }

  function fetchStudioQueue() {
    return studioFetch("GET", "/api/mw/queue");
  }

  function fetchStudioBundle(slug) {
    return studioFetch("GET", `/api/mw/bundle/${encodeURIComponent(String(slug || ""))}`);
  }

  function sanitizeMwUrl(rawUrl) {
    const val = String(rawUrl || "").trim();
    if (!val) return "";
    return val.startsWith(MW_URL_PREFIX) ? val.slice(0, 500) : "";
  }

  async function reportStudioMwStatus(slug, body = {}) {
    if (!slug) return null;
    const payload = { status: body.status };
    if (body.draft_id !== undefined && body.draft_id !== null) {
      payload.draft_id = String(body.draft_id).trim();
    }
    if (body.url !== undefined) {
      payload.url = sanitizeMwUrl(body.url);
    }
    if (body.error !== undefined && body.error !== null) {
      payload.error = String(body.error).slice(0, 360);
    }
    try {
      const path = `/api/mw/${encodeURIComponent(String(slug))}/status`;
      return await studioFetch("POST", path, { json: payload });
    } catch {
      return null;
    }
  }

  function resetStudioMwStatus(slug) {
    if (!slug) return Promise.resolve(null);
    const path = `/api/mw/${encodeURIComponent(String(slug))}/reset`;
    return studioFetch("POST", path, { json: {} });
  }

  function guessMimeType(filename) {
    const low = String(filename || "").toLowerCase();
    if (low.endsWith(".3mf")) return "application/octet-stream";
    if (low.endsWith(".png")) return "image/png";
    if (low.endsWith(".webp")) return "image/webp";
    if (low.endsWith(".mp4")) return "video/mp4";
    if (low.endsWith(".mov")) return "video/quicktime";
    return "image/jpeg";
  }

  async function downloadAssetAsFile(url, filename) {
    const blob = await studioFetch("GET", url, { responseType: "blob", timeout: 60000 });
    const mime = (blob && blob.type) || guessMimeType(filename);
    return new File([blob], filename, { type: mime });
  }

  function normalizeBomFromListing(rawBom) {
    if (!Array.isArray(rawBom)) return [];
    const seen = new Set();
    const out = [];
    for (const item of rawBom) {
      if (!item || typeof item !== "object") continue;
      const code = String(item.sku || item.code || "").trim();
      if (!code || seen.has(code)) continue;
      seen.add(code);
      out.push({
        code,
        label: String(item.name || item.label || "").trim(),
        series: String(item.series || "PLA Matte").trim(),
        variant: String(item.variant || "Filament with spool / 1kg").trim(),
        spoolRe: /filament\s*with\s*spool/i
      });
    }
    return out;
  }

  function normalizeListingCategory(rawCat) {
    const cat = rawCat && typeof rawCat === "object" ? rawCat : {};
    const name = String(cat.name || "Decor").trim();
    return {
      parent: String(cat.parent || "Household").trim(),
      name,
      searchKeyword: String(cat.search_keyword || name || "Decor").trim(),
      legacyId: 0
    };
  }

  function normalizeListingPublish(listing) {
    const pub = listing.publish_settings && typeof listing.publish_settings === "object"
      ? listing.publish_settings
      : {};
    return {
      uploadSource: String(pub.upload_source || "Original").trim(),
      visibility: String(pub.visibility || "Public").trim(),
      exclusiveProgram: String(pub.exclusive_program || "full_exclusive").trim(),
      linkCommunityPost: pub.link_community_post !== false,
      communityPost: String(listing.community_post || "").trim().slice(0, MAX_POST_LEN),
      publishTime: String(pub.publish_time || "now").trim(),
      scheduledAt: pub.scheduled_at || null
    };
  }

  function buildPayloadFromListing(listing, files, source, slug) {
    const safe = listing && typeof listing === "object" ? listing : {};
    const rawTags = safe.tags && typeof safe.tags === "object" ? safe.tags : {};
    const defaultProfile = "0.20mm 4-Color AMS Support-Free";
    return {
      source: source || "studio",
      slug: String(slug || safe.design_slug || "").trim(),
      files: files || {
        file3mf: null, cover1: null, cover2: null, video: null, realMain: null, realOthers: []
      },
      title: String(safe.title || slug || "").trim().slice(0, MAX_TITLE_LEN),
      category: normalizeListingCategory(safe.category),
      descriptionHtml: markdownToEditorHtml(String(safe.description_markdown || "")),
      tags: { ...rawTags, maxTags: MAX_V3_TAGS },
      profileName: String(safe.profile_name || defaultProfile)
        .trim()
        .slice(0, MAX_PROFILE_NAME_LEN),
      profileDescriptionHtml: markdownToEditorHtml(
        String(safe.profile_description_markdown || "")
      ),
      bomFilaments: normalizeBomFromListing(safe.bom_filaments),
      publishSettings: normalizeListingPublish(safe)
    };
  }

  async function downloadRealAssets(realList) {
    const out = [];
    for (const item of Array.isArray(realList) ? realList : []) {
      if (!item || !item.url || !item.filename) continue;
      out.push(await downloadAssetAsFile(item.url, item.filename));
    }
    return out;
  }

  async function fetchStudioPayload(slug, opts = {}) {
    const stage = String(opts.stage || "step1_files");
    const bundle = await fetchStudioBundle(slug);
    const assets = bundle && bundle.assets ? bundle.assets : {};
    const files = {
      file3mf: null, cover1: null, cover2: null, video: null, realMain: null, realOthers: []
    };
    const need3mf = stage === "step1_files" || stage === "other" || stage === "publish_manage";
    const needImages = need3mf || stage === "step2_info" || stage === "step3_profiles";
    const needCovers = need3mf || stage === "step2_info";
    if (need3mf && assets.three_mf && assets.three_mf.url) {
      files.file3mf = await downloadAssetAsFile(assets.three_mf.url, assets.three_mf.filename);
    }
    if (needCovers && assets.cover_1 && assets.cover_1.url) {
      files.cover1 = await downloadAssetAsFile(assets.cover_1.url, assets.cover_1.filename);
    }
    if (needCovers && assets.cover_2 && assets.cover_2.url) {
      files.cover2 = await downloadAssetAsFile(assets.cover_2.url, assets.cover_2.filename);
    }
    if (needImages && Array.isArray(assets.real_photos) && assets.real_photos.length) {
      const reals = await downloadRealAssets(assets.real_photos);
      files.realMain = reals[0] || null;
      files.realOthers = reals.slice(1);
    }
    return buildPayloadFromListing(bundle.listing, files, "studio", bundle.slug || slug);
  }
