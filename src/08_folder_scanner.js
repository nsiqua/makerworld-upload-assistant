  // --- Local Upload/ Folder Scanner (Doorbell listing.json & Pet Memorial Urn .3mf) ---
  const FOLDER_IMG_RE = /\.(jpe?g|png|webp|jfif)$/i;
  const FOLDER_VID_RE = /\.(mp4|mov)$/i;
  const FOLDER_REAL_DIR_RE =
    /^(real[\s_-]*(photos?|pictures?|pics?|images?)|photos?|pictures?)$/i;

  function naturalNameCompare(a, b) {
    return String(a || "").localeCompare(String(b || ""), undefined, {
      numeric: true, sensitivity: "base"
    });
  }

  function shuffleFiles(arr) {
    const out = [...arr];
    for (let i = out.length - 1; i > 0; i -= 1) {
      const j = Math.floor(Math.random() * (i + 1));
      const tmp = out[i];
      out[i] = out[j];
      out[j] = tmp;
    }
    return out;
  }

  async function ensureDirPermission(dirHandle, allowPrompt) {
    if (!dirHandle || typeof dirHandle.queryPermission !== "function") return;
    let perm = await dirHandle.queryPermission({ mode: "read" });
    if (perm !== "granted" && allowPrompt && typeof dirHandle.requestPermission === "function") {
      perm = await dirHandle.requestPermission({ mode: "read" });
    }
    if (perm !== "granted") throw new Error("PERMISSION_REQUIRED");
  }

  async function readListingJsonFromFile(file) {
    try {
      const parsed = JSON.parse(await file.text());
      return parsed && typeof parsed === "object" && !Array.isArray(parsed) ? parsed : null;
    } catch {
      return null;
    }
  }

  async function collectRealFolderFiles(subHandle, useNaturalOrder) {
    const all = [];
    for await (const [name, handle] of subHandle.entries()) {
      if (handle.kind === "file" && FOLDER_IMG_RE.test(name)) {
        all.push(await handle.getFile());
      }
    }
    const ordered = useNaturalOrder
      ? all.sort((a, b) => naturalNameCompare(a.name, b.name))
      : all;
    const mainIdx = ordered.findIndex((f) => /^main\./i.test(f.name));
    if (mainIdx >= 0) {
      const [mainFile] = ordered.splice(mainIdx, 1);
      return {
        realMain: mainFile,
        realOthers: useNaturalOrder ? ordered : shuffleFiles(ordered)
      };
    }
    if (useNaturalOrder && ordered.length) {
      return { realMain: ordered[0], realOthers: ordered.slice(1) };
    }
    const shuffled = shuffleFiles(ordered);
    return { realMain: shuffled[0] || null, realOthers: shuffled.slice(1) };
  }

  async function scanUploadDirectory(dirHandle, allowPrompt = false) {
    if (!dirHandle) throw new Error("No Upload folder linked.");
    await ensureDirPermission(dirHandle, allowPrompt);
    const out = {
      dirName: dirHandle.name || "",
      file3mf: null,
      cover1: null,
      cover2: null,
      video: null,
      listing: null,
      realMain: null,
      realOthers: []
    };
    let realDirHandle = null;
    for await (const [name, handle] of dirHandle.entries()) {
      if (handle.kind === "directory" && FOLDER_REAL_DIR_RE.test(name)) {
        if (!realDirHandle) realDirHandle = handle;
        continue;
      }
      if (handle.kind !== "file") continue;
      if (/\.3mf$/i.test(name) && !out.file3mf) out.file3mf = await handle.getFile();
      else if (/^listing\.json$/i.test(name)) {
        out.listing = await readListingJsonFromFile(await handle.getFile());
      } else if (/^cover[\s_-]*1\./i.test(name) && FOLDER_IMG_RE.test(name) && !out.cover1) {
        out.cover1 = await handle.getFile();
      } else if (/^cover[\s_-]*2\./i.test(name) && FOLDER_IMG_RE.test(name) && !out.cover2) {
        out.cover2 = await handle.getFile();
      } else if (FOLDER_VID_RE.test(name) && !out.video) {
        out.video = await handle.getFile();
      }
    }
    if (realDirHandle) {
      const reals = await collectRealFolderFiles(realDirHandle, Boolean(out.listing));
      out.realMain = reals.realMain;
      out.realOthers = reals.realOthers;
    }
    return out;
  }

  function mergeUrnMetaIntoBrief(brief, meta) {
    const merged = { ...(brief || {}) };
    if (!meta) return merged;
    const keys = [
      "breed", "species", "capacity", "petWeight", "sampleName",
      "releaseNum", "aliases", "sculptHighlights", "extraFineHours", "standardHours"
    ];
    for (const k of keys) {
      if (meta[k]) merged[k] = meta[k];
    }
    return merged;
  }

  function buildUrnTags(tagPlan) {
    return {
      maxTags: MAX_V3_TAGS,
      tierPrimary: tagPlan.candidates.filter((c) => c.tier === "breed").map((c) => c.term),
      tierSecondary: tagPlan.candidates.filter((c) => c.tier === "core").map((c) => c.term),
      tierTertiary: tagPlan.candidates.filter((c) => c.tier === "extra").map((c) => c.term),
      fallback: tagPlan.candidates.slice(0, MAX_V3_TAGS).map((c) => c.term)
    };
  }

  function buildUrnPayloadFromFolder(scanned, brief, catalog) {
    const meta = scanned.file3mf ? parse3mfMetadata(scanned.file3mf.name, catalog) : null;
    const merged = mergeUrnMetaIntoBrief(brief, meta);
    const copy = merged.mode === "general"
      ? generateGeneralWriteups(merged)
      : generateUrnWriteups(merged);
    const rawBom = merged.includeBom !== false ? DEFAULT_BOM_FILAMENTS : [];
    return {
      source: "folder_urn",
      slug: (meta && meta.breed ? meta.breed : scanned.dirName || "urn")
        .toLowerCase().replace(/[^a-z0-9_-]+/g, "_"),
      files: {
        file3mf: scanned.file3mf || null, cover1: scanned.cover1 || null,
        cover2: scanned.cover2 || null, video: scanned.video || null,
        realMain: scanned.realMain || null,
        realOthers: Array.isArray(scanned.realOthers) ? scanned.realOthers : []
      },
      title: String(copy.title || "").trim().slice(0, MAX_TITLE_LEN),
      category: { parent: "", name: "Pets", searchKeyword: "Pets", legacyId: 405 },
      descriptionHtml: markdownToEditorHtml(String(copy.description || "")),
      tags: buildUrnTags(buildTagPlan(merged)),
      profileName: String(merged.profileName || "0.20mm Standard")
        .trim().slice(0, MAX_PROFILE_NAME_LEN),
      profileDescriptionHtml: markdownToEditorHtml(String(copy.profileDescription || "")),
      bomFilaments: rawBom.map((b) => ({
        code: b.code, label: b.label, series: "PLA Matte",
        variant: "Filament with spool / 1kg", spoolRe: b.spoolRe
      })),
      publishSettings: {
        uploadSource: "Original", visibility: "Public", exclusiveProgram: "none",
        linkCommunityPost: Boolean(copy.communityPost),
        communityPost: String(copy.communityPost || "").slice(0, MAX_POST_LEN),
        publishTime: "now", scheduledAt: null
      }
    };
  }

  function buildPayloadFromFolder(scanned, brief, catalog) {
    if (!scanned || typeof scanned !== "object") throw new Error("Invalid folder scan result");
    if (scanned.listing && typeof scanned.listing === "object") {
      const files = {
        file3mf: scanned.file3mf || null,
        cover1: scanned.cover1 || null,
        cover2: scanned.cover2 || null,
        video: scanned.video || null,
        realMain: scanned.realMain || null,
        realOthers: Array.isArray(scanned.realOthers) ? scanned.realOthers : []
      };
      const slug = scanned.listing.design_slug || scanned.dirName || "folder_model";
      return buildPayloadFromListing(scanned.listing, files, "folder_listing", slug);
    }
    return buildUrnPayloadFromFolder(scanned, brief, catalog);
  }
