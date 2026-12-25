  // --- Copy Generators & Tag Verification Engine (Creator Center v3, 10-tag cap) ---
  function sleep(ms) {
    return new Promise((resolve) => setTimeout(resolve, ms));
  }

  function decodeEntity(entity) {
    const map = { "&amp;": "&", "&lt;": "<", "&gt;": ">", "&quot;": '"', "&#39;": "'" };
    const lower = entity.toLowerCase();
    if (lower in map) return map[lower];
    const isHex = lower.startsWith("&#x");
    const cp = parseInt(entity.slice(isHex ? 3 : 2, -1), isHex ? 16 : 10);
    return Number.isFinite(cp) && cp >= 0 && cp <= 0x10ffff ? String.fromCodePoint(cp) : entity;
  }

  function cleanText(s) {
    return String(s || "")
      .replace(/<\/?em>/gi, "")
      .replace(/<[^>]*>/g, "")
      .replace(/&(?:amp|lt|gt|quot|#39|#\d+|#x[0-9a-f]+);/gi, decodeEntity)
      .trim();
  }

  function hashString(s) {
    let h = 0;
    for (let i = 0; i < s.length; i++) h = (h * 31 + s.charCodeAt(i)) >>> 0;
    return h;
  }

  function dedupeStrings(arr) {
    const seen = new Set();
    return arr.filter((t) => {
      const k = String(t || "").trim().toLowerCase();
      if (!k || seen.has(k)) return false;
      seen.add(k);
      return true;
    });
  }

  function buildUrnTitle(breedRaw, speciesKey, includeCustom) {
    const preset = SPECIES_PRESETS[speciesKey] || SPECIES_PRESETS.other;
    const breed = titleCase(breedRaw) || "Pet";
    const spWord = preset.word ? titleCase(preset.word) : "";
    const hasSp = spWord && breed.toLowerCase().includes(spWord.toLowerCase());
    const fullSubject = hasSp || !spWord ? breed : `${breed} ${spWord}`;

    const options = includeCustom
      ? [
          `${fullSubject} Memorial Urn - Customizable Name`,
          `${fullSubject} Memorial Urn (Editable Name)`,
          `${breed} Memorial Urn - Customizable Name`,
          `${breed} Memorial Urn (Editable Name)`,
          `${fullSubject} Pet Urn - Custom Name`,
          `${breed} Pet Urn - Custom Name`,
          `${breed} Urn - Custom Name`,
          `${breed} Urn (Editable Name)`
        ]
      : [
          `${fullSubject} Memorial Pet Urn`,
          `${fullSubject} Memorial Urn`,
          `${breed} Memorial Urn`,
          `${breed} Pet Urn`
        ];

    for (const opt of options) {
      if (opt.length <= MAX_TITLE_LEN) return opt;
    }
    return options[options.length - 1].slice(0, MAX_TITLE_LEN).trim();
  }

  function buildUrnIntroAndSeries(b, subjectFull, subjectLower, closure, vIdx) {
    const highlights = b.sculptHighlights.trim()
      ? b.sculptHighlights.trim()
      : `distinctive silhouette and lifelike features of a ${subjectLower}`;
    const customPhrase = b.includeCustom ? "customizable name engraving on the base and " : "";

    const introTemplates = [
      `A dignified, breed-specific memorial urn sculpted to capture the ${highlights}. Designed to look like a calm matte sculpture rather than a traditional container, it features ${customPhrase}a ${closure} for secure closure.`,
      `Created as a quiet, heartfelt tribute, this ${subjectFull} memorial urn highlights the ${highlights}. Styled to sit naturally on a shelf as a modern matte keepsake, it pairs ${customPhrase}a ${closure} for peace of mind.`,
      `Thoughtfully sculpted to honor the ${highlights}, this ${subjectFull} memorial urn blends the warmth of a decorative figurine with the function of a secure keepsake. It includes ${customPhrase}a ${closure} underneath.`,
      `A serene, minimalist memorial keepsake sculpted around the ${highlights}. Crafted to display like a timeless ceramic-style statue in your home, it combines ${customPhrase}a ${closure} for a neat, flush seal.`
    ];

    const relNum = String(b.releaseNum || "").trim();
    let seriesLine = `This ${subjectFull} Memorial Urn is part of my ongoing series of breed-specific pet urns.`;
    if (relNum === "1") {
      seriesLine = `This ${subjectFull} Memorial Urn is **Release #1** in my series of breed-specific pet memorial urns.`;
    } else if (relNum) {
      const seriesVariants = [
        `This ${subjectFull} Memorial Urn is **Release #${relNum}** in my breed-specific pet memorial urn series.`,
        `Welcome to **Release #${relNum}** in my collection of breed-specific pet urns: the ${subjectFull} Memorial Urn.`,
        `Part of my growing breed-specific pet urn collection, this ${subjectFull} Memorial Urn marks **Release #${relNum}**.`
      ];
      seriesLine = seriesVariants[(vIdx + 1) % seriesVariants.length];
    }

    return { introParagraph: introTemplates[vIdx % introTemplates.length], seriesLine };
  }

  function buildUrnCustomSection(b, hasName, sampleName) {
    if (!b.includeCustom) return "";
    return [
      "## HOW TO CUSTOMIZE THE NAME IN BAMBU STUDIO",
      hasName
        ? `"${sampleName}" is already set up as an editable text object inside the .3mf print profile:`
        : "The base includes an editable text object inside the .3mf print profile:",
      "1. Open the print profile in **Bambu Studio**.",
      "2. In the left sidebar, switch from **Global** to the **Objects** tab.",
      hasName
        ? `3. Locate the **text_shape** ("${sampleName}") under the urn object, right-click it, and click **Edit Text** (or select it and click the **T** icon in the top toolbar).`
        : "3. Locate the **text_shape** under the urn object, right-click it, and click **Edit Text** (or select it and click the **T** icon in the top toolbar).",
      "4. Enter your pet's name, adjust the font size slightly if using a longer name, and slice.",
      "(Prefer a plain base with no text? Simply delete the text object before slicing.)"
    ].join("\n");
  }

  function buildUrnCommunityPost(b, subjectFull, relNum, otherBreedPrompt, vIdx) {
    const postFeatures = [
      b.capacity ? `sized at ~${b.capacity}` : "",
      b.supports === "none" ? "prints support-free" : "prints cleanly",
      "seals with a flush screw-on bottom cap",
      b.includeCustom ? "and includes editable name text right inside Bambu Studio" : ""
    ]
      .filter(Boolean)
      .join(", ");

    const postTemplates = [
      `Meet Release #${relNum || "new"} in my breed-specific pet urn series: the ${subjectFull} Memorial Urn! It's ${postFeatures}. Which ${otherBreedPrompt} should I sculpt next? Drop your requests in the comments!`,
      `Just published the ${subjectFull} Memorial Urn${relNum ? ` (Release #${relNum})` : ""}! Designed to look like a calm matte sculpture, it's ${postFeatures}. Let me know which ${otherBreedPrompt} you'd like to see next!`,
      `The ${subjectFull} Memorial Urn is now live${relNum ? ` as Release #${relNum}` : ""} in my pet memorial series! It is ${postFeatures}. Check my profile for other breeds and comment your next breed request below!`
    ];
    return postTemplates[vIdx % postTemplates.length].slice(0, MAX_POST_LEN);
  }

  function buildUrnProfileDesc(b, spLower, hasName, sampleName) {
    return [
      b.extraFineHours
        ? `**Extra-Fine Detail Profile (~${b.extraFineHours} hours)** — tuned for smooth sculpting, crisp details, and clean cap threads.`
        : "**Recommended Detail Profile** — tuned for smooth sculpting, crisp details, and clean cap threads.",
      b.supports === "none"
        ? "• **Print Without Supports:** Safely ignore any slicer overhang warnings. Supports are not needed and will only add print time and cleanup; any tiny underside blemishes clean up in seconds by hand."
        : "• **Supports:** Tree supports (build plate only) are enabled for clean overhangs.",
      b.includeCustom
        ? `• **Editable Name${hasName ? ` ("${sampleName}")` : ""}:** To personalize or remove the name on the base, open this profile in Bambu Studio → switch to the Objects tab → right-click "text_shape" → Edit Text (or delete it for a blank base).`
        : "",
      `• **Recommended Filament:** ${b.filament} for a soft, ceramic-like finish.`,
      `• **Scaling Note:** Default capacity is ~${b.capacity} (ideal for ~${b.petWeight} ${spLower}). If resizing, select and scale both the urn and the screw-on cap together by the exact same percentage so the threads still fit cleanly.`,
      b.standardHours
        ? `• **Faster Option:** If you prefer a quicker print (~${b.standardHours} hours), you can switch to a standard layer-height preset in Bambu Studio.`
        : ""
    ]
      .filter(Boolean)
      .join("\n");
  }

  function buildUrnSettingsSection(b) {
    const supportsNote =
      b.supports === "none"
        ? "**Not required.** Bambu Studio will flag minor overhang warnings—these can be **safely ignored**. Adding supports significantly increases print time and surface cleanup, whereas printing support-free leaves only tiny underside blemishes that clean up in seconds by hand."
        : "**Tree supports (build plate only)** are recommended for clean overhangs and easy removal.";
    return [
      "## PRINT SETTINGS & RECOMMENDATIONS",
      `• **Recommended Filament:** **${b.filament}** delivers a refined ceramic-like finish that brings out the sculpted details best.`,
      `• **Supports:** ${supportsNote}`,
      b.extraFineHours
        ? `• **Extra-Fine Profile (~${b.extraFineHours} hours):** Used for the photos shown—recommended for the sharpest detail on the face, sculpted texture, and smooth threads.`
        : "",
      b.standardHours
        ? `• **Standard Profile (~${b.standardHours} hours):** A great choice if you need a faster print.`
        : ""
    ].filter(Boolean).join("\n");
  }

  function buildUrnKeyFeatures(b, closure) {
    const supportsBullet =
      b.supports === "none"
        ? "• **Support-Free Design:** Engineered to print cleanly without supports."
        : "• **Clean Support Geometry:** Designed to print cleanly with light tree supports.";
    return [
      "## KEY FEATURES",
      b.includeCustom
        ? "• **Editable Name in Bambu Studio:** Personalize the curved base with your pet's name in seconds (no CAD software required)."
        : "",
      `• **Secure Screw-On Cap:** Features clean internal threads and a ${closure} so it twists shut neatly. (Add a small drop of superglue or silicone to the threads if you prefer a permanent seal.)`,
      supportsBullet,
      "• **Rescalable Capacity:** Easily adjust the overall size in Bambu Studio to fit your pet."
    ].filter(Boolean).join("\n");
  }

  function generateUrnWriteups(b) {
    const preset = SPECIES_PRESETS[b.species] || SPECIES_PRESETS.other;
    const spLower = preset.word || "pet";
    const breedClean = titleCase(b.breed) || "Breed";
    const hasSp = preset.word && breedClean.toLowerCase().includes(preset.word);
    const subjectFull = hasSp || !preset.word ? breedClean : `${breedClean} ${preset.label}`;
    const subjectLower = hasSp || !preset.word ? breedClean : `${breedClean} ${spLower}`;
    const vIdx = hashString(`${breedClean}|${b.releaseNum || ""}`);
    const closure = b.closureType || "flush screw-on bottom cap with a recessed finger-grip bar";
    const relNum = String(b.releaseNum || "").trim();
    const sampleName = b.sampleName.trim();
    const hasName = b.includeCustom && Boolean(sampleName);
    const { introParagraph, seriesLine } = buildUrnIntroAndSeries(
      b, subjectFull, subjectLower, closure, vIdx
    );
    const otherBreedPrompt = b.species === "dog" ? "dog or cat breed" : "cat or dog breed";
    const exploreVariants = [
      `Looking for another breed? Browse my profile for the rest of the series (${b.seriesPlanned || "over two dozen"} breed-specific urns and counting). **Leave a comment with your pet's breed** to help decide which ones I sculpt next.`,
      `Want to see a different ${otherBreedPrompt}? Check out the other memorial urns on my profile and **drop your breed request in the comments**—community requests guide every new release.`
    ];
    const descParts = [
      introParagraph,
      seriesLine,
      buildUrnKeyFeatures(b, closure),
      [
        "## CAPACITY & SIZING",
        `• **Default Capacity:** ~${b.capacity} — ideal for a ${spLower} with a live weight of approximately **${b.petWeight}**.`,
        "• **Scaling Tip:** If you scale the model up or down for a larger or smaller pet, make sure to **select and scale both the urn and the screw-on cap together** by the exact same percentage so the threads remain a smooth fit."
      ].join("\n"),
      buildUrnCustomSection(b, hasName, sampleName),
      buildUrnSettingsSection(b),
      `## EXPLORE THE SERIES & REQUEST YOUR PET'S BREED\n${exploreVariants[vIdx % exploreVariants.length]}`
    ].filter(Boolean);

    return {
      title: buildUrnTitle(b.breed, b.species, b.includeCustom),
      categoryId: 405,
      description: descParts.join("\n\n"),
      communityPost: buildUrnCommunityPost(b, subjectFull, relNum, otherBreedPrompt, vIdx),
      profileDescription: buildUrnProfileDesc(b, spLower, hasName, sampleName)
    };
  }

  function generateGeneralWriteups(b) {
    const title = (b.genName || "Untitled 3D Print Model").trim().slice(0, MAX_TITLE_LEN);
    const featureLines = (b.genFeatures || "")
      .split("\n")
      .map((l) => l.trim())
      .filter(Boolean)
      .map((l) => (l.startsWith("•") || l.startsWith("-") ? l : `• ${l}`));

    const supportsText =
      b.genSupports === "none"
        ? "**Not required** — designed to print cleanly support-free."
        : "**Tree supports (build plate only)** recommended.";

    const descParts = [
      (b.genHook || `${title} — designed for reliable, clean 3D printing.`).trim(),
      featureLines.length ? `## KEY FEATURES\n${featureLines.join("\n")}` : "",
      b.genAssembly.trim() ? `## ASSEMBLY & CUSTOMIZATION\n${b.genAssembly.trim()}` : "",
      [
        "## PRINT SETTINGS & RECOMMENDATIONS",
        `• **Recommended Filament:** ${b.genFilament || "Bambu PLA"}`,
        `• **Supports:** ${supportsText}`,
        b.genPrintTime.trim() ? `• **Estimated Print Time:** ${b.genPrintTime.trim()}` : ""
      ].filter(Boolean).join("\n")
    ].filter(Boolean);

    const pitch = (b.genPostPitch || "").trim();
    const communityPost = (
      pitch ||
      `Just uploaded my new ${title}! ${b.genSupports === "none" ? "Prints cleanly without supports." : "Ready to print."} Let me know what you think or what variation you'd like to see next in the comments!`
    ).slice(0, MAX_POST_LEN);

    const profileDesc = [
      b.genProfileNotes.trim() ||
        `**Tested Print Profile**${b.genPrintTime.trim() ? ` (${b.genPrintTime.trim()})` : ""} — verified for clean surfaces and reliable tolerances.`,
      `• **Supports:** ${supportsText}`,
      `• **Recommended Filament:** ${b.genFilament || "Bambu PLA"}`
    ].join("\n");

    return {
      title,
      categoryId: b.genCategoryId ? Number(b.genCategoryId) : null,
      description: descParts.join("\n\n"),
      communityPost,
      profileDescription: profileDesc
    };
  }

  function getSuggestCount(item) {
    const entries = Object.entries(item);
    const named = entries.find(
      ([k, v]) =>
        /count|num|total|cnt|hot|freq|used|model|design/i.test(k) &&
        v !== "" &&
        v !== null &&
        !isNaN(Number(v))
    );
    if (named) return Number(named[1]);
    const fallback = entries.find(
      ([k, v]) =>
        typeof v === "number" &&
        Number.isFinite(v) &&
        !/^(id|.*id|type|code|status|index|rank)$/i.test(k)
    );
    return fallback ? fallback[1] : 0;
  }

  function extractSuggestItems(obj, out) {
    if (!obj) return;
    if (Array.isArray(obj)) {
      for (const item of obj) {
        if (typeof item === "string") {
          const t = cleanText(item);
          if (t) out.push({ tag: t, count: 0 });
        } else if (item && typeof item === "object") {
          const raw =
            item.name ?? item.tag ?? item.tagName ?? item.keyword ??
            item.label ?? item.text ?? item.value;
          if (typeof raw === "string") {
            const t = cleanText(raw);
            if (t) out.push({ tag: t, count: getSuggestCount(item) });
          } else {
            extractSuggestItems(Object.values(item), out);
          }
        }
      }
    } else if (typeof obj === "object") {
      extractSuggestItems(Object.values(obj), out);
    }
  }

  function expandBreedCandidates(breedTerms, spWord) {
    const out = [];
    for (const term of breedTerms) {
      out.push(term);
      if (spWord && !term.toLowerCase().includes(spWord)) {
        out.push(
          `${term} ${spWord}`,
          `${term} ${spWord} urn`,
          `${term} ${spWord} 3d print`,
          `${term} ${spWord} breed`
        );
      }
      out.push(
        `${term} urn`, `${term} memorial`, `${term} statue`, `${term} figurine`, `${term} bust`
      );
    }
    return dedupeStrings(out);
  }

  function buildTagPlan(brief) {
    if (brief.mode === "general") {
      const seeds = dedupeStrings(
        [brief.genName, ...String(brief.genSeeds || "").split(",")]
          .map((s) => s.trim())
          .filter(Boolean)
      );
      return {
        discoverSeeds: seeds,
        candidates: seeds.map((term) => ({ term, tier: "breed" })),
        filterJunk: false,
        maxTags: MAX_V3_TAGS
      };
    }

    const preset = SPECIES_PRESETS[brief.species] || SPECIES_PRESETS.other;
    const breedTerms = [brief.breed, ...String(brief.aliases || "").split(",")]
      .map((s) => s.trim())
      .filter(Boolean);
    const tierBreed = expandBreedCandidates(breedTerms, preset.word);
    const breedSet = new Set(tierBreed.map((t) => t.toLowerCase()));
    const tierCore = dedupeStrings([
      ...preset.core,
      ...SHARED_URN_CORE,
      ...(brief.includeCustom ? CUSTOM_CORE : [])
    ]).filter((t) => !breedSet.has(t.toLowerCase()));
    const coreSet = new Set([...breedSet, ...tierCore.map((t) => t.toLowerCase())]);
    const tierExtra = dedupeStrings([
      ...preset.extra,
      ...(brief.includeStatue ? STATUE_EXTRA : ["pet", "pets"])
    ]).filter((t) => !coreSet.has(t.toLowerCase()));

    return {
      discoverSeeds: breedTerms,
      candidates: [
        ...tierBreed.map((term) => ({ term, tier: "breed" })),
        ...tierCore.map((term) => ({ term, tier: "core" })),
        ...tierExtra.map((term) => ({ term, tier: "extra" }))
      ],
      filterJunk: true,
      maxTags: MAX_V3_TAGS
    };
  }

  function buildDoorbellTagPlan(tagsObj) {
    const src = tagsObj && typeof tagsObj === "object" ? tagsObj : {};
    const toList = (val) => (Array.isArray(val) ? val : []).map((t) => String(t || "").trim());
    const tierDoorbell = dedupeStrings(toList(src.tier_doorbell));
    const doorbellSet = new Set(tierDoorbell.map((t) => t.toLowerCase()));
    const tierTheme = dedupeStrings(toList(src.tier_theme)).filter(
      (t) => !doorbellSet.has(t.toLowerCase())
    );
    const themeSet = new Set([...doorbellSet, ...tierTheme.map((t) => t.toLowerCase())]);
    const tierDesign = dedupeStrings(toList(src.tier_design)).filter(
      (t) => !themeSet.has(t.toLowerCase())
    );
    const fallback = dedupeStrings(toList(src.fallback_top_10)).slice(0, MAX_V3_TAGS);
    return {
      discoverSeeds: [...tierDoorbell, ...tierTheme].slice(0, 6),
      candidates: [
        ...tierDoorbell.map((term) => ({ term, tier: "breed" })),
        ...tierTheme.map((term) => ({ term, tier: "core" })),
        ...tierDesign.map((term) => ({ term, tier: "extra" }))
      ],
      fallback,
      filterJunk: false,
      maxTags: MAX_V3_TAGS
    };
  }

  async function querySuggestTerm(term, seedSet, filterJunk, cache) {
    const key = term.toLowerCase();
    try {
      const url = `${SUGGEST_URL}?keyword=${encodeURIComponent(term)}&type=design_tag`;
      const res = await fetch(url, { credentials: "include" });
      if (!res.ok) return;
      const items = [];
      extractSuggestItems(await res.json(), items);
      const byKey = new Map();
      for (const it of items) {
        const k = it.tag.toLowerCase();
        const prev = byKey.get(k);
        if (!prev || it.count > prev.count) byKey.set(k, it);
      }
      const exact = byKey.get(key);
      const bonus = seedSet.has(key)
        ? [...byKey.values()].filter(
            (it) => it.tag.toLowerCase() !== key && (!filterJunk || !JUNK_BONUS_RE.test(it.tag))
          )
        : [];
      cache[key] = {
        exists: Boolean(exact),
        tag: exact ? exact.tag : term,
        count: exact ? exact.count : 0,
        bonus,
        ts: Date.now()
      };
    } catch {}
  }

  function rankVerifiedTags(plan, cache) {
    const verifiedMap = new Map();
    const tierRank = { breed: 0, core: 1, extra: 2 };
    for (const c of plan.candidates) {
      const entry = cache[c.term.toLowerCase()];
      if (entry && entry.exists) {
        const k = entry.tag.toLowerCase();
        if (!verifiedMap.has(k)) {
          verifiedMap.set(k, { tag: entry.tag, count: entry.count, tier: c.tier });
        }
      }
    }
    const bonusList = [];
    for (const seed of plan.discoverSeeds) {
      const entry = cache[seed.toLowerCase()];
      if (!entry || !Array.isArray(entry.bonus)) continue;
      for (const b of entry.bonus) {
        const k = b.tag.toLowerCase();
        if (!verifiedMap.has(k) && !bonusList.some((x) => x.tag.toLowerCase() === k)) {
          bonusList.push({ tag: b.tag, count: b.count, tier: "bonus" });
        }
      }
    }
    const verified = [...verifiedMap.values()].sort(
      (a, b) => tierRank[a.tier] - tierRank[b.tier] || b.count - a.count
    );
    const bonus = bonusList.sort((a, b) => b.count - a.count);
    const cap = Math.min(plan.maxTags || MAX_V3_TAGS, MAX_V3_TAGS);
    const fallback = Array.isArray(plan.fallback) ? plan.fallback : [];
    const recommended = dedupeStrings([...verified.map((v) => v.tag), ...fallback]).slice(0, cap);
    return { verified, bonus, recommended };
  }

  async function verifyTags(plan, onProgress) {
    const cache = loadCache();
    const seedSet = new Set(plan.discoverSeeds.map((s) => s.toLowerCase()));
    const toQuery = plan.candidates
      .filter((c) => !cache[c.term.toLowerCase()])
      .map((c) => c.term);

    let queried = 0;
    for (let i = 0; i < toQuery.length; i += 6) {
      const batch = toQuery.slice(i, i + 6);
      await Promise.all(
        batch.map((term) => querySuggestTerm(term, seedSet, plan.filterJunk, cache))
      );
      queried += batch.length;
      if (onProgress) onProgress(queried, toQuery.length);
      if (i + 6 < toQuery.length) await sleep(80);
    }
    saveCache(cache);

    const { verified, bonus, recommended } = rankVerifiedTags(plan, cache);
    return {
      verified,
      bonus,
      recommended,
      cachedHits: plan.candidates.length - toQuery.length,
      apiCalls: toQuery.length
    };
  }
