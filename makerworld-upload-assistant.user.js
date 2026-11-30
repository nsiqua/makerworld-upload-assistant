// ==UserScript==
// @name         MakerWorld Model Upload Assistant
// @namespace    mw-pet-urn-tag-studio
// @version      3.1.0
// @description  1-Click MakerWorld uploader: 30 pre-wired cat & dog breeds, 4-field Quick-Add with auto-generated keywords/aliases, anti-spam copy rotation, .3mf/Covers/Real Pictures/Video/BOM automation, and Step 3 cover replacement.
// @match        https://makerworld.com/*
// @grant        none
// ==/UserScript==

(() => {
  "use strict";

  const CACHE_KEY = "mw_urn_tag_cache_v1";
  const STATE_KEY = "mw_upload_assistant_state_v2";
  const CATS_KEY = "mw_upload_assistant_cats_v2";
  const CATALOG_KEY = "mw_upload_assistant_catalog_v3";
  const PIPELINE_KEY = "mw_upload_assistant_pipeline_v3";
  const IDB_NAME = "mw_mua_fs_db_v3";
  const IDB_STORE = "handles";
  const CACHE_TTL_MS = 7 * 24 * 60 * 60 * 1000;
  const SUGGEST_URL = "/api/v1/search-service/suggest";

  const DEFAULT_CATEGORIES = [{ id: 405, name: "Pets" }];

  // Step 2 BOM Filaments (PLA Matte - Filament with spool / 1kg)
  const DEFAULT_BOM_FILAMENTS = [
    { code: "11101", label: "Charcoal", spoolRe: /filament\s*with\s*spool/i },
    { code: "11100", label: "Ivory White", spoolRe: /filament\s*with\s*spool/i },
    { code: "11102", label: "Ash Gray", spoolRe: /filament\s*with\s*spool/i }
  ];

  // Pre-wired Breed Catalog: 15 Cat Breeds + 15 Dog Breeds (auto-merged on upgrade)
  const DEFAULT_CATALOG = [
    // --- CAT BREEDS (1–15) ---
    {
      id: "sphynx",
      species: "cat",
      breed: "Sphynx",
      matchKeys: "sphynx, sphinx",
      sampleName: "Milo",
      capacity: "240 ml (8.2 fl oz)",
      petWeight: "5 kg (12 lbs)",
      releaseNum: "1",
      extraFineHours: "10",
      standardHours: "5.5",
      aliases: "sphinx, hairless cat, naked cat, canadian sphynx, bald cat",
      sculptHighlights: "graceful slender silhouette, large expressive ears, and delicate sculpted folds of a Sphynx cat"
    },
    {
      id: "maine_coon",
      species: "cat",
      breed: "Maine Coon",
      matchKeys: "maine coon, mainecoon, main coon",
      sampleName: "Lily",
      capacity: "346 ml (11 fl oz)",
      petWeight: "7.8 kg (17 lbs)",
      releaseNum: "2",
      extraFineHours: "11",
      standardHours: "6",
      aliases: "mainecoon, main coon, maincoon, maine coone, longhair cat, fluffy cat, giant cat",
      sculptHighlights: "unmistakable silhouette, tufted lynx-like ears, and flowing fluffy ruff of a Maine Coon cat"
    },
    {
      id: "scottish_fold",
      species: "cat",
      breed: "Scottish Fold",
      matchKeys: "scottish fold, scottishfold, scottish",
      sampleName: "Cleo",
      capacity: "240 ml (8.2 fl oz)",
      petWeight: "5 kg (12 lbs)",
      releaseNum: "3",
      extraFineHours: "10",
      standardHours: "5.5",
      aliases: "scottishfold, scotish fold, folded ear cat, lop ear cat, round cat",
      sculptHighlights: "round head, signature folded-down ears, and gentle expressive silhouette of a Scottish Fold cat"
    },
    {
      id: "siberian",
      species: "cat",
      breed: "Siberian",
      matchKeys: "siberian, siberian forest",
      sampleName: "Daisy",
      capacity: "280 ml (9.5 fl oz)",
      petWeight: "6 kg (13.2 lbs)",
      releaseNum: "4",
      extraFineHours: "10.5",
      standardHours: "6",
      aliases: "siberian forest, neva masquerade, syberian, sibirian, forest cat, longhair cat, fluffy cat",
      sculptHighlights: "plush layered mane, alert rounded ears, and gentle, sturdy silhouette of a Siberian cat"
    },
    {
      id: "bengal",
      species: "cat",
      breed: "Bengal",
      matchKeys: "bengal",
      sampleName: "Luna",
      capacity: "240 ml (8.2 fl oz)",
      petWeight: "5 kg (12 lbs)",
      releaseNum: "5",
      extraFineHours: "10",
      standardHours: "5.5",
      aliases: "bengals, toyger, leopard cat, spotted cat, rosette cat, wild cat look, marble bengal",
      sculptHighlights: "distinctive wild leopard-like rosettes, prominent alert ears, and sleek muscular posture of a Bengal cat"
    },
    {
      id: "siamese",
      species: "cat",
      breed: "Siamese",
      matchKeys: "siamese",
      sampleName: "Loki",
      capacity: "220 ml (7.4 fl oz)",
      petWeight: "4.5 kg (10 lbs)",
      releaseNum: "6",
      extraFineHours: "9.5",
      standardHours: "5",
      aliases: "siames, samese, oriental cat, colorpoint cat, balinese, tonkinese, oriental shorthair, meezer",
      sculptHighlights: "sleek and slender body, elongated neck, wedge-shaped head, and large pointed triangular ears of a Siamese cat"
    },
    {
      id: "norwegian_forest",
      species: "cat",
      breed: "Norwegian Forest",
      matchKeys: "norwegian forest, norwegian, skogkatt",
      sampleName: "Simba",
      capacity: "300 ml (10.1 fl oz)",
      petWeight: "6.5 kg (14.3 lbs)",
      releaseNum: "7",
      extraFineHours: "10.5",
      standardHours: "6",
      aliases: "norwegian, forest cat, norvegian forest, skogkatt, nfc, wegies, longhair cat, fluffy cat, giant cat",
      sculptHighlights: "majestic heavily layered fluffy mane, alert pointed ears, and robust compact seated posture of a Norwegian Forest cat"
    },
    {
      id: "domestic_shorthair",
      species: "cat",
      breed: "Domestic Shorthair",
      matchKeys: "domestic shorthair, dsh",
      sampleName: "Luna",
      capacity: "198 ml (6.7 fl oz)",
      petWeight: "4.5 kg (9.9 lbs)",
      releaseNum: "8",
      extraFineHours: "9",
      standardHours: "5",
      aliases: "DSH, shorthair cat, common cat, house cat, rescue cat, tabby, moggy",
      sculptHighlights: "smooth, rounded, stylized silhouette, alert pointed ears, and gentle, compact seated posture of a Domestic Shorthair cat"
    },
    {
      id: "domestic_longhair",
      species: "cat",
      breed: "Domestic Longhair",
      matchKeys: "domestic longhair, dlh",
      sampleName: "Bella",
      capacity: "240 ml (8.2 fl oz)",
      petWeight: "5 kg (11 lbs)",
      releaseNum: "9",
      extraFineHours: "10",
      standardHours: "5.5",
      aliases: "DLH, longhair cat, fluffy cat, house cat, rescue cat, fluffy tabby, moggy",
      sculptHighlights: "soft flowing coat, full chest ruff, and calm, affectionate seated silhouette of a Domestic Longhair cat"
    },
    {
      id: "ragdoll",
      species: "cat",
      breed: "Ragdoll",
      matchKeys: "ragdoll, rag doll",
      sampleName: "Lucy",
      capacity: "280 ml (9.5 fl oz)",
      petWeight: "6.5 kg (14.3 lbs)",
      releaseNum: "10",
      extraFineHours: "10",
      standardHours: "5.5",
      aliases: "rag doll, ragdolls, ragamuffin, birman, fluffy cat, longhair cat, colorpoint cat",
      sculptHighlights: "plush semi-longhair ruff, broad gentle cheeks, and serene, relaxed seated posture of a Ragdoll cat"
    },
    {
      id: "persian",
      species: "cat",
      breed: "Persian",
      matchKeys: "persian",
      sampleName: "Milo",
      capacity: "220 ml (7.4 fl oz)",
      petWeight: "4.5 kg (10 lbs)",
      releaseNum: "11",
      extraFineHours: "10",
      standardHours: "5.5",
      aliases: "persian cat, persians, himalayan cat, chinchilla persian, flat face cat, fluffy cat, longhair cat",
      sculptHighlights: "luxurious full coat, round expressive face, small rounded ears, and regal seated poise of a Persian cat"
    },
    {
      id: "abyssinian",
      species: "cat",
      breed: "Abyssinian",
      matchKeys: "abyssinian, aby",
      sampleName: "Willow",
      capacity: "200 ml (6.8 fl oz)",
      petWeight: "4 kg (9 lbs)",
      releaseNum: "12",
      extraFineHours: "10",
      standardHours: "5.5",
      aliases: "abysinian, abyssinian cat, aby, somali cat, slender cat, ticked tabby, oriental cat",
      sculptHighlights: "lithe athletic frame, large alert cupped ears, and poised, inquisitive seated profile of an Abyssinian cat"
    },
    {
      id: "devon_rex",
      species: "cat",
      breed: "Devon Rex",
      matchKeys: "devon rex, devonrex",
      sampleName: "Leo",
      capacity: "180 ml (6.1 fl oz)",
      petWeight: "3.5 kg (8 lbs)",
      releaseNum: "13",
      extraFineHours: "10",
      standardHours: "5.5",
      aliases: "devonrex, cornish rex, rex cat, elfin cat, pixie cat, curly cat, large ear cat",
      sculptHighlights: "distinctive elfin cheekbones, oversized low-set ears, and delicate, expressive silhouette of a Devon Rex cat"
    },
    {
      id: "exotic_shorthair",
      species: "cat",
      breed: "Exotic Shorthair",
      matchKeys: "exotic shorthair, exotic",
      sampleName: "Charlie",
      capacity: "230 ml (7.8 fl oz)",
      petWeight: "5 kg (11 lbs)",
      releaseNum: "14",
      extraFineHours: "10",
      standardHours: "5.5",
      aliases: "exotic, shorthair persian, plush cat, flat face cat, round cat, garfield cat",
      sculptHighlights: "plush teddy-bear silhouette, round cheeks, small rounded ears, and sweet compact posture of an Exotic Shorthair cat"
    },
    {
      id: "british_shorthair",
      species: "cat",
      breed: "British Shorthair",
      matchKeys: "british shorthair, bsh, british blue",
      sampleName: "Rosie",
      capacity: "260 ml (8.8 fl oz)",
      petWeight: "5.5 kg (12 lbs)",
      releaseNum: "15",
      extraFineHours: "10",
      standardHours: "5.5",
      aliases: "BSH, british blue, british cat, chartreux, russian blue, chubby cat, round cat",
      sculptHighlights: "sturdy cobby build, full rounded cheeks, neat ears, and dignified teddy-bear posture of a British Shorthair cat"
    },

    // --- DOG BREEDS (16–30) ---
    {
      id: "french_bulldog",
      species: "dog",
      breed: "French Bulldog",
      matchKeys: "french bulldog, frenchbulldog, frenchie",
      sampleName: "Max",
      capacity: "450 ml (15.2 fl oz)",
      petWeight: "11 kg (24 lbs)",
      releaseNum: "16",
      extraFineHours: "10",
      standardHours: "5.5",
      aliases: "frenchie, frenchy, french bull dog, bouledogue, boston terrier, pug, bat ear dog",
      sculptHighlights: "iconic bat-like upright ears, sturdy compact chest, and charming seated silhouette of a French Bulldog"
    },
    {
      id: "labrador",
      species: "dog",
      breed: "Labrador",
      matchKeys: "labrador, labrador retriever, lab",
      sampleName: "Hank",
      capacity: "900 ml (30.4 fl oz)",
      petWeight: "30 kg (66 lbs)",
      releaseNum: "17",
      extraFineHours: "10",
      standardHours: "5.5",
      aliases: "labrador retriever, lab, yellow lab, black lab, chocolate lab, retriever",
      sculptHighlights: "broad gentle head, soft folded drop ears, and loyal, sturdy seated silhouette of a Labrador Retriever"
    },
    {
      id: "golden_retriever",
      species: "dog",
      breed: "Golden Retriever",
      matchKeys: "golden retriever, goldenretriever, golden",
      sampleName: "Cooper",
      capacity: "900 ml (30.4 fl oz)",
      petWeight: "30 kg (66 lbs)",
      releaseNum: "18",
      extraFineHours: "10",
      standardHours: "5.5",
      aliases: "golden, goldie, retriever, golden retriver, fluffy dog, family dog",
      sculptHighlights: "feathered chest ruff, soft folded ears, and warm, devoted seated posture of a Golden Retriever"
    },
    {
      id: "german_shepherd",
      species: "dog",
      breed: "German Shepherd",
      matchKeys: "german shepherd, germanshepherd, gsd, alsatian",
      sampleName: "Teddy",
      capacity: "950 ml (32.1 fl oz)",
      petWeight: "32 kg (70 lbs)",
      releaseNum: "19",
      extraFineHours: "10",
      standardHours: "5.5",
      aliases: "GSD, alsatian, german shepard, german sheperd, shepherd dog, malinois",
      sculptHighlights: "noble upright pointed ears, strong sculpted muzzle, and proud watchful seated stance of a German Shepherd"
    },
    {
      id: "dachshund",
      species: "dog",
      breed: "Dachshund",
      matchKeys: "dachshund, doxie, wiener, sausage dog",
      sampleName: "Loki",
      capacity: "350 ml (11.8 fl oz)",
      petWeight: "8 kg (18 lbs)",
      releaseNum: "20",
      extraFineHours: "10",
      standardHours: "5.5",
      aliases: "doxie, wiener dog, weiner dog, sausage dog, teckel, dashund, mini dachshund",
      sculptHighlights: "velvety long drop ears, expressive tapered muzzle, and unmistakable low-slung silhouette of a Dachshund"
    },
    {
      id: "poodle",
      species: "dog",
      breed: "Poodle",
      matchKeys: "poodle, toy poodle, mini poodle, standard poodle",
      sampleName: "Milo",
      capacity: "450 ml (15.2 fl oz)",
      petWeight: "10 kg (22 lbs)",
      releaseNum: "21",
      extraFineHours: "10",
      standardHours: "5.5",
      aliases: "toy poodle, mini poodle, miniature poodle, standard poodle, goldendoodle, labradoodle, cavapoo, doodle",
      sculptHighlights: "sculpted curly coat texture, refined muzzle, and graceful, poised seated silhouette of a Poodle"
    },
    {
      id: "beagle",
      species: "dog",
      breed: "Beagle",
      matchKeys: "beagle",
      sampleName: "Rocky",
      capacity: "450 ml (15.2 fl oz)",
      petWeight: "11 kg (24 lbs)",
      releaseNum: "22",
      extraFineHours: "10",
      standardHours: "5.5",
      aliases: "beagles, hound, hound dog, basset hound, harrier, hunting dog, floppy ear dog",
      sculptHighlights: "soft rounded drop ears, gentle pleading expression, and sturdy compact seated pose of a Beagle"
    },
    {
      id: "rottweiler",
      species: "dog",
      breed: "Rottweiler",
      matchKeys: "rottweiler, rottie, rotty",
      sampleName: "Bailey",
      capacity: "1050 ml (35.5 fl oz)",
      petWeight: "42 kg (92 lbs)",
      releaseNum: "23",
      extraFineHours: "10",
      standardHours: "5.5",
      aliases: "rottie, rotty, rotweiler, rottwieler, guard dog, mastiff, large dog",
      sculptHighlights: "broad powerful head, neat triangular folded ears, and calm, muscular seated presence of a Rottweiler"
    },
    {
      id: "german_shorthaired_pointer",
      species: "dog",
      breed: "German Shorthaired Pointer",
      matchKeys: "german shorthaired pointer, german shorthaired, gsp, pointer",
      sampleName: "Buddy",
      capacity: "800 ml (27 fl oz)",
      petWeight: "26 kg (57 lbs)",
      releaseNum: "24",
      extraFineHours: "10",
      standardHours: "5.5",
      aliases: "GSP, pointer, shorthaired pointer, vizsla, weimaraner, bird dog, hunting dog",
      sculptHighlights: "sleek athletic build, sculpted noble head, and smooth drooping ears of a German Shorthaired Pointer"
    },
    {
      id: "bulldog",
      species: "dog",
      breed: "Bulldog",
      matchKeys: "english bulldog, british bulldog, bulldog",
      sampleName: "Ruby",
      capacity: "700 ml (23.7 fl oz)",
      petWeight: "22 kg (48 lbs)",
      releaseNum: "25",
      extraFineHours: "10",
      standardHours: "5.5",
      aliases: "english bulldog, british bulldog, bully, american bulldog, wrinkled dog, bully breed",
      sculptHighlights: "broad stout chest, signature facial folds, rose ears, and solid, endearing seated stance of a Bulldog"
    },
    {
      id: "cane_corso",
      species: "dog",
      breed: "Cane Corso",
      matchKeys: "cane corso, canecorso, corso",
      sampleName: "Sadie",
      capacity: "1100 ml (37.2 fl oz)",
      petWeight: "45 kg (99 lbs)",
      releaseNum: "26",
      extraFineHours: "10",
      standardHours: "5.5",
      aliases: "canecorso, corso, italian mastiff, mastiff, presa canario, giant dog",
      sculptHighlights: "commanding sculpted head, deep muscular chest, and dignified guardian posture of a Cane Corso"
    },
    {
      id: "cavalier_king_charles",
      species: "dog",
      breed: "Cavalier King Charles",
      matchKeys: "cavalier king charles, cavalier, king charles, ckcs",
      sampleName: "Lola",
      capacity: "320 ml (10.8 fl oz)",
      petWeight: "7 kg (15 lbs)",
      releaseNum: "27",
      extraFineHours: "10",
      standardHours: "5.5",
      aliases: "cavalier, king charles spaniel, spaniel, CKCS, cavvie, cavapoo, cocker spaniel",
      sculptHighlights: "long silky feathered ears, sweet rounded expression, and gentle seated poise of a Cavalier King Charles Spaniel"
    },
    {
      id: "yorkshire_terrier",
      species: "dog",
      breed: "Yorkshire Terrier",
      matchKeys: "yorkshire terrier, yorkshire, yorkie",
      sampleName: "Molly",
      capacity: "180 ml (6.1 fl oz)",
      petWeight: "3 kg (6.6 lbs)",
      releaseNum: "28",
      extraFineHours: "10",
      standardHours: "5.5",
      aliases: "yorkie, yorky, terrier, toy dog, silky terrier, maltese, small dog",
      sculptHighlights: "perky V-shaped ears, charming sculpted coat, and spirited petite silhouette of a Yorkshire Terrier"
    },
    {
      id: "australian_shepherd",
      species: "dog",
      breed: "Australian Shepherd",
      matchKeys: "australian shepherd, australianshepherd, aussie",
      sampleName: "Poppy",
      capacity: "700 ml (23.7 fl oz)",
      petWeight: "23 kg (50 lbs)",
      releaseNum: "29",
      extraFineHours: "10",
      standardHours: "5.5",
      aliases: "aussie, aussie shepherd, mini aussie, border collie, herding dog, australian shepard",
      sculptHighlights: "lush feathered ruff, alert semi-folded ears, and bright, attentive seated silhouette of an Australian Shepherd"
    },
    {
      id: "doberman",
      species: "dog",
      breed: "Doberman",
      matchKeys: "doberman, dobermann, dobie",
      sampleName: "Lucy",
      capacity: "950 ml (32.1 fl oz)",
      petWeight: "34 kg (75 lbs)",
      releaseNum: "30",
      extraFineHours: "10",
      standardHours: "5.5",
      aliases: "dobermann, doberman pinscher, dobie, doby, pinscher, guard dog, sleek dog",
      sculptHighlights: "sleek streamlined silhouette, sculpted wedge-shaped head, and poised aristocratic posture of a Doberman"
    }
  ];

  const SPECIES_PRESETS = {
    cat: {
      word: "cat",
      label: "Cat",
      core: ["cat urn", "urn cat", "cat memorial", "cat loss", "cat keepsake"],
      extra: ["cat", "cats", "kitty", "feline", "cat statue", "cat figurine", "cat sculpture"]
    },
    dog: {
      word: "dog",
      label: "Dog",
      core: ["dog urn", "urn dog", "dog memorial", "dog loss", "dog keepsake"],
      extra: ["dog", "dogs", "puppy", "canine", "dog statue", "dog figurine", "dog sculpture"]
    },
    rabbit: {
      word: "rabbit",
      label: "Rabbit",
      core: ["rabbit urn", "bunny urn", "rabbit memorial", "bunny memorial", "rabbit keepsake"],
      extra: ["rabbit", "bunny", "rabbit statue", "bunny figurine", "rabbit figurine"]
    },
    bird: {
      word: "bird",
      label: "Bird",
      core: ["bird urn", "bird memorial", "bird keepsake"],
      extra: ["bird", "bird statue", "bird figurine", "parrot"]
    },
    small: {
      word: "",
      label: "Small Pet",
      core: ["small pet", "hamster", "guinea pig", "ferret"],
      extra: ["pet keepsake", "pet figurine"]
    },
    other: { word: "", label: "Pet", core: [], extra: [] }
  };

  const SHARED_URN_CORE = [
    "urn", "pet urn", "urn for ashes", "cremation urn", "cremation", "pet cremation",
    "memorial urn", "pet memorial", "memorial", "ashes", "pet ashes", "ash holder",
    "pet loss", "rainbow bridge", "remembrance", "pet remembrance", "keepsake", "pet keepsake"
  ];

  const CUSTOM_CORE = [
    "customizable", "custom name", "editable name", "editable",
    "personalized", "custom & personalized", "customizable urn", "personalized urn", "custom text"
  ];

  const STATUE_EXTRA = [
    "pet statue", "memorial statue", "statue", "statue 3d",
    "figurine", "figurines", "sculpture", "keepsake animal model",
    "keepsake art", "memorial art", "custom", "pet", "pets", "sympathy", "tribute", "decor"
  ];

  const JUNK_BONUS_RE = /\b(duck|keychain|coaster|christmas|card|coin|board game|siege|rainbow 6|petg|petty|10xl|32mm|cat 40|ac|guinea pig)\b/i;

  const DEFAULT_BOOST_TEXT =
    "If this urn helps honor a beloved pet, a free Boost means the world to me. Every Boost directly supports the sculpting and test-printing filament needed to release more breed-specific memorial urns in this series—all kept free for the community.";

  const DEFAULT_BRIEF = {
    mode: "urn",
    species: "cat",
    breed: "",
    aliases: "",
    sampleName: "Lily",
    sculptHighlights: "",
    capacity: "240 ml (8.2 fl oz)",
    petWeight: "5 kg (12 lbs)",
    releaseNum: "2",
    previousReleases: "Sphynx Cat Memorial Urn",
    seriesPlanned: "over two dozen",
    closureType: "flush screw-on bottom cap with a recessed finger-grip bar",
    filament: "Bambu PLA Matte (Ivory White, Charcoal, or Ash Gray)",
    supports: "none",
    extraFineHours: "10",
    standardHours: "5.5",
    includeCustom: true,
    includeStatue: true,
    includeBoostInDesc: false,
    includeBom: true,
    genName: "",
    genCategoryId: "",
    genHook: "",
    genFeatures: "",
    genAssembly: "",
    genFilament: "Bambu PLA Matte or PLA Basic",
    genSupports: "none",
    genPrintTime: "",
    genProfileNotes: "",
    genSeeds: "",
    genPostPitch: "",
    tagTarget: 35,
    finalAction: "publish"
  };

  // --- Utilities ---
  const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

  const esc = (s) =>
    String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));

  const cleanText = (s) => {
    const ta = document.createElement("textarea");
    ta.innerHTML = String(s).replace(/<\/?em>/gi, "");
    return ta.value.trim();
  };

  const titleCase = (s) =>
    String(s || "")
      .trim()
      .replace(/\s+/g, " ")
      .split(" ")
      .map((w) => (w ? w[0].toUpperCase() + w.slice(1) : ""))
      .join(" ");

  const hashString = (s) => {
    let h = 0;
    for (let i = 0; i < s.length; i++) h = (h * 31 + s.charCodeAt(i)) >>> 0;
    return h;
  };

  const formatInlineHtml = (line) => esc(line).replace(/\*\*(.+?)\*\*/g, "<strong>$1</strong>");

  function toEditorHtml(rawText) {
    const lines = String(rawText || "").replace(/\r\n/g, "\n").split("\n");
    const out = [];
    let listType = null;
    const closeList = () => {
      if (listType) {
        out.push(`</${listType}>`);
        listType = null;
      }
    };
    for (const rawLine of lines) {
      const line = rawLine.trim();
      if (!line) {
        closeList();
        continue;
      }
      if (line.startsWith("## ")) {
        closeList();
        out.push(`<p><strong>${formatInlineHtml(line.slice(3).trim())}</strong></p>`);
      } else if (/^[•\-*]\s+/.test(line)) {
        if (listType !== "ul") {
          closeList();
          listType = "ul";
          out.push("<ul>");
        }
        out.push(`<li>${formatInlineHtml(line.replace(/^[•\-*]\s+/, ""))}</li>`);
      } else if (/^\d+\.\s+/.test(line)) {
        if (listType !== "ol") {
          closeList();
          listType = "ol";
          out.push("<ol>");
        }
        out.push(`<li>${formatInlineHtml(line.replace(/^\d+\.\s+/, ""))}</li>`);
      } else {
        closeList();
        out.push(`<p>${formatInlineHtml(line)}</p>`);
      }
    }
    closeList();
    return out.join("");
  }

  function setReactInputValue(inputEl, val) {
    const setter = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, "value").set;
    setter.call(inputEl, val);
    inputEl.dispatchEvent(new Event("input", { bubbles: true }));
    inputEl.dispatchEvent(new Event("change", { bubbles: true }));
  }

  // Auto-generate Keywords, Aliases, and Sculpt Highlights for any new breed
  function autoGenerateBreedFields(breedRaw, speciesKey = "cat") {
    const breed = titleCase(breedRaw || "");
    const lower = breed.toLowerCase();
    const compact = lower.replace(/\s+/g, "");
    const words = lower.split(/\s+/).filter(Boolean);
    const preset = SPECIES_PRESETS[speciesKey] || SPECIES_PRESETS.other;
    const spWord = preset.word || "pet";

    // Check if it matches a built-in default entry first
    const builtin = DEFAULT_CATALOG.find(
      (x) => x.breed.toLowerCase() === lower || x.id === lower.replace(/[^a-z0-9]+/g, "_")
    );
    if (builtin) {
      return {
        matchKeys: builtin.matchKeys,
        aliases: builtin.aliases,
        sculptHighlights: builtin.sculptHighlights
      };
    }

    const keys = new Set([lower]);
    if (compact !== lower) keys.add(compact);
    if (words.length >= 2 && words[0].length >= 4 && !/^(domestic|british|american|german|french|english|exotic)$/i.test(words[0])) {
      keys.add(words[0]);
    }

    const aliases = new Set();
    if (compact !== lower) aliases.add(compact);
    if (!lower.endsWith("s")) aliases.add(`${lower}s`);
    if (spWord && !lower.includes(spWord)) aliases.add(`${lower} ${spWord}`);
    if (speciesKey === "dog") aliases.add("puppy", "canine");
    if (speciesKey === "cat") aliases.add("kitty", "feline");

    const subject = spWord && !lower.includes(spWord) ? `${breed} ${spWord}` : breed;
    const highlights = `distinctive silhouette, recognizable features, and gentle seated posture of a ${subject}`;

    return {
      matchKeys: [...keys].filter(Boolean).join(", "),
      aliases: [...aliases].filter(Boolean).join(", "),
      sculptHighlights: highlights
    };
  }

  // --- Persistence (localStorage + IndexedDB for Directory Handle) ---
  const loadBrief = () => {
    try {
      return { ...DEFAULT_BRIEF, ...JSON.parse(localStorage.getItem(STATE_KEY) || "{}") };
    } catch {
      return { ...DEFAULT_BRIEF };
    }
  };
  const saveBrief = (b) => {
    try {
      localStorage.setItem(STATE_KEY, JSON.stringify(b));
    } catch {}
  };

  // Auto-merges any newly added DEFAULT_CATALOG breeds into saved catalog
  const loadCatalog = () => {
    try {
      const saved = JSON.parse(localStorage.getItem(CATALOG_KEY) || "null");
      if (Array.isArray(saved) && saved.length) {
        const byId = new Map(saved.map((x) => [x.id, x]));
        let changed = false;
        for (const def of DEFAULT_CATALOG) {
          if (!byId.has(def.id)) {
            saved.push({ ...def });
            changed = true;
          } else {
            const cur = byId.get(def.id);
            if (!cur.species) {
              cur.species = def.species;
              changed = true;
            }
            if (!cur.aliases && def.aliases) {
              cur.aliases = def.aliases;
              changed = true;
            }
            if (!cur.sculptHighlights && def.sculptHighlights) {
              cur.sculptHighlights = def.sculptHighlights;
              changed = true;
            }
          }
        }
        if (changed) saveCatalog(saved);
        return saved;
      }
    } catch {}
    const fresh = DEFAULT_CATALOG.map((x) => ({ ...x }));
    saveCatalog(fresh);
    return fresh;
  };
  const saveCatalog = (cat) => {
    try {
      localStorage.setItem(CATALOG_KEY, JSON.stringify(cat));
    } catch {}
  };

  const loadCategories = () => {
    try {
      const saved = JSON.parse(localStorage.getItem(CATS_KEY) || "null");
      if (Array.isArray(saved) && saved.length) return saved;
    } catch {}
    return [...DEFAULT_CATEGORIES];
  };
  const saveCategories = (cats) => {
    try {
      localStorage.setItem(CATS_KEY, JSON.stringify(cats));
    } catch {}
  };

  const loadCache = () => {
    try {
      const raw = JSON.parse(localStorage.getItem(CACHE_KEY) || "{}");
      const now = Date.now();
      for (const k of Object.keys(raw)) {
        if (!raw[k] || now - raw[k].ts > CACHE_TTL_MS) delete raw[k];
      }
      return raw;
    } catch {
      return {};
    }
  };
  const saveCache = (cache) => {
    try {
      localStorage.setItem(CACHE_KEY, JSON.stringify(cache));
    } catch {}
  };

  const loadPipeline = () => {
    try {
      return JSON.parse(sessionStorage.getItem(PIPELINE_KEY) || "null");
    } catch {
      return null;
    }
  };
  const savePipeline = (p) => {
    try {
      if (p) sessionStorage.setItem(PIPELINE_KEY, JSON.stringify(p));
      else sessionStorage.removeItem(PIPELINE_KEY);
    } catch {}
  };

  function openIDB() {
    return new Promise((resolve, reject) => {
      const req = indexedDB.open(IDB_NAME, 1);
      req.onupgradeneeded = () => {
        if (!req.result.objectStoreNames.contains(IDB_STORE)) {
          req.result.createObjectStore(IDB_STORE);
        }
      };
      req.onsuccess = () => resolve(req.result);
      req.onerror = () => reject(req.error);
    });
  }

  async function saveDirHandle(handle) {
    const db = await openIDB();
    return new Promise((resolve, reject) => {
      const tx = db.transaction(IDB_STORE, "readwrite");
      tx.objectStore(IDB_STORE).put(handle, "uploadDir");
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error);
    });
  }

  async function loadDirHandle() {
    try {
      const db = await openIDB();
      return await new Promise((resolve, reject) => {
        const tx = db.transaction(IDB_STORE, "readonly");
        const req = tx.objectStore(IDB_STORE).get("uploadDir");
        req.onsuccess = () => resolve(req.result || null);
        req.onerror = () => reject(req.error);
      });
    } catch {
      return null;
    }
  }

  // --- Filename Parser & Upload Folder Scanner ---
  function parse3mfMetadata(filename, catalog) {
    const base = String(filename || "").replace(/\.3mf$/i, "");
    const normalized = base.replace(/[_-]+/g, " ").replace(/\s+/g, " ").trim();
    const normLower = ` ${normalized.toLowerCase()} `;

    const kgM = base.match(/(\d+(?:\.\d+)?)\s*kg/i);
    const lbsM = base.match(/(\d+(?:\.\d+)?)\s*lbs?/i);
    const mlM = base.match(/(\d+(?:\.\d+)?)\s*ml/i);
    const flozM = base.match(/(\d+(?:\.\d+)?)\s*fl\s*\.?\s*oz/i);

    let parsedWeight = "";
    if (kgM && lbsM) parsedWeight = `${kgM[1]} kg (${lbsM[1]} lbs)`;
    else if (kgM) parsedWeight = `${kgM[1]} kg`;
    else if (lbsM) parsedWeight = `${lbsM[1]} lbs`;

    let parsedCapacity = "";
    if (mlM && flozM) parsedCapacity = `${mlM[1]} ml (${flozM[1]} fl oz)`;
    else if (mlM) parsedCapacity = `${mlM[1]} ml`;
    else if (flozM) parsedCapacity = `${flozM[1]} fl oz`;

    // Match strictly against Breed + Match Keywords (longest match wins; avoids alias collisions)
    let bestMatch = null;
    let bestScore = 0;
    for (const entry of catalog) {
      const keys = [entry.breed, ...(entry.matchKeys || "").split(",")]
        .map((k) => k.trim().toLowerCase())
        .filter((k) => k.length >= 3);

      for (const k of keys) {
        const paddedHit = normLower.includes(` ${k} `);
        const substrHit = normLower.includes(k);
        if (paddedHit || substrHit) {
          const score = k.length * 10 + (paddedHit ? 5 : 0);
          if (score > bestScore) {
            bestScore = score;
            bestMatch = entry;
          }
        }
      }
    }

    let fallbackBreed = normalized
      .replace(/\d+(?:\.\d+)?\s*(kg|lbs?|ml|fl\s*\.?\s*oz)/gi, "")
      .replace(/\b(complete|blank|and|lid|urn|cat|dog|memorial|v\d+)\b/gi, "")
      .replace(/\s+/g, " ")
      .trim();

    return {
      entry: bestMatch,
      breed: bestMatch ? bestMatch.breed : titleCase(fallbackBreed) || "Unknown Breed",
      parsedWeight,
      parsedCapacity
    };
  }

  async function scanUploadDirectory(dirHandle, allowPrompt = false) {
    let perm = await dirHandle.queryPermission({ mode: "read" });
    if (perm !== "granted") {
      if (!allowPrompt) throw new Error("PERMISSION_REQUIRED");
      perm = await dirHandle.requestPermission({ mode: "read" });
      if (perm !== "granted") throw new Error("Folder read permission denied.");
    }

    const result = {
      dirName: dirHandle.name,
      file3mf: null,
      cover1: null,
      cover2: null,
      video: null,
      realMain: null,
      realOthers: []
    };

    const IMG_RE = /\.(jpe?g|png|webp|jfif)$/i;
    const VID_RE = /\.(mp4|mov)$/i;
    const REAL_DIR_RE = /^(real[\s_-]*(photos?|pictures?|pics?|images?)|photos?|pictures?)$/i;

    for await (const [name, handle] of dirHandle.entries()) {
      const cleanName = name.trim();
      const lower = cleanName.toLowerCase();

      if (handle.kind === "file") {
        if (/\.3mf$/i.test(lower) && !result.file3mf) {
          result.file3mf = await handle.getFile();
        } else if (/^cover[\s_-]*1(\.[a-z0-9]+)+$/i.test(lower) && IMG_RE.test(lower)) {
          result.cover1 = await handle.getFile();
        } else if (/^cover[\s_-]*2(\.[a-z0-9]+)+$/i.test(lower) && IMG_RE.test(lower)) {
          result.cover2 = await handle.getFile();
        } else if (VID_RE.test(lower) && !result.video) {
          result.video = await handle.getFile();
        }
      } else if (handle.kind === "directory" && REAL_DIR_RE.test(cleanName)) {
        for await (const [pName, pHandle] of handle.entries()) {
          if (pHandle.kind !== "file") continue;
          const file = await pHandle.getFile();
          const isImage = IMG_RE.test(pName) || (file.type && file.type.startsWith("image/"));
          if (!isImage) continue;

          if (/^main(\.[a-z0-9]+)+$/i.test(pName.trim())) {
            result.realMain = file;
          } else {
            result.realOthers.push(file);
          }
        }
      }
    }

    for (let i = result.realOthers.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [result.realOthers[i], result.realOthers[j]] = [result.realOthers[j], result.realOthers[i]];
    }

    return result;
  }

  // --- MakerWorld DOM, Formik & File Injection Helpers ---
  function isVisible(el) {
    if (!el) return false;
    const style = window.getComputedStyle(el);
    if (style.display === "none" || style.visibility === "hidden" || style.opacity === "0") return false;
    const rect = el.getBoundingClientRect();
    return rect.width > 0 && rect.height > 0;
  }

  function getRouteStage() {
    const p = location.pathname;
    if (/\/my\/models\/publish/i.test(p)) return "step1_publish";
    if (/\/my\/models\/drafts\/[^/]+\/createPrintProfile/i.test(p)) return "step3_profile";
    if (/\/my\/models\/drafts\/[^/]+\/edit/i.test(p)) return "step2_model";
    if (/\/my\/models\/[^/]+\/edit/i.test(p)) return "step2_model";
    return "other";
  }

  function findFormik() {
    const nodes = document.querySelectorAll("input, textarea, form, button, .ck-editor__editable");
    const visited = new Set();
    for (const el of nodes) {
      const fk = Object.keys(el).find((k) => k.startsWith("__reactFiber$") || k.startsWith("__reactInternalInstance$"));
      if (!fk) continue;
      let f = el[fk];
      for (let i = 0; i < 65 && f; i++, f = f.return) {
        if (visited.has(f)) break;
        visited.add(f);
        const v = f.memoizedProps?.value;
        if (v && typeof v.setFieldValue === "function" && v.values && typeof v.values === "object") {
          if ("title" in v.values || "tags" in v.values || "profileSummary" in v.values || "model3Mf" in v.values) {
            return v;
          }
        }
      }
    }
    return null;
  }

  function findMountedCKEditors() {
    const map = { summary: null, profileSummary: null, all: [] };
    const nodes = [...document.querySelectorAll(".ck-editor__editable")].filter((el) => el.ckeditorInstance);
    const stage = getRouteStage();

    for (const el of nodes) {
      if (!isVisible(el)) continue;
      map.all.push(el.ckeditorInstance);

      let contextText = "";
      let p = el.parentElement;
      for (let i = 0; i < 6 && p; i++, p = p.parentElement) {
        const txt = p.innerText || "";
        if (/Print Profile Description|Description/i.test(txt)) {
          contextText = txt;
          break;
        }
      }
      if (/Print Profile Description/i.test(contextText)) map.profileSummary = el.ckeditorInstance;
      else if (/\bDescription\b/i.test(contextText)) map.summary = el.ckeditorInstance;
    }

    if (map.all.length === 1 && !map.summary && !map.profileSummary) {
      if (stage === "step3_profile") map.profileSummary = map.all[0];
      else map.summary = map.all[0];
    }
    return map;
  }

  function getAncestorText(el, maxDepth = 8) {
    let text = "";
    let p = el.parentElement;
    for (let i = 0; i < maxDepth && p; i++, p = p.parentElement) {
      const t = (p.innerText || "").replace(/\s+/g, " ").trim();
      if (t.length > text.length && t.length < 400) text = t;
    }
    return text;
  }

  function findFileInputs() {
    const all = [...document.querySelectorAll('input[type="file"]')].filter(
      (el) => !el.closest(`#${ROOT_ID}`) && !el.classList.contains("ck-hidden")
    );

    const out = {
      file3mf: null,
      cover43: null,
      cover34: null,
      video: null,
      realPhotos: null,
      designPhotos: null,
      profilePhotos: null
    };

    const multiImageInputs = [];

    for (const el of all) {
      const acc = (el.accept || "").toLowerCase();
      const ctx = getAncestorText(el, 7);

      if (acc === ".3mf" || (/\.3mf/.test(acc) && !/\.stl/.test(acc))) {
        if (!out.file3mf) out.file3mf = el;
      } else if (/video\/mp4/i.test(acc) || /add video/i.test(ctx)) {
        if (!out.video) out.video = el;
      } else if (/image\//.test(acc) && !el.multiple) {
        if (/4:3/i.test(ctx) && !out.cover43) out.cover43 = el;
        else if (/3:4/i.test(ctx) && !out.cover34) out.cover34 = el;
      } else if (/image\//.test(acc) && el.multiple) {
        multiImageInputs.push({ el, ctx });
      }
    }

    if (getRouteStage() === "step3_profile") {
      out.profilePhotos = multiImageInputs[0]?.el || null;
    } else {
      for (const item of multiImageInputs) {
        const deepCtx = getAncestorText(item.el, 11);
        if (/real|actual|printed|physical/i.test(deepCtx) && !out.realPhotos) {
          out.realPhotos = item.el;
        } else if (/model picture|render|gallery|other picture/i.test(deepCtx) && !out.designPhotos) {
          out.designPhotos = item.el;
        }
      }
      if (!out.realPhotos && multiImageInputs.length >= 2) {
        out.realPhotos = multiImageInputs[0].el;
        out.designPhotos = multiImageInputs[1].el;
      } else if (!out.realPhotos && multiImageInputs.length === 1) {
        out.realPhotos = multiImageInputs[0].el;
      }
    }

    return out;
  }

  function injectFilesToInput(inputEl, files) {
    if (!inputEl) throw new Error("Target file input not found on page.");
    const list = Array.isArray(files) ? files : [files];
    const dt = new DataTransfer();
    for (const f of list) dt.items.add(f);

    const nativeSetter = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, "files").set;
    nativeSetter.call(inputEl, dt.files);
    inputEl.dispatchEvent(new Event("input", { bubbles: true }));
    inputEl.dispatchEvent(new Event("change", { bubbles: true }));
  }

  function findActionButton(regex) {
    const btns = [...document.querySelectorAll("button")].filter(
      (b) => !b.closest(`#${ROOT_ID}`) && isVisible(b)
    );
    return btns.find((b) => regex.test((b.innerText || "").replace(/\s+/g, " ").trim())) || null;
  }

  function findCoverModalSubmitButton() {
    const SUBMIT_RE = /^(submit|ok|confirm|save|apply|done|crop)$/i;
    const COVER_HEAD_RE = /(web\/app\s*cover|cover\s*(4:3|3:4)|crop\s*(image|cover))/i;

    const pickButton = (container) => {
      const candidates = [...container.querySelectorAll('button, [role="button"], a, div, span')].filter(
        (el) =>
          !el.closest(`#${ROOT_ID}`) &&
          isVisible(el) &&
          !el.disabled &&
          el.getAttribute("aria-disabled") !== "true"
      );
      return (
        candidates.find((el) => el.tagName === "BUTTON" && SUBMIT_RE.test((el.innerText || "").trim())) ||
        candidates.find((el) => el.getAttribute("role") === "button" && SUBMIT_RE.test((el.innerText || "").trim())) ||
        candidates.find((el) => SUBMIT_RE.test((el.innerText || "").trim()) && el.children.length === 0) ||
        null
      );
    };

    const modalSelectors = [
      '[role="dialog"]',
      '[role="presentation"]',
      '.MuiDialog-root',
      '.MuiModal-root',
      '.ant-modal-wrap',
      '.ant-modal',
      '[class*="modal" i]',
      '[class*="dialog" i]',
      '[class*="crop" i]'
    ].join(", ");

    const modals = [...document.querySelectorAll(modalSelectors)].filter(
      (m) => !m.closest(`#${ROOT_ID}`) && isVisible(m)
    );
    for (const m of modals) {
      const btn = pickButton(m);
      if (btn) return btn;
    }

    const heading = [...document.querySelectorAll("div, span, h1, h2, h3, h4, p")]
      .filter((el) => !el.closest(`#${ROOT_ID}`) && isVisible(el) && el.children.length <= 2)
      .find((el) => {
        const txt = (el.innerText || "").trim();
        return txt.length > 0 && txt.length < 45 && COVER_HEAD_RE.test(txt);
      });

    if (heading) {
      let container = heading.parentElement;
      for (let i = 0; i < 6 && container && container !== document.body; i++, container = container.parentElement) {
        const btn = pickButton(container);
        if (btn) return btn;
      }
    }

    return null;
  }

  function findDeleteModalConfirmButton() {
    const DEL_HEAD_RE = /delete\s*image|are you sure you want to delete/i;
    const DEL_BTN_RE = /^delete$/i;

    const pickDelete = (container) => {
      const candidates = [...container.querySelectorAll('button, [role="button"]')].filter(
        (el) => !el.closest(`#${ROOT_ID}`) && isVisible(el) && !el.disabled
      );
      return candidates.find((el) => DEL_BTN_RE.test((el.innerText || "").trim())) || null;
    };

    const heading = [...document.querySelectorAll("div, span, h1, h2, h3, h4, p")]
      .filter((el) => !el.closest(`#${ROOT_ID}`) && isVisible(el) && el.children.length <= 2)
      .find((el) => DEL_HEAD_RE.test((el.innerText || "").trim()));

    if (heading) {
      let container = heading.parentElement;
      for (let i = 0; i < 6 && container && container !== document.body; i++, container = container.parentElement) {
        const btn = pickDelete(container);
        if (btn) return btn;
      }
    }
    return null;
  }

  // --- Step 2 BOM Filaments Automation ---
  async function applyBomFilaments(logAuto, isAborted) {
    const f = findFormik();
    if (!f) return;

    const existingJson = JSON.stringify(f.values.bomsOfFilaments || []);
    if (DEFAULT_BOM_FILAMENTS.every((item) => existingJson.includes(item.code))) {
      logAuto("✓ BOM PLA Matte filaments already added.");
      return;
    }

    logAuto("Adding PLA Matte BOM filaments (Charcoal 11101, Ivory White 11100, Ash Gray 11102)...");

    if (!f.values.bomsNeeded) {
      f.setFieldValue("bomsNeeded", true, true);
      await sleep(500);
    }

    const findAddFilamentsBtn = () =>
      [...document.querySelectorAll('button, [role="button"], div, span')]
        .filter((el) => !el.closest(`#${ROOT_ID}`) && isVisible(el))
        .find((el) => /^\+?\s*Add more filaments$/i.test((el.innerText || "").replace(/\s+/g, " ").trim()));

    if (!findAddFilamentsBtn()) {
      const bomHeader = [...document.querySelectorAll("div, span, h2, h3, h4, p, label")]
        .filter((el) => !el.closest(`#${ROOT_ID}`) && isVisible(el))
        .find((el) => /^Add Bill of Materials$/i.test((el.innerText || "").trim()));
      if (bomHeader) {
        let row = bomHeader.parentElement;
        for (let i = 0; i < 3 && row; i++, row = row.parentElement) {
          const sw = row.querySelector('[role="switch"], button, input[type="checkbox"]');
          if (sw && sw !== bomHeader) {
            sw.click();
            await sleep(600);
            break;
          }
        }
      }
    }

    const addFilBtn = await waitUntil(() => findAddFilamentsBtn(), { timeoutMs: 8000, isAborted }).catch(() => null);
    if (!addFilBtn) {
      logAuto("⚠ Could not find '+ Add more filaments' button; skipping BOM.");
      return;
    }

    addFilBtn.scrollIntoView({ block: "center" });
    await sleep(300);
    addFilBtn.click();
    await sleep(600);

    let searchInput = null;
    let filSection = addFilBtn.parentElement;
    for (let i = 0; i < 6 && filSection && filSection !== document.body; i++, filSection = filSection.parentElement) {
      const inputs = [...filSection.querySelectorAll('input:not([type="checkbox"]):not([type="radio"]):not([type="file"]):not([type="hidden"])')]
        .filter((el) => !el.closest(`#${ROOT_ID}`) && isVisible(el));
      if (inputs.length) {
        searchInput = inputs[inputs.length - 1];
        break;
      }
    }

    let selectedCount = 0;
    for (const item of DEFAULT_BOM_FILAMENTS) {
      if (isAborted && isAborted()) throw new Error("ABORTED");

      if (searchInput) {
        searchInput.focus();
        searchInput.click();
        setReactInputValue(searchInput, item.code);
        await sleep(650);
      }

      const findOptionRow = () => {
        const candidates = [...document.querySelectorAll("label, li, div, span")].filter((el) => {
          if (el.closest(`#${ROOT_ID}`) || !isVisible(el)) return false;
          const txt = (el.innerText || "").replace(/\s+/g, " ").trim();
          if (!txt || txt.length > 130) return false;
          return txt.includes(item.code) && item.spoolRe.test(txt) && !/refill/i.test(txt);
        });
        if (!candidates.length) return null;
        candidates.sort((a, b) => (a.innerText || "").length - (b.innerText || "").length);
        return candidates.find((el) => el.querySelector('input[type="checkbox"], [role="checkbox"]')) || candidates[0];
      };

      const row = await waitUntil(() => findOptionRow(), { timeoutMs: 5000, intervalMs: 250, isAborted }).catch(() => null);
      if (row) {
        const cb = row.querySelector('input[type="checkbox"]');
        const isChecked = Boolean(cb?.checked || row.getAttribute("aria-checked") === "true" || row.querySelector('[aria-checked="true"]'));
        if (!isChecked) {
          (cb || row).click();
          await sleep(350);
        }
        selectedCount++;
        logAuto(`  ✓ Selected PLA Matte ${item.label} (${item.code})`);
      } else {
        logAuto(`  ⚠ Could not locate PLA Matte ${item.label} (${item.code}) in dropdown.`);
      }
    }

    await sleep(350);
    const confirmBtn = findActionButton(/^Confirm$/i);
    if (confirmBtn) {
      confirmBtn.click();
      await waitUntil(
        () => {
          const cur = findFormik();
          return (cur?.values?.bomsOfFilaments?.length || 0) >= Math.max(1, selectedCount) || !findActionButton(/^Confirm$/i);
        },
        { timeoutMs: 10000, isAborted }
      ).catch(() => {});
      logAuto(`✓ BOM filaments confirmed (${findFormik()?.values?.bomsOfFilaments?.length || selectedCount} added).`);
    } else {
      logAuto("⚠ BOM 'Confirm' button not found.");
    }
  }

  async function removeDefaultProfileCover(profileInput, logAuto, isAborted) {
    const f3 = findFormik();
    const aux = Array.isArray(f3?.values?.auxiliaryPictures) ? f3.values.auxiliaryPictures : [];
    const hasSingleDefaultCover = aux.length === 1 || (aux.length === 0 && Boolean(f3?.values?.profileCover));
    if (!hasSingleDefaultCover) return false;

    logAuto("Detected default cover photo in Print Profile Pictures. Removing it...");

    let clickedDeleteIcon = false;
    if (profileInput) {
      let gallery = profileInput.parentElement;
      let thumbImg = null;
      for (let i = 0; i < 7 && gallery && gallery !== document.body; i++, gallery = gallery.parentElement) {
        const imgs = [...gallery.querySelectorAll("img")].filter((img) => !img.closest(`#${ROOT_ID}`) && isVisible(img));
        if (imgs.length > 0) {
          thumbImg = imgs[0];
          break;
        }
      }

      if (thumbImg) {
        const imgRect = thumbImg.getBoundingClientRect();
        let card = thumbImg.parentElement;
        for (let i = 0; i < 3 && card && card !== gallery; i++) {
          const clickables = [...card.querySelectorAll('button, [role="button"], svg, span, div')].filter((el) => {
            if (el === thumbImg || el.contains(thumbImg) || !isVisible(el)) return false;
            const r = el.getBoundingClientRect();
            return (
              r.width <= 44 &&
              r.height <= 44 &&
              r.right >= imgRect.left + imgRect.width * 0.5 &&
              r.top <= imgRect.top + imgRect.height * 0.5
            );
          });

          if (clickables.length) {
            clickables.sort((a, b) => {
              const ra = a.getBoundingClientRect();
              const rb = b.getBoundingClientRect();
              const scoreA = (imgRect.right - ra.right) + (ra.top - imgRect.top);
              const scoreB = (imgRect.right - rb.right) + (rb.top - imgRect.top);
              return scoreA - scoreB;
            });
            const target = clickables[0];
            const clickEl = target.tagName.toLowerCase() === "svg" && target.parentElement ? target.parentElement : target;
            clickEl.click();
            clickedDeleteIcon = true;
            break;
          }
          card = card.parentElement;
        }
      }
    }

    if (clickedDeleteIcon) {
      const start = Date.now();
      let confirmed = false;
      while (Date.now() - start < 5000) {
        if (isAborted && isAborted()) throw new Error("ABORTED");
        const delBtn = findDeleteModalConfirmButton();
        if (delBtn) {
          await sleep(250);
          logAuto('Confirming "Delete" on Delete Image modal...');
          delBtn.click();
          confirmed = true;
          break;
        }
        await sleep(200);
      }

      if (confirmed) {
        await waitUntil(
          () => {
            const f = findFormik();
            const remaining = Array.isArray(f?.values?.auxiliaryPictures) ? f.values.auxiliaryPictures.length : 0;
            return remaining === 0 && !findDeleteModalConfirmButton();
          },
          { timeoutMs: 15000, isAborted }
        );
        logAuto("✓ Removed default cover photo from Print Profile.");
        await sleep(500);
        return true;
      }
    }

    const fFallback = findFormik();
    if (fFallback) {
      logAuto("Clearing default Print Profile cover via Formik fallback...");
      fFallback.setFieldValue("auxiliaryPictures", [], true);
      fFallback.setFieldValue("profileCover", "", true);
      await sleep(500);
      return true;
    }
    return false;
  }

  function ensureProfileGuidelinesChecked(logAuto) {
    const labelEl = [...document.querySelectorAll("label, div, span")]
      .filter((el) => !el.closest(`#${ROOT_ID}`) && isVisible(el))
      .find((el) => /Print Profile Guidelines/i.test((el.innerText || "").trim()) && (el.innerText || "").length < 180);

    if (!labelEl) return false;

    let container = labelEl;
    let cb = null;
    for (let i = 0; i < 4 && container && container !== document.body; i++, container = container.parentElement) {
      cb = container.querySelector('input[type="checkbox"]');
      if (cb) break;
    }

    if (cb && !cb.checked) {
      logAuto('Checking "Print Profile Guidelines" checkbox...');
      cb.click();
      return true;
    }
    return false;
  }

  async function waitUntil(
    predicate,
    { timeoutMs = 120000, intervalMs = 350, autoConfirmModal = false, onModalClick = null, isAborted } = {}
  ) {
    const start = Date.now();
    let modalFirstSeenAt = 0;
    let lastModalClickAt = 0;

    while (Date.now() - start < timeoutMs) {
      if (isAborted && isAborted()) throw new Error("ABORTED");

      if (autoConfirmModal) {
        const submitBtn = findCoverModalSubmitButton();
        if (submitBtn) {
          const now = Date.now();
          if (!modalFirstSeenAt) modalFirstSeenAt = now;
          if (now - modalFirstSeenAt >= 800 && now - lastModalClickAt >= 3000) {
            const label = (submitBtn.innerText || "Submit").trim();
            submitBtn.click();
            lastModalClickAt = now;
            if (onModalClick) onModalClick(label);
          }
        } else {
          modalFirstSeenAt = 0;
        }
      }

      const val = predicate();
      if (val) return val;
      await sleep(intervalMs);
    }
    throw new Error("Timed out waiting for MakerWorld to finish processing.");
  }

  // --- Copy Generators (with Anti-Spam Phrasing Rotation) ---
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
      : [`${fullSubject} Memorial Pet Urn`, `${fullSubject} Memorial Urn`, `${breed} Memorial Urn`, `${breed} Pet Urn`];

    for (const opt of options) {
      if (opt.length <= 50) return opt;
    }
    return options[options.length - 1].slice(0, 50).trim();
  }

  function generateUrnWriteups(b) {
    const preset = SPECIES_PRESETS[b.species] || SPECIES_PRESETS.other;
    const spLower = preset.word || "pet";
    const breedClean = titleCase(b.breed) || "Breed";
    const hasSp = preset.word && breedClean.toLowerCase().includes(preset.word);
    const subjectFull = hasSp || !preset.word ? breedClean : `${breedClean} ${preset.label}`;
    const subjectLower = hasSp || !preset.word ? breedClean : `${breedClean} ${spLower}`;

    const title = buildUrnTitle(b.breed, b.species, b.includeCustom);
    const highlights = b.sculptHighlights.trim()
      ? b.sculptHighlights.trim()
      : `distinctive silhouette and lifelike features of a ${subjectLower}`;

    // Deterministic rotation seed per breed so consecutive listings vary naturally
    const vIdx = hashString(`${breedClean}|${b.releaseNum || ""}`);
    const closure = b.closureType || "flush screw-on bottom cap with a recessed finger-grip bar";
    const customPhrase = b.includeCustom ? "customizable name engraving on the base and " : "";

    const introTemplates = [
      `A dignified, breed-specific memorial urn sculpted to capture the ${highlights}. Designed to look like a calm matte sculpture rather than a traditional container, it features ${customPhrase}a ${closure} for secure closure.`,
      `Created as a quiet, heartfelt tribute, this ${subjectFull} memorial urn highlights the ${highlights}. Styled to sit naturally on a shelf as a modern matte keepsake, it pairs ${customPhrase}a ${closure} for peace of mind.`,
      `Thoughtfully sculpted to honor the ${highlights}, this ${subjectFull} memorial urn blends the warmth of a decorative figurine with the function of a secure keepsake. It includes ${customPhrase}a ${closure} underneath.`,
      `A serene, minimalist memorial keepsake sculpted around the ${highlights}. Crafted to display like a timeless ceramic-style statue in your home, it combines ${customPhrase}a ${closure} for a neat, flush seal.`
    ];
    const introParagraph = introTemplates[vIdx % introTemplates.length];

    const relNum = String(b.releaseNum || "").trim();
    const prevList = String(b.previousReleases || "").trim();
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

    const sampleName = b.sampleName.trim();
    const hasName = b.includeCustom && Boolean(sampleName);
    const supportsNote =
      b.supports === "none"
        ? "**Not required.** Bambu Studio will flag minor overhang warnings—these can be **safely ignored**. Adding supports significantly increases print time and surface cleanup, whereas printing support-free leaves only tiny underside blemishes that clean up in seconds by hand."
        : "**Tree supports (build plate only)** are recommended for clean overhangs and easy removal.";

    const supportsBullet =
      b.supports === "none"
        ? "• **Support-Free Design:** Engineered to print cleanly without supports."
        : "• **Clean Support Geometry:** Designed to print cleanly with light tree supports.";

    const customFeature = b.includeCustom
      ? "• **Editable Name in Bambu Studio:** Personalize the curved base with your pet's name in seconds (no CAD software required).\n"
      : "";

    const customSection = b.includeCustom
      ? [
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
        ].join("\n")
      : "";

    const otherBreedPrompt = b.species === "dog" ? "dog or cat breed" : "cat or dog breed";
    const exploreVariants = [
      `Looking for another breed? Browse my profile for the rest of the series (${b.seriesPlanned || "over two dozen"} breed-specific urns and counting). **Leave a comment with your pet's breed** to help decide which ones I sculpt next.`,
      `Want to see a different ${otherBreedPrompt}? Check out the other memorial urns on my profile and **drop your breed request in the comments**—community requests guide every new release.`
    ];
    const prevExplore = exploreVariants[vIdx % exploreVariants.length];

    const descParts = [
      introParagraph,
      seriesLine,
      [
        "## KEY FEATURES",
        customFeature.trimEnd(),
        `• **Secure Screw-On Cap:** Features clean internal threads and a ${closure} so it twists shut neatly. (Add a small drop of superglue or silicone to the threads if you prefer a permanent seal.)`,
        supportsBullet,
        "• **Rescalable Capacity:** Easily adjust the overall size in Bambu Studio to fit your pet."
      ]
        .filter(Boolean)
        .join("\n"),
      [
        "## CAPACITY & SIZING",
        `• **Default Capacity:** ~${b.capacity} — ideal for a ${spLower} with a live weight of approximately **${b.petWeight}**.`,
        "• **Scaling Tip:** If you scale the model up or down for a larger or smaller pet, make sure to **select and scale both the urn and the screw-on cap together** by the exact same percentage so the threads remain a smooth fit."
      ].join("\n"),
      customSection,
      [
        "## PRINT SETTINGS & RECOMMENDATIONS",
        `• **Recommended Filament:** **${b.filament}** delivers a refined ceramic-like finish that brings out the sculpted details best.`,
        `• **Supports:** ${supportsNote}`,
        b.extraFineHours
          ? `• **Extra-Fine Profile (~${b.extraFineHours} hours):** Used for the photos shown—recommended for the sharpest detail on the face, sculpted texture, and smooth threads.`
          : "",
        b.standardHours
          ? `• **Standard Profile (~${b.standardHours} hours):** A great choice if you need a faster print.`
          : ""
      ]
        .filter(Boolean)
        .join("\n"),
      `## EXPLORE THE SERIES & REQUEST YOUR PET'S BREED\n${prevExplore}`,
      b.includeBoostInDesc ? `## SUPPORT THE SERIES\n${DEFAULT_BOOST_TEXT}` : ""
    ].filter(Boolean);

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
    let communityPost = postTemplates[vIdx % postTemplates.length];
    if (communityPost.length > 500) communityPost = communityPost.slice(0, 500);

    const profileDesc = [
      b.extraFineHours
        ? `**Extra-Fine Detail Profile (~${b.extraFineHours} hours)** — tuned for smooth sculpting, crisp details, and clean cap threads.`
        : `**Recommended Detail Profile** — tuned for smooth sculpting, crisp details, and clean cap threads.`,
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

    return {
      title,
      categoryId: 405,
      description: descParts.join("\n\n"),
      communityPost,
      profileDescription: profileDesc
    };
  }

  function generateGeneralWriteups(b) {
    const title = (b.genName || "Untitled 3D Print Model").trim().slice(0, 50);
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
      ]
        .filter(Boolean)
        .join("\n"),
      b.includeBoostInDesc ? `## SUPPORT MY WORK\n${DEFAULT_BOOST_TEXT}` : ""
    ].filter(Boolean);

    const pitch = (b.genPostPitch || "").trim();
    const communityPost = (
      pitch ||
      `Just uploaded my new ${title}! ${b.genSupports === "none" ? "Prints cleanly without supports." : "Ready to print."} Let me know what you think or what variation you'd like to see next in the comments!`
    ).slice(0, 500);

    const profileDesc = [
      b.genProfileNotes.trim() || `**Tested Print Profile**${b.genPrintTime.trim() ? ` (${b.genPrintTime.trim()})` : ""} — verified for clean surfaces and reliable tolerances.`,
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

  // --- Tag Verification Engine ---
  const getCount = (item) => {
    const entries = Object.entries(item);
    const named = entries.find(
      ([k, v]) => /count|num|total|cnt|hot|freq|used|model|design/i.test(k) && v !== "" && v !== null && !isNaN(Number(v))
    );
    if (named) return Number(named[1]);
    const fallback = entries.find(
      ([k, v]) => typeof v === "number" && Number.isFinite(v) && !/^(id|.*id|type|code|status|index|rank)$/i.test(k)
    );
    return fallback ? fallback[1] : 0;
  };

  const extractItems = (obj, out) => {
    if (!obj) return;
    if (Array.isArray(obj)) {
      for (const item of obj) {
        if (typeof item === "string") {
          const t = cleanText(item);
          if (t) out.push({ tag: t, count: 0 });
        } else if (item && typeof item === "object") {
          const raw = item.name ?? item.tag ?? item.tagName ?? item.keyword ?? item.label ?? item.text ?? item.value;
          if (typeof raw === "string") {
            const t = cleanText(raw);
            if (t) out.push({ tag: t, count: getCount(item) });
          } else {
            extractItems(Object.values(item), out);
          }
        }
      }
    } else if (typeof obj === "object") {
      extractItems(Object.values(obj), out);
    }
  };

  function buildTagPlan(brief) {
    const dedupe = (arr) => {
      const seen = new Set();
      return arr.filter((t) => {
        const k = t.trim().toLowerCase();
        if (!k || seen.has(k)) return false;
        seen.add(k);
        return true;
      });
    };

    if (brief.mode === "general") {
      const seeds = dedupe(
        [brief.genName, ...String(brief.genSeeds || "").split(",")].map((s) => s.trim()).filter(Boolean)
      );
      return {
        discoverSeeds: seeds,
        candidates: seeds.map((term) => ({ term, tier: "breed" })),
        filterJunk: false
      };
    }

    const preset = SPECIES_PRESETS[brief.species] || SPECIES_PRESETS.other;
    const spWord = preset.word;
    const breedTerms = [brief.breed, ...String(brief.aliases || "").split(",")].map((s) => s.trim()).filter(Boolean);

    const breedCore = [];
    for (const term of breedTerms) {
      const lower = term.toLowerCase();
      breedCore.push(term);
      if (spWord && !lower.includes(spWord)) {
        breedCore.push(`${term} ${spWord}`);
        breedCore.push(`${term} ${spWord} urn`);
        breedCore.push(`${term} ${spWord} 3d print`);
        breedCore.push(`${term} ${spWord} breed`);
      }
      breedCore.push(`${term} urn`, `${term} memorial`, `${term} statue`, `${term} figurine`, `${term} bust`);
    }

    const tierBreed = dedupe(breedCore);
    const breedSet = new Set(tierBreed.map((t) => t.toLowerCase()));
    const tierCore = dedupe([
      ...preset.core,
      ...SHARED_URN_CORE,
      ...(brief.includeCustom ? CUSTOM_CORE : [])
    ]).filter((t) => !breedSet.has(t.toLowerCase()));
    const coreSet = new Set([...breedSet, ...tierCore.map((t) => t.toLowerCase())]);
    const tierExtra = dedupe([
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
      filterJunk: true
    };
  }

  async function verifyTags(plan, onProgress) {
    const cache = loadCache();
    const toQuery = [];
    const seedSet = new Set(plan.discoverSeeds.map((s) => s.toLowerCase()));

    for (const c of plan.candidates) {
      const key = c.term.toLowerCase();
      if (!cache[key]) toQuery.push(c.term);
    }

    let queried = 0;
    for (let i = 0; i < toQuery.length; i += 6) {
      const batch = toQuery.slice(i, i + 6);
      await Promise.all(
        batch.map(async (term) => {
          const key = term.toLowerCase();
          try {
            const res = await fetch(`${SUGGEST_URL}?keyword=${encodeURIComponent(term)}&type=design_tag`, {
              credentials: "include"
            });
            if (!res.ok) return;
            const items = [];
            extractItems(await res.json(), items);

            const byKey = new Map();
            for (const it of items) {
              const k = it.tag.toLowerCase();
              const prev = byKey.get(k);
              if (!prev || it.count > prev.count) byKey.set(k, it);
            }
            const exact = byKey.get(key);
            const bonus = seedSet.has(key)
              ? [...byKey.values()].filter(
                  (it) => it.tag.toLowerCase() !== key && (!plan.filterJunk || !JUNK_BONUS_RE.test(it.tag))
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
        })
      );
      queried += batch.length;
      if (onProgress) onProgress(queried, toQuery.length);
      if (i + 6 < toQuery.length) await sleep(80);
    }
    saveCache(cache);

    const verifiedMap = new Map();
    const tierRank = { breed: 0, core: 1, extra: 2 };
    for (const c of plan.candidates) {
      const entry = cache[c.term.toLowerCase()];
      if (entry && entry.exists) {
        const k = entry.tag.toLowerCase();
        if (!verifiedMap.has(k)) verifiedMap.set(k, { tag: entry.tag, count: entry.count, tier: c.tier });
      }
    }

    const bonusList = [];
    for (const seed of plan.discoverSeeds) {
      const entry = cache[seed.toLowerCase()];
      if (entry && Array.isArray(entry.bonus)) {
        for (const b of entry.bonus) {
          const k = b.tag.toLowerCase();
          if (!verifiedMap.has(k) && !bonusList.some((x) => x.tag.toLowerCase() === k)) {
            bonusList.push({ tag: b.tag, count: b.count, tier: "bonus" });
          }
        }
      }
    }

    return {
      verified: [...verifiedMap.values()].sort((a, b) => tierRank[a.tier] - tierRank[b.tier] || b.count - a.count),
      bonus: bonusList.sort((a, b) => b.count - a.count),
      cachedHits: plan.candidates.length - toQuery.length,
      apiCalls: toQuery.length
    };
  }

  // --- Form Text Injection ---
  function applyTagsToFormik(newTags, mode = "replace") {
    const formik = findFormik();
    if (!formik) throw new Error("Form not ready.");
    const existing = Array.isArray(formik.values.tags) ? formik.values.tags : [];
    const source = mode === "merge" ? [...existing, ...newTags] : newTags;
    const seen = new Set();
    const finalList = [];
    for (const t of source) {
      const k = t.trim().toLowerCase();
      if (k && !seen.has(k)) {
        seen.add(k);
        finalList.push(t.trim());
      }
    }
    const capped = finalList.slice(0, 50);
    formik.setFieldValue("tags", capped, true);
    return capped.length;
  }

  function applyModelInfoToForm({ title, categoryId, applyCategory, descriptionText, enablePost, communityPost }) {
    const formik = findFormik();
    if (!formik) throw new Error("Form not ready.");
    const updated = [];
    if (title.trim()) {
      formik.setFieldValue("title", title.trim().slice(0, 50), true);
      updated.push("Model Name");
    }
    if (applyCategory && categoryId && !isNaN(Number(categoryId))) {
      formik.setFieldValue("categoryId", Number(categoryId), true);
      updated.push(`Category (${categoryId})`);
    }
    if (descriptionText.trim()) {
      const html = toEditorHtml(descriptionText);
      formik.setFieldValue("summary", html, true);
      const editors = findMountedCKEditors();
      if (editors.summary) editors.summary.setData(html);
      updated.push("Description");
    }
    if (enablePost && communityPost.trim()) {
      formik.setFieldValue("postNeeded", true, true);
      formik.setFieldValue("postContent", communityPost.trim().slice(0, 500), true);
      updated.push("Community Post");
    }
    return updated;
  }

  function applyProfileDescToForm(profileDescText) {
    const formik = findFormik();
    if (!formik) throw new Error("Form not ready.");
    if (!profileDescText.trim()) throw new Error("Print Profile Description is empty.");
    const html = toEditorHtml(profileDescText);
    formik.setFieldValue("profileSummary", html, true);
    const editors = findMountedCKEditors();
    if (editors.profileSummary) {
      editors.profileSummary.setData(html);
      return "Updated Print Profile CKEditor + Formik!";
    }
    return "Saved to Formik profileSummary.";
  }

  // --- UI ---
  const STYLE_ID = "mw-mua-style";
  const ROOT_ID = "mw-mua-root";

  function injectStyles() {
    if (document.getElementById(STYLE_ID)) return;
    const style = document.createElement("style");
    style.id = STYLE_ID;
    style.textContent = `
      #${ROOT_ID} { font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif; font-size: 13px; color: #f1f1f1; }
      #mw-mua-toggle {
        position: fixed; top: 76px; right: 20px; z-index: 99998;
        background: #00ae42; color: #fff; border: none; border-radius: 999px;
        padding: 9px 15px; font-weight: 600; font-size: 13px; cursor: pointer;
        box-shadow: 0 4px 14px rgba(0,0,0,0.45); display: flex; align-items: center; gap: 6px;
      }
      #mw-mua-toggle:hover { background: #00c44b; }
      #mw-mua-panel {
        position: fixed; top: 120px; right: 20px; width: 455px; max-height: calc(100vh - 138px);
        z-index: 99999; background: #1d1e20; border: 1px solid #35373b; border-radius: 12px;
        box-shadow: 0 16px 40px rgba(0,0,0,0.72); display: none; flex-direction: column; overflow: hidden;
      }
      #mw-mua-panel.open { display: flex; }
      .mw-mua-head {
        padding: 10px 14px; background: #26282b; border-bottom: 1px solid #35373b;
        display: flex; align-items: center; justify-content: space-between;
      }
      .mw-mua-head-left { display: flex; align-items: center; gap: 8px; }
      .mw-mua-head strong { font-size: 14px; color: #fff; }
      .mw-mua-step-pill {
        font-size: 10px; padding: 2px 7px; border-radius: 999px;
        background: #14532d; color: #86efac; font-weight: 600;
      }
      .mw-mua-close { background: none; border: none; color: #aaa; font-size: 18px; cursor: pointer; line-height: 1; }
      .mw-mua-close:hover { color: #fff; }
      .mw-mua-tabs { display: flex; background: #18191b; border-bottom: 1px solid #35373b; }
      .mw-mua-tab {
        flex: 1; background: none; border: none; color: #9ca3af; padding: 8px 4px;
        font-size: 11.5px; font-weight: 600; cursor: pointer; border-bottom: 2px solid transparent;
      }
      .mw-mua-tab:hover { color: #e5e7eb; }
      .mw-mua-tab.active { color: #4ade80; border-bottom-color: #00ae42; background: #202226; }
      .mw-mua-pane { padding: 12px 14px; overflow-y: auto; display: none; flex-direction: column; gap: 10px; }
      .mw-mua-pane.active { display: flex; }
      .mw-mua-row { display: flex; gap: 8px; align-items: flex-end; }
      .mw-mua-field { flex: 1; display: flex; flex-direction: column; gap: 4px; }
      .mw-mua-field label {
        font-size: 11px; color: #a9aeb6; text-transform: uppercase; letter-spacing: 0.35px;
        display: flex; justify-content: space-between; align-items: center;
      }
      .mw-mua-input, .mw-mua-select, .mw-mua-textarea {
        background: #141517; border: 1px solid #3c3f44; border-radius: 6px;
        color: #fff; padding: 7px 9px; font-size: 12.5px; width: 100%; box-sizing: border-box;
        font-family: inherit;
      }
      .mw-mua-textarea { resize: vertical; line-height: 1.4; }
      .mw-mua-input:focus, .mw-mua-select:focus, .mw-mua-textarea:focus { outline: none; border-color: #00ae42; }
      .mw-mua-checks { display: flex; gap: 12px; flex-wrap: wrap; align-items: center; font-size: 12px; color: #d6d9de; }
      .mw-mua-checks label { display: flex; align-items: center; gap: 5px; cursor: pointer; text-transform: none; }
      .mw-mua-btn {
        background: #00ae42; color: #fff; border: none; border-radius: 7px;
        padding: 8px 11px; font-weight: 600; font-size: 12.5px; cursor: pointer;
      }
      .mw-mua-btn:hover { background: #00c44b; }
      .mw-mua-btn:disabled { opacity: 0.45; cursor: not-allowed; }
      .mw-mua-btn.secondary { background: #2e3136; color: #e4e6eb; border: 1px solid #44484f; }
      .mw-mua-btn.secondary:hover { background: #3a3e45; }
      .mw-mua-btn.accent { background: #2563eb; }
      .mw-mua-btn.accent:hover { background: #3b82f6; }
      .mw-mua-btn.danger { background: #dc2626; }
      .mw-mua-btn.danger:hover { background: #ef4444; }
      .mw-mua-btn.big { padding: 11px 14px; font-size: 13.5px; }
      .mw-mua-card {
        background: #141517; border: 1px solid #303338; border-radius: 8px;
        padding: 9px 11px; display: flex; flex-direction: column; gap: 6px;
      }
      .mw-mua-kv { display: flex; justify-content: space-between; font-size: 12px; gap: 8px; }
      .mw-mua-kv span:first-child { color: #9ca3af; }
      .mw-mua-kv span:last-child { color: #f3f4f6; text-align: right; word-break: break-word; }
      .mw-mua-log {
        max-height: 150px; overflow-y: auto; background: #101113; border: 1px solid #2c2f34;
        border-radius: 7px; padding: 7px 9px; font-family: ui-monospace, SFMono-Regular, Menlo, monospace;
        font-size: 11px; line-height: 1.45; color: #cbd5e1; white-space: pre-wrap;
      }
      .mw-mua-status { font-size: 12px; color: #9ecbff; min-height: 16px; line-height: 1.35; }
      .mw-mua-status.ok { color: #4ade80; }
      .mw-mua-status.err { color: #f87171; }
      .mw-mua-list {
        max-height: 220px; overflow-y: auto; background: #141517;
        border: 1px solid #303338; border-radius: 8px; padding: 6px;
        display: flex; flex-direction: column; gap: 3px;
      }
      .mw-mua-item {
        display: flex; align-items: center; justify-content: space-between;
        padding: 5px 7px; border-radius: 5px; cursor: pointer; user-select: none;
      }
      .mw-mua-item:hover { background: #23262b; }
      .mw-mua-item-left { display: flex; align-items: center; gap: 6px; }
      .mw-mua-badge {
        font-size: 10px; padding: 1px 6px; border-radius: 999px; font-weight: 600; text-transform: uppercase;
      }
      .mw-mua-badge.breed { background: #164e63; color: #67e8f9; }
      .mw-mua-badge.dog { background: #7c2d12; color: #fdba74; }
      .mw-mua-badge.core { background: #14532d; color: #86efac; }
      .mw-mua-badge.extra { background: #374151; color: #d1d5db; }
      .mw-mua-badge.bonus { background: #4c1d95; color: #d8b4fe; }
      .mw-mua-badge.manual { background: #78350f; color: #fde68a; }
      .mw-mua-count { font-size: 11px; color: #9ca3af; font-variant-numeric: tabular-nums; }
      .mw-mua-char { font-size: 11px; font-weight: 600; color: #4ade80; }
      .mw-mua-char.over { color: #f87171; }
      .mw-mua-meta { display: flex; justify-content: space-between; align-items: center; font-size: 11px; color: #9ca3af; }
      .mw-mua-link { background: none; border: none; color: #9ca3af; text-decoration: underline; cursor: pointer; font-size: 11px; padding: 0; }
      .mw-mua-link:hover { color: #fff; }
      .mw-mua-divider { border: none; border-top: 1px solid #303338; margin: 2px 0; }
      .mw-mua-adv { border: 1px solid #2b2e33; border-radius: 6px; padding: 6px 8px; background: #101113; }
      .mw-mua-adv summary { cursor: pointer; font-size: 11.5px; color: #9ca3af; font-weight: 600; user-select: none; }
      .mw-mua-adv[open] summary { margin-bottom: 8px; color: #e5e7eb; }
    `;
    document.head.appendChild(style);
  }

  let tagItems = [];
  let savedDirHandle = null;
  let pipelineAborted = false;
  let pipelineRunning = false;

  function mountUI() {
    if (document.getElementById(ROOT_ID)) return;
    injectStyles();

    const brief = loadBrief();
    const root = document.createElement("div");
    root.id = ROOT_ID;
    root.innerHTML = `
      <button id="mw-mua-toggle" type="button">🚀 Upload Assistant</button>
      <div id="mw-mua-panel" role="dialog" aria-label="Model Upload Assistant v3.1">
        <div class="mw-mua-head">
          <div class="mw-mua-head-left">
            <strong>Upload Assistant v3.1.0</strong>
            <span id="mw-mua-step" class="mw-mua-step-pill">Step 1</span>
          </div>
          <button class="mw-mua-close" type="button" title="Close">×</button>
        </div>

        <div class="mw-mua-tabs">
          <button class="mw-mua-tab active" data-tab="auto" type="button">⚡ 1-Click</button>
          <button class="mw-mua-tab" data-tab="catalog" type="button">📚 Catalog</button>
          <button class="mw-mua-tab" data-tab="brief" type="button">📝 Brief</button>
          <button class="mw-mua-tab" data-tab="tags" type="button">🏷️ Tags</button>
          <button class="mw-mua-tab" data-tab="fill" type="button">✏️ Fill</button>
        </div>

        <!-- TAB 1: 1-CLICK AUTO UPLOAD -->
        <div class="mw-mua-pane active" data-pane="auto">
          <div class="mw-mua-row">
            <button id="mua-pick-dir" class="mw-mua-btn secondary" type="button" style="flex:1;">📁 Link "Upload" Folder</button>
            <button id="mua-scan-dir" class="mw-mua-btn secondary" type="button">🔍 Scan</button>
          </div>

          <div id="mua-scan-card" class="mw-mua-card">
            <div class="mw-mua-kv"><span>Folder:</span><span id="mua-f-dir">Not linked yet</span></div>
            <div class="mw-mua-kv"><span>Detected Model:</span><span id="mua-f-breed">—</span></div>
            <div class="mw-mua-kv"><span>.3mf File:</span><span id="mua-f-3mf">—</span></div>
            <div class="mw-mua-kv"><span>Covers:</span><span id="mua-f-covers">—</span></div>
            <div class="mw-mua-kv"><span>Real Photos / Video:</span><span id="mua-f-media">—</span></div>
          </div>

          <div class="mw-mua-checks">
            <label><input id="mua-include-bom" type="checkbox" checked /> Include PLA Matte BOM (11101, 11100, 11102)</label>
          </div>

          <div class="mw-mua-checks">
            <span style="color:#a9aeb6; font-size:11px; text-transform:uppercase;">Finish with:</span>
            <label><input type="radio" name="mua-final" value="publish" checked /> <strong>Publish</strong> (Default)</label>
            <label><input type="radio" name="mua-final" value="draft" /> Save to Draft</label>
          </div>

          <div class="mw-mua-row">
            <button id="mua-start-auto" class="mw-mua-btn big" type="button" style="flex:1;">🚀 1-Click Upload</button>
            <button id="mua-stop-auto" class="mw-mua-btn danger big" type="button" style="display:none;">⏹ Stop</button>
          </div>

          <button id="mua-resume-auto" class="mw-mua-btn accent" type="button" style="display:none;">▶ Resume Upload Pipeline</button>

          <div id="mua-auto-log" class="mw-mua-log">Ready. 30 Cat & Dog breeds pre-wired. Link your "Upload" folder and click "1-Click Upload".</div>
        </div>

        <!-- TAB 2: BUILT-IN BREED CATALOG (QUICK-ADD) -->
        <div class="mw-mua-pane" data-pane="catalog">
          <div class="mw-mua-meta">
            <span id="mua-cat-count">Pre-wired breeds</span>
            <button id="mua-cat-new" class="mw-mua-link" type="button">+ New Breed</button>
          </div>
          <div id="mua-cat-list" class="mw-mua-list"></div>

          <div id="mua-cat-editor" class="mw-mua-card" style="display:none;">
            <div class="mw-mua-row">
              <div class="mw-mua-field" style="flex:0.65;">
                <label>Species</label>
                <select id="mc-species" class="mw-mua-select">
                  <option value="cat">Cat</option>
                  <option value="dog">Dog</option>
                  <option value="rabbit">Rabbit</option>
                  <option value="bird">Bird</option>
                  <option value="small">Small Pet</option>
                  <option value="other">Other</option>
                </select>
              </div>
              <div class="mw-mua-field" style="flex:1.25;"><label>Breed</label><input id="mc-breed" class="mw-mua-input" placeholder="e.g. Ragdoll" /></div>
            </div>
            <div class="mw-mua-row">
              <div class="mw-mua-field"><label>Base Name</label><input id="mc-sample" class="mw-mua-input" placeholder="e.g. Lucy" /></div>
              <div class="mw-mua-field" style="flex:0.55;"><label>Rel #</label><input id="mc-rel" class="mw-mua-input" /></div>
            </div>

            <details id="mc-adv" class="mw-mua-adv">
              <summary>Advanced (Auto-Generated — Optional Override)</summary>
              <div style="display:flex; flex-direction:column; gap:7px;">
                <div class="mw-mua-field"><label>Filename Match Keywords</label><input id="mc-keys" class="mw-mua-input" placeholder="Auto-generated from Breed" /></div>
                <div class="mw-mua-row">
                  <div class="mw-mua-field"><label>Fine (hrs)</label><input id="mc-fine" class="mw-mua-input" value="10" /></div>
                  <div class="mw-mua-field"><label>Std (hrs)</label><input id="mc-std" class="mw-mua-input" value="5.5" /></div>
                </div>
                <div class="mw-mua-field"><label>Aliases (for Tags)</label><input id="mc-aliases" class="mw-mua-input" placeholder="Auto-generated if blank" /></div>
                <div class="mw-mua-field"><label>Sculpt Highlights</label><textarea id="mc-hi" class="mw-mua-textarea" rows="2" placeholder="Auto-generated if blank"></textarea></div>
              </div>
            </details>

            <div class="mw-mua-row">
              <button id="mc-save" class="mw-mua-btn" type="button" style="flex:1;">Save Breed</button>
              <button id="mc-del" class="mw-mua-btn danger" type="button">Delete</button>
              <button id="mc-cancel" class="mw-mua-btn secondary" type="button">Cancel</button>
            </div>
          </div>

          <div class="mw-mua-meta">
            <button id="mua-cat-export" class="mw-mua-link" type="button">Export JSON</button>
            <button id="mua-cat-import" class="mw-mua-link" type="button">Import JSON</button>
            <button id="mua-cat-reset" class="mw-mua-link" type="button">Reset Defaults</button>
          </div>
        </div>

        <!-- TAB 3: BRIEF -->
        <div class="mw-mua-pane" data-pane="brief">
          <div class="mw-mua-row">
            <div class="mw-mua-field">
              <label>Template Mode</label>
              <select id="mua-mode" class="mw-mua-select">
                <option value="urn">Pet Memorial Urn Series</option>
                <option value="general">General 3D Model</option>
              </select>
            </div>
          </div>

          <div id="mua-urn-fields" style="display:flex; flex-direction:column; gap:8px;">
            <div class="mw-mua-row">
              <div class="mw-mua-field" style="flex:0.8;">
                <label>Species</label>
                <select id="mua-species" class="mw-mua-select">
                  <option value="cat">Cat</option>
                  <option value="dog">Dog</option>
                  <option value="rabbit">Rabbit</option>
                  <option value="bird">Bird</option>
                  <option value="small">Small Pet</option>
                  <option value="other">Other</option>
                </select>
              </div>
              <div class="mw-mua-field" style="flex:1.4;"><label>Breed</label><input id="mua-breed" class="mw-mua-input" /></div>
              <div class="mw-mua-field" style="flex:0.85;"><label>Base Name</label><input id="mua-sample" class="mw-mua-input" /></div>
            </div>
            <div class="mw-mua-field"><label>Aliases / Spellings</label><input id="mua-aliases" class="mw-mua-input" /></div>
            <div class="mw-mua-field"><label>Sculpt Highlights</label><input id="mua-highlights" class="mw-mua-input" /></div>
            <div class="mw-mua-row">
              <div class="mw-mua-field"><label>Capacity</label><input id="mua-capacity" class="mw-mua-input" /></div>
              <div class="mw-mua-field"><label>Pet Weight</label><input id="mua-weight" class="mw-mua-input" /></div>
            </div>
            <div class="mw-mua-row">
              <div class="mw-mua-field" style="flex:0.55;"><label>Release #</label><input id="mua-release" class="mw-mua-input" /></div>
              <div class="mw-mua-field" style="flex:1.45;"><label>Previous Releases</label><input id="mua-prev" class="mw-mua-input" /></div>
            </div>
            <div class="mw-mua-row">
              <div class="mw-mua-field" style="flex:1.2;">
                <label>Supports</label>
                <select id="mua-supports" class="mw-mua-select">
                  <option value="none">None (ignore overhang warnings)</option>
                  <option value="tree">Tree supports (build plate)</option>
                </select>
              </div>
              <div class="mw-mua-field" style="flex:0.6;"><label>Fine (h)</label><input id="mua-fine" class="mw-mua-input" /></div>
              <div class="mw-mua-field" style="flex:0.6;"><label>Std (h)</label><input id="mua-std" class="mw-mua-input" /></div>
            </div>
            <div class="mw-mua-field"><label>Filament</label><input id="mua-filament" class="mw-mua-input" /></div>
            <div class="mw-mua-checks">
              <label><input id="mua-custom" type="checkbox" /> Editable Name</label>
              <label><input id="mua-statue" type="checkbox" /> Statue / Figurine</label>
              <label><input id="mua-boost" type="checkbox" /> Append Boost Me</label>
            </div>
          </div>

          <div id="mua-gen-fields" style="display:none; flex-direction:column; gap:8px;">
            <div class="mw-mua-field"><label>Model Name (max 50)</label><input id="mua-gen-name" class="mw-mua-input" maxlength="50" /></div>
            <div class="mw-mua-row">
              <div class="mw-mua-field"><label>Saved Category</label><select id="mua-gen-cat" class="mw-mua-select"></select></div>
              <button id="mua-capture-cat" class="mw-mua-btn secondary" type="button">Capture Cat</button>
            </div>
            <div class="mw-mua-field"><label>Short Hook</label><textarea id="mua-gen-hook" class="mw-mua-textarea" rows="2"></textarea></div>
            <div class="mw-mua-field"><label>Key Features (1/line)</label><textarea id="mua-gen-features" class="mw-mua-textarea" rows="3"></textarea></div>
            <div class="mw-mua-field"><label>Assembly Notes</label><textarea id="mua-gen-assembly" class="mw-mua-textarea" rows="2"></textarea></div>
            <div class="mw-mua-row">
              <div class="mw-mua-field"><label>Filament</label><input id="mua-gen-filament" class="mw-mua-input" /></div>
              <div class="mw-mua-field" style="flex:0.75;"><label>Print Time</label><input id="mua-gen-time" class="mw-mua-input" /></div>
            </div>
            <div class="mw-mua-row">
              <div class="mw-mua-field">
                <label>Supports</label>
                <select id="mua-gen-supports" class="mw-mua-select">
                  <option value="none">Support-free</option>
                  <option value="tree">Tree supports</option>
                </select>
              </div>
              <div class="mw-mua-field"><label>Tag Seeds</label><input id="mua-gen-seeds" class="mw-mua-input" /></div>
            </div>
            <div class="mw-mua-field"><label>Profile Notes</label><input id="mua-gen-prof" class="mw-mua-input" /></div>
            <div class="mw-mua-field"><label>Community Post Pitch</label><input id="mua-gen-post" class="mw-mua-input" /></div>
          </div>

          <button id="mua-generate" class="mw-mua-btn" type="button">Generate Write-Ups & Preview →</button>
        </div>

        <!-- TAB 4: TAGS -->
        <div class="mw-mua-pane" data-pane="tags">
          <div class="mw-mua-row">
            <div class="mw-mua-field" style="flex:0.6;"><label>Target Tags</label><input id="mua-tag-limit" class="mw-mua-input" type="number" min="5" max="50" value="35" /></div>
            <button id="mua-verify-tags" class="mw-mua-btn" type="button" style="flex:1.4;">Verify MakerWorld Tags</button>
          </div>
          <div id="mua-tag-status" class="mw-mua-status">Uses Brief or detected Breed to verify tags.</div>
          <div id="mua-tag-list" class="mw-mua-list" style="display:none;"></div>
          <div id="mua-manual-row" class="mw-mua-row" style="display:none;">
            <input id="mua-manual-tag" class="mw-mua-input" placeholder="Add custom tag..." />
            <button id="mua-add-manual" class="mw-mua-btn secondary" type="button">Add</button>
          </div>
          <div class="mw-mua-row">
            <button id="mua-tags-replace" class="mw-mua-btn" type="button" style="flex:1;" disabled>Replace Form Tags</button>
            <button id="mua-tags-merge" class="mw-mua-btn secondary" type="button" disabled>Merge</button>
          </div>
          <div class="mw-mua-meta">
            <span id="mua-tag-counter">Selected: 0 / 50</span>
            <button id="mua-clear-cache" class="mw-mua-link" type="button">Clear Tag Cache</button>
          </div>
        </div>

        <!-- TAB 5: MANUAL FILL -->
        <div class="mw-mua-pane" data-pane="fill">
          <div class="mw-mua-field">
            <label><span>Model Name</span><span id="mua-title-cnt" class="mw-mua-char">0 / 50</span></label>
            <input id="mua-out-title" class="mw-mua-input" />
          </div>
          <div class="mw-mua-checks">
            <label><input id="mua-apply-cat" type="checkbox" checked /> <span id="mua-cat-label">Set Category: Pets (405)</span></label>
            <label><input id="mua-enable-post" type="checkbox" checked /> Enable Community Post</label>
          </div>
          <div class="mw-mua-field"><label>Model Description</label><textarea id="mua-out-desc" class="mw-mua-textarea" rows="5"></textarea></div>
          <div class="mw-mua-field">
            <label><span>Community Post</span><span id="mua-post-cnt" class="mw-mua-char">0 / 500</span></label>
            <textarea id="mua-out-post" class="mw-mua-textarea" rows="3"></textarea>
          </div>
          <div class="mw-mua-field"><label>Print Profile Description</label><textarea id="mua-out-prof" class="mw-mua-textarea" rows="4"></textarea></div>
          <div id="mua-fill-status" class="mw-mua-status">Ready.</div>
          <div class="mw-mua-row">
            <button id="mua-fill-model" class="mw-mua-btn" type="button" style="flex:1;">Fill Model Info</button>
            <button id="mua-fill-prof" class="mw-mua-btn accent" type="button" style="flex:1;">Fill Print Profile</button>
          </div>
          <button id="mua-fill-all" class="mw-mua-btn secondary" type="button">Fill Everything (Text + Tags)</button>
          <hr class="mw-mua-divider" />
          <div class="mw-mua-meta">
            <button id="mua-add-series" class="mw-mua-link" type="button">+ Add Breed to Series History</button>
            <button id="mua-regen" class="mw-mua-link" type="button">Regenerate</button>
          </div>
        </div>
      </div>
    `;
    document.body.appendChild(root);

    const $ = (sel) => root.querySelector(sel);
    const panel = $("#mw-mua-panel");
    const stepPill = $("#mw-mua-step");
    const tabs = [...root.querySelectorAll(".mw-mua-tab")];
    const panes = [...root.querySelectorAll(".mw-mua-pane")];

    const autoLog = $("#mua-auto-log");
    const startAutoBtn = $("#mua-start-auto");
    const stopAutoBtn = $("#mua-stop-auto");
    const resumeAutoBtn = $("#mua-resume-auto");
    const includeBomEl = $("#mua-include-bom");

    const modeEl = $("#mua-mode");
    const urnBox = $("#mua-urn-fields");
    const genBox = $("#mua-gen-fields");
    const genCatEl = $("#mua-gen-cat");

    const outTitle = $("#mua-out-title");
    const outDesc = $("#mua-out-desc");
    const outPost = $("#mua-out-post");
    const outProf = $("#mua-out-prof");
    const applyCatEl = $("#mua-apply-cat");
    const catLabelEl = $("#mua-cat-label");
    const enablePostEl = $("#mua-enable-post");
    const titleCnt = $("#mua-title-cnt");
    const postCnt = $("#mua-post-cnt");
    const fillStatus = $("#mua-fill-status");

    const tagLimitEl = $("#mua-tag-limit");
    const tagStatus = $("#mua-tag-status");
    const tagListEl = $("#mua-tag-list");
    const manualRow = $("#mua-manual-row");
    const manualInput = $("#mua-manual-tag");
    const tagCounter = $("#mua-tag-counter");
    const replaceBtn = $("#mua-tags-replace");
    const mergeBtn = $("#mua-tags-merge");

    let activeCategoryId = 405;
    let editingCatalogId = null;

    const logAuto = (msg, reset = false) => {
      const ts = new Date().toLocaleTimeString([], { hour12: false, hour: "2-digit", minute: "2-digit", second: "2-digit" });
      autoLog.textContent = reset ? `[${ts}] ${msg}` : `${autoLog.textContent}\n[${ts}] ${msg}`;
      autoLog.scrollTop = autoLog.scrollHeight;
    };

    const setStatus = (el, msg, cls = "") => {
      el.textContent = msg;
      el.className = `mw-mua-status ${cls}`;
    };

    const switchTab = (name) => {
      tabs.forEach((t) => t.classList.toggle("active", t.dataset.tab === name));
      panes.forEach((p) => p.classList.toggle("active", p.dataset.pane === name));
      refreshStepBadge();
    };

    const refreshStepBadge = () => {
      const st = getRouteStage();
      const map = {
        step1_publish: ["Step 1: .3mf", "#14532d", "#86efac"],
        step2_model: ["Step 2: Model", "#164e63", "#67e8f9"],
        step3_profile: ["Step 3: Profile", "#1e3a8a", "#93c5fd"],
        other: ["MakerWorld", "#374151", "#d1d5db"]
      };
      const [label, bg, fg] = map[st] || map.other;
      stepPill.textContent = label;
      stepPill.style.background = bg;
      stepPill.style.color = fg;
    };

    const getSelectedFinalAction = () =>
      root.querySelector('input[name="mua-final"]:checked')?.value || "publish";

    const setRunningUI = (running) => {
      pipelineRunning = running;
      startAutoBtn.style.display = running ? "none" : "";
      stopAutoBtn.style.display = running ? "" : "none";
      if (running) resumeAutoBtn.style.display = "none";
    };

    // --- Brief Helpers ---
    const populateCategoryDropdown = (selectedId) => {
      const cats = loadCategories();
      genCatEl.innerHTML =
        `<option value="">Keep current page category</option>` +
        cats.map((c) => `<option value="${c.id}">${esc(c.name)} (${c.id})</option>`).join("");
      if (selectedId) genCatEl.value = String(selectedId);
    };

    const readBriefFromInputs = () => ({
      mode: modeEl.value,
      species: $("#mua-species").value,
      breed: $("#mua-breed").value,
      aliases: $("#mua-aliases").value,
      sampleName: $("#mua-sample").value,
      sculptHighlights: $("#mua-highlights").value,
      capacity: $("#mua-capacity").value,
      petWeight: $("#mua-weight").value,
      releaseNum: $("#mua-release").value,
      previousReleases: $("#mua-prev").value,
      seriesPlanned: brief.seriesPlanned || "over two dozen",
      closureType: brief.closureType || DEFAULT_BRIEF.closureType,
      filament: $("#mua-filament").value,
      supports: $("#mua-supports").value,
      extraFineHours: $("#mua-fine").value,
      standardHours: $("#mua-std").value,
      includeCustom: $("#mua-custom").checked,
      includeStatue: $("#mua-statue").checked,
      includeBoostInDesc: $("#mua-boost").checked,
      includeBom: includeBomEl.checked,
      genName: $("#mua-gen-name").value,
      genCategoryId: genCatEl.value,
      genHook: $("#mua-gen-hook").value,
      genFeatures: $("#mua-gen-features").value,
      genAssembly: $("#mua-gen-assembly").value,
      genFilament: $("#mua-gen-filament").value,
      genSupports: $("#mua-gen-supports").value,
      genPrintTime: $("#mua-gen-time").value,
      genProfileNotes: $("#mua-gen-prof").value,
      genSeeds: $("#mua-gen-seeds").value,
      genPostPitch: $("#mua-gen-post").value,
      tagTarget: Number(tagLimitEl.value) || 35,
      finalAction: getSelectedFinalAction()
    });

    const loadInputsFromBrief = (b) => {
      modeEl.value = b.mode || "urn";
      $("#mua-species").value = b.species || "cat";
      $("#mua-breed").value = b.breed || "";
      $("#mua-aliases").value = b.aliases || "";
      $("#mua-sample").value = b.sampleName || "";
      $("#mua-highlights").value = b.sculptHighlights || "";
      $("#mua-capacity").value = b.capacity || "";
      $("#mua-weight").value = b.petWeight || "";
      $("#mua-release").value = b.releaseNum || "";
      $("#mua-prev").value = b.previousReleases || "";
      $("#mua-filament").value = b.filament || "";
      $("#mua-supports").value = b.supports || "none";
      $("#mua-fine").value = b.extraFineHours || "";
      $("#mua-std").value = b.standardHours || "";
      $("#mua-custom").checked = Boolean(b.includeCustom);
      $("#mua-statue").checked = Boolean(b.includeStatue);
      $("#mua-boost").checked = Boolean(b.includeBoostInDesc);
      includeBomEl.checked = b.includeBom !== false;

      $("#mua-gen-name").value = b.genName || "";
      populateCategoryDropdown(b.genCategoryId);
      $("#mua-gen-hook").value = b.genHook || "";
      $("#mua-gen-features").value = b.genFeatures || "";
      $("#mua-gen-assembly").value = b.genAssembly || "";
      $("#mua-gen-filament").value = b.genFilament || "";
      $("#mua-gen-supports").value = b.genSupports || "none";
      $("#mua-gen-time").value = b.genPrintTime || "";
      $("#mua-gen-prof").value = b.genProfileNotes || "";
      $("#mua-gen-seeds").value = b.genSeeds || "";
      $("#mua-gen-post").value = b.genPostPitch || "";
      tagLimitEl.value = b.tagTarget || 35;

      const radio = root.querySelector(`input[name="mua-final"][value="${b.finalAction || "publish"}"]`);
      if (radio) radio.checked = true;

      urnBox.style.display = modeEl.value === "urn" ? "flex" : "none";
      genBox.style.display = modeEl.value === "urn" ? "none" : "flex";
    };

    const updateCharCounters = () => {
      const tLen = outTitle.value.length;
      titleCnt.textContent = `${tLen} / 50`;
      titleCnt.className = `mw-mua-char ${tLen > 50 ? "over" : ""}`;
      const pLen = outPost.value.length;
      postCnt.textContent = `${pLen} / 500`;
      postCnt.className = `mw-mua-char ${pLen > 500 ? "over" : ""}`;
    };

    const generatePreview = () => {
      const current = readBriefFromInputs();
      saveBrief(current);
      const out = current.mode === "urn" ? generateUrnWriteups(current) : generateGeneralWriteups(current);
      outTitle.value = out.title;
      outDesc.value = out.description;
      outPost.value = out.communityPost;
      outProf.value = out.profileDescription;
      activeCategoryId = out.categoryId;

      if (out.categoryId) {
        const cats = loadCategories();
        const found = cats.find((c) => Number(c.id) === Number(out.categoryId));
        catLabelEl.textContent = `Set Category: ${found ? found.name : "ID"} (${out.categoryId})`;
        applyCatEl.checked = true;
        applyCatEl.disabled = false;
      } else {
        catLabelEl.textContent = "Keep current page category";
        applyCatEl.checked = false;
        applyCatEl.disabled = true;
      }
      updateCharCounters();
      return out;
    };

    function applyDetectedToBrief(meta) {
      const current = readBriefFromInputs();
      current.mode = "urn";
      if (meta.entry) {
        const sp = meta.entry.species || "cat";
        const auto = autoGenerateBreedFields(meta.entry.breed, sp);
        current.species = sp;
        current.breed = meta.entry.breed;
        current.sampleName = meta.entry.sampleName || "";
        current.aliases = meta.entry.aliases || auto.aliases;
        current.sculptHighlights = meta.entry.sculptHighlights || auto.sculptHighlights;
        current.releaseNum = meta.entry.releaseNum || current.releaseNum;
        current.extraFineHours = meta.entry.extraFineHours || "10";
        current.standardHours = meta.entry.standardHours || "5.5";
        current.capacity = meta.parsedCapacity || meta.entry.capacity || (sp === "dog" ? "650 ml (22 fl oz)" : "240 ml (8.2 fl oz)");
        current.petWeight = meta.parsedWeight || meta.entry.petWeight || (sp === "dog" ? "18 kg (40 lbs)" : "5 kg (12 lbs)");
      } else {
        const auto = autoGenerateBreedFields(meta.breed, current.species || "cat");
        current.breed = meta.breed;
        current.aliases = auto.aliases;
        current.sculptHighlights = auto.sculptHighlights;
        if (meta.parsedCapacity) current.capacity = meta.parsedCapacity;
        if (meta.parsedWeight) current.petWeight = meta.parsedWeight;
      }
      loadInputsFromBrief(current);
      saveBrief(current);
      return generatePreview();
    }

    // --- Scan & Preview Folder ---
    async function refreshScanCard(allowPrompt = false) {
      if (!savedDirHandle) savedDirHandle = await loadDirHandle();
      if (!savedDirHandle) {
        $("#mua-f-dir").textContent = 'Not linked yet (click "Link Upload Folder")';
        return null;
      }
      const scanned = await scanUploadDirectory(savedDirHandle, allowPrompt);
      const catalog = loadCatalog();
      const meta = scanned.file3mf ? parse3mfMetadata(scanned.file3mf.name, catalog) : null;

      $("#mua-f-dir").textContent = scanned.dirName;
      $("#mua-f-3mf").textContent = scanned.file3mf ? scanned.file3mf.name : "❌ Missing .3mf";
      $("#mua-f-covers").textContent = `${scanned.cover1 ? "✓ Cover 1" : "❌ Cover 1"}  |  ${scanned.cover2 ? "✓ Cover 2" : "— Cover 2"}`;
      const realCount = (scanned.realMain ? 1 : 0) + scanned.realOthers.length;
      $("#mua-f-media").textContent = `${realCount} photos (${scanned.realMain ? "main #1 ✓" : "no main"})  |  ${scanned.video ? "✓ Video" : "No video"}`;

      if (meta) {
        const cap = meta.parsedCapacity || meta.entry?.capacity || "?";
        const wt = meta.parsedWeight || meta.entry?.petWeight || "?";
        const spTag = meta.entry?.species ? `[${titleCase(meta.entry.species)}] ` : "";
        $("#mua-f-breed").textContent = `${spTag}${meta.breed} (${cap} / ${wt})${meta.entry ? " ✓" : " (unlisted)"}`;
        applyDetectedToBrief(meta);
      } else {
        $("#mua-f-breed").textContent = "No .3mf found";
      }

      return { scanned, meta };
    }

    // --- 1-CLICK MULTI-STEP PIPELINE ---
    async function runPipeline(allowPrompt = false) {
      if (pipelineRunning) return;
      pipelineAborted = false;
      setRunningUI(true);
      const isAborted = () => pipelineAborted;

      try {
        const stage = getRouteStage();
        let state = loadPipeline() || {
          active: true,
          finalAction: getSelectedFinalAction(),
          step1Done: false,
          step2Done: false
        };
        state.active = true;
        state.finalAction = getSelectedFinalAction();
        savePipeline(state);

        if (!savedDirHandle) savedDirHandle = await loadDirHandle();
        if (!savedDirHandle) {
          if (!allowPrompt) throw new Error("No Upload folder linked.");
          savedDirHandle = await window.showDirectoryPicker({ id: "mw-mua-upload-dir", mode: "read" });
          await saveDirHandle(savedDirHandle);
        }

        logAuto(`Scanning "${savedDirHandle.name}"...`, stage === "step1_publish");
        const { scanned, meta } = await refreshScanCard(allowPrompt);
        if (!scanned.file3mf) throw new Error('No .3mf file found inside "Upload" folder.');

        // ===== STEP 1: /publish (.3mf upload -> Next Step) =====
        if (stage === "step1_publish") {
          logAuto(`Matched: ${meta.breed} | ${scanned.file3mf.name}`);
          let inputs = findFileInputs();
          if (!inputs.file3mf) {
            const yesOption = [...document.querySelectorAll("label, span, div")]
              .filter((el) => !el.closest(`#${ROOT_ID}`) && isVisible(el))
              .find((el) => /^Yes\s*\(earn extra points reward\)$/i.test((el.innerText || "").trim()));
            if (yesOption) {
              logAuto('Selecting "Yes (earn extra points reward)"...');
              yesOption.click();
              await waitUntil(() => Boolean(findFileInputs().file3mf), { timeoutMs: 10000, isAborted });
              inputs = findFileInputs();
            }
          }
          if (!inputs.file3mf) throw new Error("Step 1 .3mf file input not found.");

          logAuto("Uploading .3mf file...");
          injectFilesToInput(inputs.file3mf, scanned.file3mf);

          logAuto("Waiting for MakerWorld to parse .3mf...");
          await waitUntil(
            () => {
              const f = findFormik();
              if (!f) return false;
              const status = f.values.uploading3mfStatus;
              const hasUrl = Boolean(f.values.model3Mf?.url);
              const nextBtn = findActionButton(/^Next Step$/i);
              return (status === 2 || hasUrl) && nextBtn && !nextBtn.disabled;
            },
            { timeoutMs: 180000, isAborted }
          );

          await sleep(700);
          const nextBtn = findActionButton(/^Next Step$/i);
          if (!nextBtn) throw new Error('"Next Step" button not found.');
          state.step1Done = true;
          savePipeline(state);
          logAuto('Clicking "Next Step" → moving to Model Info...');
          nextBtn.click();

          await waitUntil(() => getRouteStage() === "step2_model", { timeoutMs: 30000, isAborted });
          await sleep(1200);
        }

        // ===== STEP 2: /drafts/{id}/edit =====
        if (getRouteStage() === "step2_model") {
          logAuto("On Step 2 (Model Information). Preparing media & SEO...");
          await waitUntil(() => Boolean(findFormik()) && Boolean(findFileInputs().cover43), { timeoutMs: 25000, isAborted });

          const formik = findFormik();
          const inputs = findFileInputs();

          if (scanned.cover1 && !(formik.values.cover || formik.values.coverLandscape)) {
            logAuto(`Uploading 4:3 Cover (${scanned.cover1.name})...`);
            injectFilesToInput(inputs.cover43, scanned.cover1);
            await waitUntil(
              () => {
                const f = findFormik();
                return (
                  f &&
                  !f.values.coverIsUploading &&
                  Boolean(f.values.cover || f.values.coverLandscape) &&
                  !findCoverModalSubmitButton()
                );
              },
              {
                timeoutMs: 60000,
                autoConfirmModal: true,
                onModalClick: (lbl) => logAuto(`Auto-clicked "${lbl}" on 4:3 cover modal...`),
                isAborted
              }
            );
            logAuto("✓ 4:3 Cover uploaded.");
            await sleep(600);
          }

          if (scanned.cover2 && inputs.cover34 && !findFormik()?.values?.coverPortrait) {
            logAuto(`Uploading 3:4 Cover (${scanned.cover2.name})...`);
            injectFilesToInput(inputs.cover34, scanned.cover2);
            await waitUntil(
              () => {
                const f = findFormik();
                return (
                  f &&
                  !f.values.appCoverIsUploading &&
                  Boolean(f.values.coverPortrait) &&
                  !findCoverModalSubmitButton()
                );
              },
              {
                timeoutMs: 60000,
                autoConfirmModal: true,
                onModalClick: (lbl) => logAuto(`Auto-clicked "${lbl}" on 3:4 cover modal...`),
                isAborted
              }
            );
            logAuto("✓ 3:4 Cover uploaded.");
            await sleep(600);
          }

          if (scanned.video && inputs.video && !(findFormik()?.values?.designVideo?.length)) {
            logAuto(`Uploading Video (${scanned.video.name})...`);
            injectFilesToInput(inputs.video, scanned.video);
            await waitUntil(
              () => {
                const f = findFormik();
                return f && !f.values.videosIsUploading && (f.values.designVideo?.length || 0) > 0;
              },
              { timeoutMs: 180000, isAborted }
            );
            logAuto("✓ Video uploaded.");
            await sleep(500);
          }

          if (inputs.realPhotos && (scanned.realMain || scanned.realOthers.length)) {
            const currentReal = findFormik()?.values?.realPictures?.length || 0;
            if (currentReal === 0) {
              if (scanned.realMain) {
                logAuto(`Uploading main real photo to Slot #1 (${scanned.realMain.name})...`);
                injectFilesToInput(inputs.realPhotos, scanned.realMain);
                await waitUntil(
                  () => {
                    const f = findFormik();
                    return f && !f.values.realPicturesIsUploading && (f.values.realPictures?.length || 0) >= 1;
                  },
                  { timeoutMs: 60000, isAborted }
                );
                logAuto("✓ Main real photo locked into Slot #1.");
                await sleep(400);
              }
              if (scanned.realOthers.length) {
                const beforeCount = findFormik()?.values?.realPictures?.length || 0;
                logAuto(`Uploading ${scanned.realOthers.length} additional real photos...`);
                injectFilesToInput(inputs.realPhotos, scanned.realOthers);
                await waitUntil(
                  () => {
                    const f = findFormik();
                    return (
                      f &&
                      !f.values.realPicturesIsUploading &&
                      (f.values.realPictures?.length || 0) >= beforeCount + scanned.realOthers.length
                    );
                  },
                  { timeoutMs: 120000, isAborted }
                );
                logAuto(`✓ All real photos uploaded (${findFormik()?.values?.realPictures?.length} total).`);
              }
            }
          }

          const generated = generatePreview();
          logAuto("Filling Model Name, Category (Pets), Description & Community Post...");
          applyModelInfoToForm({
            title: generated.title,
            categoryId: generated.categoryId,
            applyCategory: true,
            descriptionText: generated.description,
            enablePost: true,
            communityPost: generated.communityPost
          });

          logAuto("Verifying & injecting MakerWorld tags...");
          const currentBrief = readBriefFromInputs();
          const tagRes = await verifyTags(buildTagPlan(currentBrief));
          const target = Math.max(5, Math.min(50, Number(currentBrief.tagTarget) || 35));
          const chosenTags = tagRes.verified.slice(0, target).map((x) => x.tag);
          if (chosenTags.length) {
            const count = applyTagsToFormik(chosenTags, "replace");
            logAuto(`✓ Injected ${count} verified tags (Cache: ${tagRes.cachedHits}, API: ${tagRes.apiCalls}).`);
          }

          if (currentBrief.includeBom !== false) {
            try {
              await applyBomFilaments(logAuto, isAborted);
            } catch (bomErr) {
              if (bomErr.message === "ABORTED") throw bomErr;
              logAuto(`⚠ BOM step skipped: ${bomErr.message}`);
            }
          }

          await sleep(1000);
          const nextProfileBtn = findActionButton(/Add Print Profile/i);
          if (!nextProfileBtn) throw new Error('"Add Print Profile" button not found.');
          state.step2Done = true;
          savePipeline(state);
          logAuto('Clicking "Add Print Profile" → moving to Step 3...');
          nextProfileBtn.click();

          await waitUntil(() => getRouteStage() === "step3_profile", { timeoutMs: 30000, isAborted });
          await sleep(1200);
        }

        // ===== STEP 3: /drafts/{id}/createPrintProfile =====
        if (getRouteStage() === "step3_profile") {
          logAuto("On Step 3 (Print Profile Information)...");
          await waitUntil(() => Boolean(findFormik()), { timeoutMs: 25000, isAborted });
          await sleep(800);

          const hasRealPhotos = Boolean(scanned.realMain || scanned.realOthers.length);
          let pInputs = findFileInputs();

          if (hasRealPhotos) {
            await removeDefaultProfileCover(pInputs.profilePhotos, logAuto, isAborted);

            pInputs = findFileInputs();
            const currentProfilePics = findFormik()?.values?.auxiliaryPictures?.length || 0;
            if (pInputs.profilePhotos && currentProfilePics === 0) {
              if (scanned.realMain) {
                logAuto(`Uploading main real photo to Print Profile Slot #1 (${scanned.realMain.name})...`);
                injectFilesToInput(pInputs.profilePhotos, scanned.realMain);
                await waitUntil(
                  () => {
                    const f = findFormik();
                    return f && !f.values.profilePicturesIsUploading && (f.values.auxiliaryPictures?.length || 0) >= 1;
                  },
                  { timeoutMs: 60000, isAborted }
                );
                logAuto("✓ Main real photo locked into Print Profile Slot #1.");
                await sleep(400);
              }
              if (scanned.realOthers.length) {
                const beforeCount = findFormik()?.values?.auxiliaryPictures?.length || 0;
                logAuto(`Uploading ${scanned.realOthers.length} additional real photos to Print Profile...`);
                injectFilesToInput(pInputs.profilePhotos, scanned.realOthers);
                await waitUntil(
                  () => {
                    const f = findFormik();
                    return (
                      f &&
                      !f.values.profilePicturesIsUploading &&
                      (f.values.auxiliaryPictures?.length || 0) >= beforeCount + scanned.realOthers.length
                    );
                  },
                  { timeoutMs: 120000, isAborted }
                );
                logAuto(`✓ All Print Profile real photos uploaded (${findFormik()?.values?.auxiliaryPictures?.length} total).`);
              }
            }
          }

          const generated = generatePreview();
          logAuto("Filling Print Profile Description...");
          applyProfileDescToForm(generated.profileDescription);

          ensureProfileGuidelinesChecked(logAuto);

          await sleep(1000);
          const action = state.finalAction || getSelectedFinalAction();
          const targetRegex = action === "draft" ? /^Save to draft$/i : /^Publish$/i;
          const finalBtn = findActionButton(targetRegex);
          if (!finalBtn) throw new Error(`Final button (${action}) not found.`);

          savePipeline(null);
          logAuto(`Clicking "${finalBtn.innerText.trim()}"...`);
          finalBtn.click();
          logAuto(`🎉 Done! Listing submitted via "${finalBtn.innerText.trim()}".`);
        }
      } catch (err) {
        if (err.message === "ABORTED") {
          savePipeline(null);
          logAuto("⏹ Automation stopped by user.");
        } else if (err.message === "PERMISSION_REQUIRED") {
          logAuto('⏸ Chrome needs 1 click to re-confirm folder access. Click "Resume Upload Pipeline" above.');
          resumeAutoBtn.style.display = "";
        } else {
          savePipeline(null);
          logAuto(`❌ Error: ${err.message}`);
        }
      } finally {
        setRunningUI(false);
      }
    }

    // --- Catalog Tab Rendering (Quick-Add) ---
    const renderCatalogList = () => {
      const cat = loadCatalog();
      const catsCount = cat.filter((x) => (x.species || "cat") === "cat").length;
      const dogsCount = cat.filter((x) => x.species === "dog").length;
      $("#mua-cat-count").textContent = `${cat.length} breeds (${catsCount} Cats, ${dogsCount} Dogs)`;
      $("#mua-cat-list").innerHTML = cat
        .map((item) => {
          const sp = item.species || "cat";
          const spBadge = sp === "dog" ? `<span class="mw-mua-badge dog">Dog</span>` : `<span class="mw-mua-badge core">Cat</span>`;
          return `
            <div class="mw-mua-item" data-id="${esc(item.id)}">
              <span class="mw-mua-item-left">
                ${spBadge}
                <strong>${esc(item.breed)}</strong>
                <span class="mw-mua-badge breed">${esc(item.sampleName || "—")}</span>
              </span>
              <span class="mw-mua-count">#${esc(item.releaseNum || "?")}</span>
            </div>
          `;
        })
        .join("");
    };

    const openCatalogEditor = (item) => {
      editingCatalogId = item ? item.id : null;
      const cat = loadCatalog();
      const maxRel = cat.reduce((m, x) => Math.max(m, parseInt(x.releaseNum, 10) || 0), 0);

      $("#mc-species").value = item?.species || "cat";
      $("#mc-breed").value = item?.breed || "";
      $("#mc-sample").value = item?.sampleName || "";
      $("#mc-rel").value = item?.releaseNum || String(maxRel + 1);
      $("#mc-keys").value = item?.matchKeys || "";
      $("#mc-fine").value = item?.extraFineHours || "10";
      $("#mc-std").value = item?.standardHours || "5.5";
      $("#mc-aliases").value = item?.aliases || "";
      $("#mc-hi").value = item?.sculptHighlights || "";
      $("#mc-adv").open = false;
      $("#mc-del").style.display = item ? "" : "none";
      $("#mua-cat-editor").style.display = "flex";
      $("#mc-breed").focus();
    };

    // --- Tag Tab Rendering ---
    const updateTagCounter = () => {
      const selected = tagItems.filter((x) => x.checked).length;
      const inForm = findFormik()?.values?.tags?.length ?? "?";
      tagCounter.textContent = `Selected: ${selected} / 50  •  In Form: ${inForm}`;
      replaceBtn.disabled = selected === 0;
      mergeBtn.disabled = selected === 0;
    };

    const renderTagList = () => {
      tagListEl.style.display = tagItems.length ? "flex" : "none";
      manualRow.style.display = tagItems.length ? "flex" : "none";
      tagListEl.innerHTML = tagItems
        .map(
          (it, idx) => `
          <label class="mw-mua-item">
            <span class="mw-mua-item-left">
              <input type="checkbox" data-idx="${idx}" ${it.checked ? "checked" : ""} />
              <span>${esc(it.tag)}</span>
              <span class="mw-mua-badge ${it.tier}">${it.tier}</span>
            </span>
            <span class="mw-mua-count">${it.count > 0 ? it.count.toLocaleString() : "—"}</span>
          </label>
        `
        )
        .join("");
      updateTagCounter();
    };

    // --- Event Listeners ---
    $("#mw-mua-toggle").addEventListener("click", () => {
      panel.classList.toggle("open");
      if (panel.classList.contains("open")) {
        refreshStepBadge();
        updateTagCounter();
      }
    });
    $(".mw-mua-close").addEventListener("click", () => panel.classList.remove("open"));
    tabs.forEach((t) => t.addEventListener("click", () => switchTab(t.dataset.tab)));

    $("#mua-pick-dir").addEventListener("click", async () => {
      try {
        savedDirHandle = await window.showDirectoryPicker({ id: "mw-mua-upload-dir", mode: "read" });
        await saveDirHandle(savedDirHandle);
        logAuto(`Linked folder "${savedDirHandle.name}".`, true);
        await refreshScanCard(true);
      } catch (err) {
        if (err.name !== "AbortError") logAuto(`Folder error: ${err.message}`);
      }
    });

    $("#mua-scan-dir").addEventListener("click", async () => {
      try {
        await refreshScanCard(true);
        logAuto("Folder rescanned.");
      } catch (err) {
        logAuto(`Scan error: ${err.message}`);
      }
    });

    includeBomEl.addEventListener("change", () => saveBrief(readBriefFromInputs()));
    root.querySelectorAll('input[name="mua-final"]').forEach((r) =>
      r.addEventListener("change", () => saveBrief(readBriefFromInputs()))
    );

    startAutoBtn.addEventListener("click", () => runPipeline(true));
    resumeAutoBtn.addEventListener("click", () => runPipeline(true));
    stopAutoBtn.addEventListener("click", () => {
      pipelineAborted = true;
      savePipeline(null);
    });

    $("#mua-cat-list").addEventListener("click", (e) => {
      const row = e.target.closest(".mw-mua-item");
      if (!row) return;
      const item = loadCatalog().find((x) => x.id === row.dataset.id);
      if (item) openCatalogEditor(item);
    });
    $("#mua-cat-new").addEventListener("click", () => openCatalogEditor(null));
    $("#mc-cancel").addEventListener("click", () => ($("#mua-cat-editor").style.display = "none"));
    $("#mc-save").addEventListener("click", () => {
      const breed = $("#mc-breed").value.trim();
      if (!breed) return alert("Breed name is required.");
      const species = $("#mc-species").value || "cat";
      const auto = autoGenerateBreedFields(breed, species);
      const cat = loadCatalog();
      const existing = editingCatalogId ? cat.find((x) => x.id === editingCatalogId) : null;

      const entry = {
        id: editingCatalogId || breed.toLowerCase().replace(/[^a-z0-9]+/g, "_"),
        species,
        breed,
        sampleName: $("#mc-sample").value.trim(),
        releaseNum: $("#mc-rel").value.trim(),
        matchKeys: $("#mc-keys").value.trim() || auto.matchKeys,
        capacity: existing?.capacity || (species === "dog" ? "650 ml (22 fl oz)" : "240 ml (8.2 fl oz)"),
        petWeight: existing?.petWeight || (species === "dog" ? "18 kg (40 lbs)" : "5 kg (12 lbs)"),
        extraFineHours: $("#mc-fine").value.trim() || "10",
        standardHours: $("#mc-std").value.trim() || "5.5",
        aliases: $("#mc-aliases").value.trim() || auto.aliases,
        sculptHighlights: $("#mc-hi").value.trim() || auto.sculptHighlights
      };
      const idx = cat.findIndex((x) => x.id === entry.id);
      if (idx >= 0) cat[idx] = entry;
      else cat.push(entry);
      saveCatalog(cat);
      $("#mua-cat-editor").style.display = "none";
      renderCatalogList();
    });
    $("#mc-del").addEventListener("click", () => {
      if (!editingCatalogId) return;
      saveCatalog(loadCatalog().filter((x) => x.id !== editingCatalogId));
      $("#mua-cat-editor").style.display = "none";
      renderCatalogList();
    });
    $("#mua-cat-export").addEventListener("click", () => {
      navigator.clipboard?.writeText(JSON.stringify(loadCatalog(), null, 2));
      alert("Catalog JSON copied to clipboard!");
    });
    $("#mua-cat-import").addEventListener("click", () => {
      const raw = prompt("Paste exported Catalog JSON:");
      if (!raw) return;
      try {
        const parsed = JSON.parse(raw);
        if (!Array.isArray(parsed)) throw new Error("Must be a JSON array.");
        saveCatalog(parsed);
        renderCatalogList();
      } catch (e) {
        alert(`Invalid JSON: ${e.message}`);
      }
    });
    $("#mua-cat-reset").addEventListener("click", () => {
      if (confirm("Reset Catalog to all 30 built-in Cat & Dog breeds?")) {
        saveCatalog(DEFAULT_CATALOG.map((x) => ({ ...x })));
        renderCatalogList();
      }
    });

    modeEl.addEventListener("change", () => {
      urnBox.style.display = modeEl.value === "urn" ? "flex" : "none";
      genBox.style.display = modeEl.value === "urn" ? "none" : "flex";
      saveBrief(readBriefFromInputs());
    });
    root.querySelector('[data-pane="brief"]').addEventListener("input", () => saveBrief(readBriefFromInputs()));
    root.querySelector('[data-pane="brief"]').addEventListener("change", () => saveBrief(readBriefFromInputs()));

    $("#mua-capture-cat").addEventListener("click", () => {
      const catId = findFormik()?.values?.categoryId;
      if (!catId) return alert("Select a category on MakerWorld first.");
      const name = prompt(`Captured Category ID ${catId}. Name:`, "Custom Category");
      if (!name?.trim()) return;
      const cats = loadCategories().filter((c) => Number(c.id) !== Number(catId));
      cats.push({ id: Number(catId), name: name.trim() });
      saveCategories(cats);
      populateCategoryDropdown(catId);
      saveBrief(readBriefFromInputs());
    });

    $("#mua-generate").addEventListener("click", () => {
      generatePreview();
      switchTab("fill");
    });
    $("#mua-regen").addEventListener("click", generatePreview);
    outTitle.addEventListener("input", updateCharCounters);
    outPost.addEventListener("input", updateCharCounters);

    $("#mua-add-series").addEventListener("click", () => {
      const b = readBriefFromInputs();
      if (b.mode !== "urn" || !b.breed.trim()) return setStatus(fillStatus, "Enter a Breed first.", "err");
      const preset = SPECIES_PRESETS[b.species] || SPECIES_PRESETS.other;
      const breedName = titleCase(b.breed);
      const label = preset.word && !breedName.toLowerCase().includes(preset.word)
        ? `${breedName} ${preset.label} Memorial Urn`
        : `${breedName} Memorial Urn`;
      const existing = b.previousReleases.split(",").map((s) => s.trim()).filter(Boolean);
      if (!existing.some((x) => x.toLowerCase() === label.toLowerCase())) {
        existing.push(label);
        $("#mua-prev").value = existing.join(", ");
      }
      const nextNum = parseInt(b.releaseNum, 10);
      if (!isNaN(nextNum)) $("#mua-release").value = String(nextNum + 1);
      saveBrief(readBriefFromInputs());
      setStatus(fillStatus, `Added "${label}" to Series History!`, "ok");
    });

    $("#mua-verify-tags").addEventListener("click", async (e) => {
      const btn = e.currentTarget;
      const current = readBriefFromInputs();
      saveBrief(current);
      const target = Math.max(5, Math.min(50, Number(tagLimitEl.value) || 35));
      btn.disabled = true;
      setStatus(tagStatus, "Checking MakerWorld tags...");
      try {
        const plan = buildTagPlan(current);
        const res = await verifyTags(plan, (done, total) => setStatus(tagStatus, `Querying (${done}/${total})...`));
        tagItems = [
          ...res.verified.map((it, i) => ({ ...it, checked: i < target })),
          ...res.bonus.map((it) => ({ ...it, checked: false }))
        ];
        renderTagList();
        setStatus(tagStatus, `Found ${res.verified.length} verified (+${res.bonus.length} bonus).`, "ok");
      } catch (err) {
        setStatus(tagStatus, err.message, "err");
      } finally {
        btn.disabled = false;
      }
    });

    tagListEl.addEventListener("change", (e) => {
      const cb = e.target.closest("input[type='checkbox']");
      if (!cb) return;
      const idx = Number(cb.dataset.idx);
      if (tagItems[idx]) {
        tagItems[idx].checked = cb.checked;
        updateTagCounter();
      }
    });

    const addManual = () => {
      const val = manualInput.value.trim();
      if (!val) return;
      if (!tagItems.some((x) => x.tag.toLowerCase() === val.toLowerCase())) {
        tagItems.unshift({ tag: val, count: 0, tier: "manual", checked: true });
        renderTagList();
      }
      manualInput.value = "";
    };
    $("#mua-add-manual").addEventListener("click", addManual);
    manualInput.addEventListener("keydown", (e) => {
      if (e.key === "Enter") {
        e.preventDefault();
        addManual();
      }
    });

    replaceBtn.addEventListener("click", () => {
      try {
        const count = applyTagsToFormik(tagItems.filter((x) => x.checked).map((x) => x.tag), "replace");
        setStatus(tagStatus, `Replaced with ${count}/50 tags!`, "ok");
        setTimeout(updateTagCounter, 120);
      } catch (err) {
        setStatus(tagStatus, err.message, "err");
      }
    });
    mergeBtn.addEventListener("click", () => {
      try {
        const count = applyTagsToFormik(tagItems.filter((x) => x.checked).map((x) => x.tag), "merge");
        setStatus(tagStatus, `Merged (${count}/50 total)!`, "ok");
        setTimeout(updateTagCounter, 120);
      } catch (err) {
        setStatus(tagStatus, err.message, "err");
      }
    });
    $("#mua-clear-cache").addEventListener("click", () => {
      localStorage.removeItem(CACHE_KEY);
      setStatus(tagStatus, "Tag cache cleared.", "ok");
    });

    $("#mua-fill-model").addEventListener("click", () => {
      try {
        const updated = applyModelInfoToForm({
          title: outTitle.value,
          categoryId: activeCategoryId,
          applyCategory: applyCatEl.checked,
          descriptionText: outDesc.value,
          enablePost: enablePostEl.checked,
          communityPost: outPost.value
        });
        setStatus(fillStatus, `Filled: ${updated.join(", ")}.`, "ok");
      } catch (err) {
        setStatus(fillStatus, err.message, "err");
      }
    });
    $("#mua-fill-prof").addEventListener("click", () => {
      try {
        setStatus(fillStatus, applyProfileDescToForm(outProf.value), "ok");
      } catch (err) {
        setStatus(fillStatus, err.message, "err");
      }
    });
    $("#mua-fill-all").addEventListener("click", () => {
      try {
        const updated = applyModelInfoToForm({
          title: outTitle.value,
          categoryId: activeCategoryId,
          applyCategory: applyCatEl.checked,
          descriptionText: outDesc.value,
          enablePost: enablePostEl.checked,
          communityPost: outPost.value
        });
        if (outProf.value.trim()) {
          applyProfileDescToForm(outProf.value);
          updated.push("Profile Desc");
        }
        const selected = tagItems.filter((x) => x.checked).map((x) => x.tag);
        if (selected.length) updated.push(`${applyTagsToFormik(selected, "replace")} Tags`);
        setStatus(fillStatus, `Filled: ${updated.join(", ")}!`, "ok");
      } catch (err) {
        setStatus(fillStatus, err.message, "err");
      }
    });

    // Init
    loadInputsFromBrief(brief);
    renderCatalogList();
    generatePreview();
    refreshStepBadge();

    (async () => {
      savedDirHandle = await loadDirHandle();
      if (savedDirHandle) $("#mua-f-dir").textContent = `${savedDirHandle.name} (saved)`;
      const activePipe = loadPipeline();
      if (activePipe?.active && getRouteStage() !== "step1_publish") {
        panel.classList.add("open");
        switchTab("auto");
        await sleep(1000);
        runPipeline(false);
      }
    })();

    setInterval(() => {
      if (panel.classList.contains("open")) refreshStepBadge();
    }, 1000);
  }

  function syncVisibility() {
    const onEditor = /\/my\/models\/(publish|drafts\/[^/]+\/(edit|createPrintProfile)|upload|[^/]+\/edit)/i.test(
      location.pathname
    );
    const existing = document.getElementById(ROOT_ID);
    if (onEditor) {
      if (!existing) mountUI();
      else existing.style.display = "";
    } else if (existing) {
      existing.style.display = "none";
    }
  }

  syncVisibility();
  setInterval(syncVisibility, 1000);
})();
