// ==UserScript==
// @name         MakerWorld Model Upload Assistant
// @namespace    mw-pet-urn-tag-studio
// @version      4.1.1
// @description  Creator Center v3 uploader for Studio Doorbell Covers and Pet Memorial Urns.
// @match        https://makerworld.com/*
// @grant        GM_xmlhttpRequest
// @grant        GM_getValue
// @grant        GM_setValue
// @grant        unsafeWindow
// @connect      127.0.0.1
// @connect      localhost
// ==/UserScript==

const STUDIO_BASE = "http://127.0.0.1:8010";
const CREATOR_UPLOAD_NEW_URL = "https://makerworld.com/en/my/creator-center/upload/new";
const STUDIO_POLL_MS = 15000;
const MAX_V3_TAGS = 10;
const MAX_TITLE_LEN = 50;
const MAX_PROFILE_NAME_LEN = 50;
const MAX_POST_LEN = 500;

const CACHE_KEY = "mw_urn_tag_cache_v1";
const STATE_KEY = "mw_upload_assistant_state_v2";
const CATS_KEY = "mw_upload_assistant_cats_v2";
const CATALOG_KEY = "mw_upload_assistant_catalog_v3";
const IDB_NAME = "mw_mua_fs_db_v3";
const IDB_STORE = "handles";
const CACHE_TTL_MS = 7 * 24 * 60 * 60 * 1000;
const SUGGEST_URL = "/api/v1/search-service/suggest";

const ROOT_ID = "mw-mua-root";
const STYLE_ID = "mw-mua-style";

const DEFAULT_CATEGORIES = [{ id: 405, name: "Pets" }];

const DEFAULT_BOM_FILAMENTS = [
  { code: "11101", label: "Charcoal", spoolRe: /filament\s*with\s*spool/i },
  { code: "11100", label: "Ivory White", spoolRe: /filament\s*with\s*spool/i },
  { code: "11102", label: "Ash Gray", spoolRe: /filament\s*with\s*spool/i }
];

const STORE_KEYS = {
  pipeline: "dcs_mua_v4_pipeline",
  panelPos: "dcs_mua_v4_panel_pos",
  finalAction: "dcs_mua_v4_final_action",
  autoDrain: "dcs_mua_v4_auto_drain"
};

(() => {
"use strict";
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

  const JUNK_BONUS_RE =
    /\b(duck|keychain|coaster|christmas|card|coin|board game|siege|rainbow 6|petg|petty|10xl|32mm|cat 40|ac|guinea pig)\b/i;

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
    tagTarget: MAX_V3_TAGS,
    finalAction: "draft"
  };

  function titleCase(s) {
    return String(s || "")
      .trim()
      .replace(/\s+/g, " ")
      .split(" ")
      .map((w) => (w ? w[0].toUpperCase() + w.slice(1) : ""))
      .join(" ");
  }

  function autoGenerateBreedFields(breedRaw, speciesKey = "cat") {
    const breed = titleCase(breedRaw || "");
    const lower = breed.toLowerCase();
    const compact = lower.replace(/\s+/g, "");
    const words = lower.split(/\s+/).filter(Boolean);
    const preset = SPECIES_PRESETS[speciesKey] || SPECIES_PRESETS.other;
    const spWord = preset.word || "pet";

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
    const skipPrefix = /^(domestic|british|american|german|french|english|exotic)$/i;
    if (words.length >= 2 && words[0].length >= 4 && !skipPrefix.test(words[0])) {
      keys.add(words[0]);
    }

    const aliases = new Set();
    if (compact !== lower) aliases.add(compact);
    if (!lower.endsWith("s")) aliases.add(`${lower}s`);
    if (spWord && !lower.includes(spWord)) aliases.add(`${lower} ${spWord}`);
    if (speciesKey === "dog") {
      aliases.add("puppy");
      aliases.add("canine");
    }
    if (speciesKey === "cat") {
      aliases.add("kitty");
      aliases.add("feline");
    }

    const subject = spWord && !lower.includes(spWord) ? `${breed} ${spWord}` : breed;
    return {
      matchKeys: [...keys].filter(Boolean).join(", "),
      aliases: [...aliases].filter(Boolean).join(", "),
      sculptHighlights:
        `distinctive silhouette, recognizable features, and gentle seated posture of a ${subject}`
    };
  }

  function formatParsedUnits(base) {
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
    return { parsedWeight, parsedCapacity };
  }

  function matchCatalogEntry(normLower, catalog) {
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
    return bestMatch;
  }

  function parse3mfMetadata(filename, catalog) {
    const base = String(filename || "").replace(/\.3mf$/i, "");
    const normalized = base.replace(/[_-]+/g, " ").replace(/\s+/g, " ").trim();
    const normLower = ` ${normalized.toLowerCase()} `;
    const { parsedWeight, parsedCapacity } = formatParsedUnits(base);
    const bestMatch = matchCatalogEntry(normLower, catalog);
    const fallbackBreed = normalized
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

  // --- Persistence (GM_* storage, localStorage, and IndexedDB for Directory Handle) ---
  function gmGet(key, fallback = null) {
    try {
      if (typeof GM_getValue === "function") {
        const val = GM_getValue(key, undefined);
        return val === undefined ? fallback : val;
      }
    } catch {}
    return lsGet(key, fallback);
  }

  function gmSet(key, value) {
    try {
      if (typeof GM_setValue === "function") {
        GM_setValue(key, value);
        return;
      }
    } catch {}
    lsSet(key, value);
  }

  function lsGet(key, fallback = null) {
    try {
      const raw = localStorage.getItem(key);
      if (raw === null) return fallback;
      return JSON.parse(raw);
    } catch {
      return fallback;
    }
  }

  function lsSet(key, value) {
    try {
      localStorage.setItem(key, JSON.stringify(value));
    } catch {}
  }

  function loadBrief() {
    const saved = lsGet(STATE_KEY, {});
    const merged = { ...DEFAULT_BRIEF, ...(saved && typeof saved === "object" ? saved : {}) };
    merged.tagTarget = Math.min(MAX_V3_TAGS, Math.max(1, Number(merged.tagTarget) || MAX_V3_TAGS));
    return merged;
  }

  function saveBrief(brief) {
    lsSet(STATE_KEY, brief);
  }

  function mergeDefaultCatalog(saved) {
    const valid = saved.filter((x) => x && typeof x === "object" && x.id);
    const byId = new Map(valid.map((x) => [x.id, x]));
    let changed = false;
    for (const def of DEFAULT_CATALOG) {
      if (!byId.has(def.id)) {
        saved.push({ ...def });
        changed = true;
        continue;
      }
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
    return changed;
  }

  function loadCatalog() {
    const saved = lsGet(CATALOG_KEY, null);
    if (Array.isArray(saved) && saved.length) {
      if (mergeDefaultCatalog(saved)) saveCatalog(saved);
      return saved;
    }
    const fresh = DEFAULT_CATALOG.map((x) => ({ ...x }));
    saveCatalog(fresh);
    return fresh;
  }

  function saveCatalog(catalog) {
    lsSet(CATALOG_KEY, catalog);
  }

  function loadCategories() {
    const saved = lsGet(CATS_KEY, null);
    if (Array.isArray(saved) && saved.length) return saved;
    return [...DEFAULT_CATEGORIES];
  }

  function saveCategories(cats) {
    lsSet(CATS_KEY, cats);
  }

  function loadCache() {
    const raw = lsGet(CACHE_KEY, {});
    if (!raw || typeof raw !== "object" || Array.isArray(raw)) return {};
    const now = Date.now();
    for (const k of Object.keys(raw)) {
      if (!raw[k] || now - raw[k].ts > CACHE_TTL_MS) delete raw[k];
    }
    return raw;
  }

  function saveCache(cache) {
    lsSet(CACHE_KEY, cache);
  }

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

  // --- Pure Zero-Dependency Markdown -> CKEditor HTML Converter ---
  const HTML_ESCAPE_MAP = {
    "&": "&amp;",
    "<": "&lt;",
    ">": "&gt;",
    '"': "&quot;",
    "'": "&#39;"
  };

  function escapeHtml(str) {
    return String(str == null ? "" : str).replace(/[&<>"']/g, (ch) => HTML_ESCAPE_MAP[ch]);
  }

  function formatInlineMarkdown(text) {
    const parts = String(text || "").split(/(`[^`]+`)/g);
    return parts
      .map((part) => {
        if (part.length >= 2 && part.startsWith("`") && part.endsWith("`")) {
          return `<code>${escapeHtml(part.slice(1, -1))}</code>`;
        }
        return escapeHtml(part)
          .replace(/\*\*(.+?)\*\*/g, "<strong>$1</strong>")
          .replace(/(^|[^*])\*([^*\n]+?)\*(?!\*)/g, "$1<em>$2</em>");
      })
      .join("");
  }

  function splitTableRow(line) {
    let trimmed = line.trim();
    if (trimmed.startsWith("|")) trimmed = trimmed.slice(1);
    if (trimmed.endsWith("|")) trimmed = trimmed.slice(0, -1);
    return trimmed.split("|").map((cell) => cell.trim());
  }

  function isTableSeparator(line) {
    const cells = splitTableRow(line);
    return cells.length > 0 && cells.every((c) => /^:?-{3,}:?$/.test(c));
  }

  function renderTableHtml(lines, startIndex) {
    const headers = splitTableRow(lines[startIndex]);
    const headHtml = headers.map((h) => `<th>${formatInlineMarkdown(h)}</th>`).join("");
    const bodyRows = [];
    let idx = startIndex + 2;
    while (idx < lines.length && lines[idx].trim().includes("|")) {
      const cells = splitTableRow(lines[idx]);
      const row = headers
        .map((_, ci) => `<td>${formatInlineMarkdown(cells[ci] || "")}</td>`)
        .join("");
      bodyRows.push(`<tr>${row}</tr>`);
      idx += 1;
    }
    const bodyHtml = bodyRows.join("");
    return {
      html: `<table><thead><tr>${headHtml}</tr></thead><tbody>${bodyHtml}</tbody></table>`,
      nextIndex: idx
    };
  }

  function renderHeadingHtml(trimmed) {
    if (trimmed.startsWith("### ")) return `<h3>${formatInlineMarkdown(trimmed.slice(4))}</h3>`;
    if (trimmed.startsWith("## ")) return `<h2>${formatInlineMarkdown(trimmed.slice(3))}</h2>`;
    if (trimmed.startsWith("# ")) return `<h1>${formatInlineMarkdown(trimmed.slice(2))}</h1>`;
    return "";
  }

  function flushBlockState(state, out) {
    if (state.listType) {
      out.push(state.listType === "ul" ? "</ul>" : "</ol>");
      state.listType = null;
    }
    if (state.quoteLines.length) {
      const body = state.quoteLines.map((l) => `<p>${formatInlineMarkdown(l)}</p>`).join("");
      out.push(`<blockquote>${body}</blockquote>`);
      state.quoteLines = [];
    }
  }

  function appendListItem(state, out, listType, content) {
    if (state.quoteLines.length) flushBlockState(state, out);
    if (state.listType !== listType) {
      if (state.listType) out.push(state.listType === "ul" ? "</ul>" : "</ol>");
      state.listType = listType;
      out.push(listType === "ul" ? "<ul>" : "<ol>");
    }
    out.push(`<li>${formatInlineMarkdown(content)}</li>`);
  }

  function consumeMarkdownLine(lines, i, state, out) {
    const trimmed = lines[i].trim();
    if (!trimmed) {
      flushBlockState(state, out);
      return i + 1;
    }
    if (trimmed.includes("|") && i + 1 < lines.length && isTableSeparator(lines[i + 1])) {
      flushBlockState(state, out);
      const table = renderTableHtml(lines, i);
      out.push(table.html);
      return table.nextIndex;
    }
    const heading = renderHeadingHtml(trimmed);
    if (heading) {
      flushBlockState(state, out);
      out.push(heading);
      return i + 1;
    }
    if (/^>\s?/.test(trimmed)) {
      if (state.listType) flushBlockState(state, out);
      state.quoteLines.push(trimmed.replace(/^>\s?/, ""));
      return i + 1;
    }
    if (/^[•\-*]\s+/.test(trimmed)) {
      appendListItem(state, out, "ul", trimmed.replace(/^[•\-*]\s+/, ""));
      return i + 1;
    }
    if (/^\d+\.\s+/.test(trimmed)) {
      appendListItem(state, out, "ol", trimmed.replace(/^\d+\.\s+/, ""));
      return i + 1;
    }
    flushBlockState(state, out);
    out.push(`<p>${formatInlineMarkdown(trimmed)}</p>`);
    return i + 1;
  }

  function markdownToEditorHtml(md) {
    const lines = String(md || "").replace(/\r\n/g, "\n").split("\n");
    const out = [];
    const state = { listType: null, quoteLines: [] };
    let i = 0;
    while (i < lines.length) {
      i = consumeMarkdownLine(lines, i, state, out);
    }
    flushBlockState(state, out);
    return out.join("");
  }

  // --- Creator Center v3 Route & Context-Based DOM Helpers ---
  const ROUTE_STEP1_RE = /^\/[^/]+\/my\/creator-center\/upload\/(?:new|[^/]+\/files)\/?$/;
  const ROUTE_STEP2_RE = /^\/[^/]+\/my\/creator-center\/upload\/[^/]+\/info\/?$/;
  const ROUTE_STEP3_RE = /^\/[^/]+\/my\/creator-center\/upload\/[^/]+\/profiles\/?$/;
  const ROUTE_STEP4_RE = /^\/[^/]+\/my\/creator-center\/upload\/[^/]+\/publish\/?$/;
  const ROUTE_MANAGE_RE = /^\/[^/]+\/my\/creator-center\/publish-manage\/?$/;
  const ROUTE_DRAFT_ID_RE = /\/my\/creator-center\/upload\/([^/?#]+)/;

  const BOM_DEFAULT_SPOOL_RE = /filament\s*with\s*spool/i;
  const BOM_REFILL_RE = /refill/i;
  const BOM_MULTIPACK_RE = /\b10\s*pack\b|\*\s*10\b/i;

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

  function findVisibleTextMatch(regex, roots) {
    for (const el of Array.isArray(roots) ? roots : []) {
      if (!el || !isVisible(el)) continue;
      const txt = typeof el.innerText === "string" ? el.innerText : (el.textContent || "");
      const hit = regex.exec(txt);
      if (!hit) continue;
      const start = Math.max(0, hit.index - 40);
      const end = Math.min(txt.length, hit.index + hit[0].length + 80);
      return txt.slice(start, end).replace(/\s+/g, " ").trim();
    }
    return "";
  }

  function findVisibleInputByPlaceholder(subRe, scope, selector = "input") {
    const root = scope || document;
    for (const el of root.querySelectorAll(selector || "input")) {
      if (!isVisible(el)) continue;
      const ph = String(el.getAttribute("placeholder") || el.placeholder || "");
      if (ph && subRe.test(ph)) return el;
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
      '.MuiDrawer-paper, [role="dialog"], [class*="drawer" i], .semi-sidesheet'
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

  function findScopedCKEditorEl(scope) {
    const root = scope || document;
    const drawer = root === document ? findDrawerElement() : null;
    for (const el of root.querySelectorAll(".ck-editor__editable")) {
      if (!isVisible(el)) continue;
      if (drawer && drawer.contains(el)) continue;
      return el;
    }
    return null;
  }

  function findScopedCKEditor(scope) {
    const el = findScopedCKEditorEl(scope);
    if (el && el.ckeditorInstance && typeof el.ckeditorInstance.setData === "function") {
      return el.ckeditorInstance;
    }
    return null;
  }

  function setCKEditorHtml(scope, html) {
    const content = String(html == null ? "" : html);
    const inst = findScopedCKEditor(scope);
    if (inst) {
      inst.setData(content);
      return true;
    }
    const el = findScopedCKEditorEl(scope);
    if (!el) return false;
    el.focus();
    try {
      document.execCommand("selectAll", false, null);
    } catch {}
    const dt = new DataTransfer();
    dt.setData("text/html", content);
    dt.setData("text/plain", content.replace(/<[^>]+>/g, " ").replace(/\s+/g, " ").trim());
    el.dispatchEvent(new ClipboardEvent("paste", {
      bubbles: true, cancelable: true, clipboardData: dt
    }));
    return true;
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

  function getV3TagCount() {
    const el = findSmallestMatchingElement(/tags\s*\(\s*\d+\s*\/\s*\d+\s*\)/i, document);
    if (!el) return null;
    const txt = el.innerText || el.textContent || "";
    const match = /\(\s*(\d+)\s*\/\s*\d+\s*\)/.exec(txt);
    return match ? Number(match[1]) : null;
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
    await waitUntil(
      () => document.querySelector('[role="listbox"] [role="option"]'),
      { timeoutMs: 1200, intervalMs: 150, optional: true, isAborted }
    );
    if (isAborted && isAborted()) throw new Error("Aborted");
    const exactRe = new RegExp(`^\\s*${escapeRegExp(tag)}\\s*(?:\\(\\d+\\))?\\s*$`, "i");
    const opt = findMatchingListboxOption(exactRe);
    if (opt) opt.click();
    else dispatchEnterKey(input);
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
    let count = getV3TagCount();
    let cur = count === null ? existing.size : count;
    let added = 0;
    for (const tag of list) {
      if (isAborted && isAborted()) throw new Error("Aborted");
      if (isDisabledEl(input) || cur >= MAX_V3_TAGS) break;
      if (existing.has(tag.toLowerCase())) continue;
      await injectSingleTag(input, tag, isAborted);
      existing.add(tag.toLowerCase());
      added += 1;
      count = getV3TagCount();
      cur = count === null ? cur + 1 : count;
      if (logFn) logFn(`Tag added (${cur}/${MAX_V3_TAGS}): ${tag}`);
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

  function collectCascaderRowsForSku(code) {
    const codeRe = new RegExp(`\\(\\s*${escapeRegExp(code)}\\s*\\)`, "i");
    const out = [];
    for (const lbl of document.querySelectorAll(".semi-cascader-option-label")) {
      if (!isVisible(lbl)) continue;
      const row = lbl.closest('[role="menuitem"], .semi-cascader-option')
        || lbl.parentElement || lbl;
      const txt = (row.innerText || row.textContent || "").trim();
      if (!codeRe.test(txt) || BOM_MULTIPACK_RE.test(txt)) continue;
      out.push({ row, lbl, txt });
    }
    return out;
  }

  function findMatchingCascaderOption(item) {
    // Prefer "Filament with spool"; fall back to Refill when absent (e.g. SKU 11500).
    const rows = collectCascaderRowsForSku(item.code);
    if (!rows.length) return null;
    const spoolRe = item.spoolRe || BOM_DEFAULT_SPOOL_RE;
    const spoolHit = rows.find((e) => !BOM_REFILL_RE.test(e.txt) && spoolRe.test(e.txt));
    if (spoolHit) return { row: spoolHit.row, clickEl: spoolHit.lbl, variant: "spool" };
    const refillHit = rows.find((e) => BOM_REFILL_RE.test(e.txt)) || rows[0];
    return { row: refillHit.row, clickEl: refillHit.lbl, variant: "refill" };
  }

  function isElementChecked(target) {
    if (!target) return false;
    if (target.checked || target.getAttribute("aria-checked") === "true") return true;
    return Boolean(
      target.querySelector && target.querySelector('input:checked, [aria-checked="true"]')
    );
  }

  async function selectCascaderSku(item, isAborted) {
    const searchInput = await waitUntil(
      () => findCascaderSearchInput(),
      { timeoutMs: 8000, label: "Filament cascader search input not found", isAborted }
    );
    searchInput.click();
    searchInput.focus();
    setNativeInputValue(searchInput, String(item.code || "").trim());
    let match = await waitUntil(
      () => findMatchingCascaderOption(item),
      { timeoutMs: 6000, intervalMs: 200, optional: true, isAborted }
    );
    if (!match) return "";
    await sleep(150);
    match = findMatchingCascaderOption(item) || match;
    if (match.row.scrollIntoView) match.row.scrollIntoView({ block: "nearest" });
    if (!isElementChecked(match.row)) {
      match.clickEl.click();
      await sleep(200);
      if (!isElementChecked(match.row)) {
        match.row.click();
        await sleep(200);
      }
    }
    return match.variant;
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

  async function ensureGeneralBomEnabled(logFn, isAborted) {
    if (findButtonByText(/add more filaments/i, document)) return true;
    const sw = await waitUntil(
      () => findSwitchInputNearLabel(/General bill of materials/i, document),
      { timeoutMs: 8000, intervalMs: 200, optional: true, isAborted }
    );
    if (!sw) return false;
    if (!isElementChecked(sw)) {
      if (logFn) logFn("Step 3/4: Enabling General bill of materials...");
      if (sw.scrollIntoView) sw.scrollIntoView({ block: "center" });
      sw.click();
      await sleep(300);
    }
    const ready = await waitUntil(
      () => findButtonByText(/add more filaments/i, document),
      { timeoutMs: 8000, intervalMs: 200, optional: true, isAborted }
    );
    return Boolean(ready);
  }

  async function applyV3BomFilaments(bomList, logFn, isAborted = null) {
    const unique = dedupeBomItems(bomList);
    if (!unique.length) return 0;
    await ensureGeneralBomEnabled(logFn, isAborted);
    const openBtn = await waitUntil(
      () => findButtonByText(/add more filaments/i, document),
      { timeoutMs: 10000, optional: true, isAborted }
    );
    if (!openBtn) {
      if (logFn) logFn("BOM button 'Add more filaments' not found; skipping.");
      return 0;
    }
    if (openBtn.scrollIntoView) openBtn.scrollIntoView({ block: "center" });
    openBtn.click();
    const cascader = await waitUntil(
      () => document.querySelector(".semi-cascader"),
      { timeoutMs: 5000, intervalMs: 200, optional: true, isAborted }
    );
    if (cascader && !findCascaderSearchInput()) {
      cascader.click();
      await sleep(200);
    }
    let matched = 0;
    for (const item of unique) {
      if (isAborted && isAborted()) throw new Error("Aborted");
      const variant = await selectCascaderSku(item, isAborted);
      if (variant) {
        matched += 1;
        if (logFn) logFn(`BOM selected: ${item.code} (${variant})`);
      } else if (logFn) {
        logFn(`BOM SKU not matched: ${item.code}`);
      }
    }
    const confirmBtn = findButtonByText(/^\s*confirm\s*$/i, document, { enabledOnly: true });
    if (confirmBtn) {
      confirmBtn.click();
      await waitUntil(
        () => !findCascaderSearchInput() ||
          document.querySelectorAll(".bom-quantity-input").length >= matched,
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

  function selectExclusiveProgramCard(mode, scope) {
    const root = scope || document;
    const targetRe = mode === "14d_exclusive"
      ? /^14-Day Exclusive First Release\b/i
      : /^Exclusive model\b/i;
    for (const btn of root.querySelectorAll("button")) {
      if (!isVisible(btn) || btn.hasAttribute("aria-expanded")) continue;
      const txt = (btn.innerText || btn.textContent || "").trim();
      if (txt && targetRe.test(txt)) {
        btn.click();
        return true;
      }
    }
    return selectRadioByLabel(targetRe, root);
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

  // --- Studio Publish Bridge Client (http://127.0.0.1:8010/api/mw/*) ---
  const MW_URL_PREFIX = "https://makerworld.com/";
  const MUA_CLIENT_VERSION = "4.1.1";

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

  // --- MakerWorld Publish Manager <-> Studio Reconciliation & Manual Publish Watch ---
  const MW_SYNC_TABS = ["draft", "succeeded", "verifying", "scheduled", "failed"];
  const MW_PUBLISHED_TABS = ["succeeded", "verifying", "scheduled"];
  const MW_SYNC_PAGE_SIZE = 50;
  const MW_SYNC_MAX_PAGES = 20;
  let mwSyncInFlight = false;
  let manualPubHooked = false;

  function getMakerWorldLocale() {
    const match = /^\/([^/]+)\/my\//i.exec(String(window.location.pathname || ""));
    return match && match[1] ? match[1] : "en";
  }

  function getNextBuildId() {
    try {
      const node = document.getElementById("__NEXT_DATA__");
      if (!node || !node.textContent) return "";
      const parsed = JSON.parse(node.textContent);
      return parsed && typeof parsed.buildId === "string" ? parsed.buildId : "";
    } catch {
      return "";
    }
  }

  function extractPagePropsFromHtml(html) {
    const re = /<script[^>]*id=["']__NEXT_DATA__["'][^>]*>([\s\S]*?)<\/script>/i;
    const hit = re.exec(String(html || ""));
    if (!hit) return null;
    try {
      const parsed = JSON.parse(hit[1]);
      return parsed && parsed.props && parsed.props.pageProps ? parsed.props.pageProps : null;
    } catch {
      return null;
    }
  }

  function buildPublishManageQuery(tab, page, size) {
    const params = [];
    if (tab && tab !== "succeeded") params.push(`tab=${encodeURIComponent(tab)}`);
    params.push(`page=${Number(page) || 1}`);
    params.push(`size=${Number(size) || MW_SYNC_PAGE_SIZE}`);
    return `?${params.join("&")}`;
  }

  function isValidPublishManageProps(props) {
    return Boolean(props && props.counts && typeof props.counts === "object" &&
      Array.isArray(props.items));
  }

  async function fetchPublishManagePage(tab, page = 1, size = MW_SYNC_PAGE_SIZE) {
    const locale = getMakerWorldLocale();
    const qs = buildPublishManageQuery(tab, page, size);
    const buildId = getNextBuildId();
    if (buildId) {
      const dataUrl = `/_next/data/${encodeURIComponent(buildId)}` +
        `/${encodeURIComponent(locale)}/my/creator-center/publish-manage.json${qs}`;
      try {
        const res = await fetch(dataUrl, { credentials: "include" });
        if (res.ok) {
          const json = await res.json();
          if (json && isValidPublishManageProps(json.pageProps)) return json.pageProps;
        }
      } catch {}
    }
    const htmlUrl = `/${encodeURIComponent(locale)}/my/creator-center/publish-manage${qs}`;
    const htmlRes = await fetch(htmlUrl, { credentials: "include" });
    if (!htmlRes.ok) throw new Error(`Publish Manager HTTP ${htmlRes.status}`);
    const props = extractPagePropsFromHtml(await htmlRes.text());
    if (!isValidPublishManageProps(props)) {
      throw new Error("MakerWorld Publish Manager data unavailable");
    }
    return props;
  }

  function hasValidCountsObject(counts) {
    for (const tab of MW_SYNC_TABS) {
      const val = Number(counts[tab]);
      if (!Number.isFinite(val) || val < 0) return false;
    }
    return true;
  }

  async function fetchAllItemsForTab(tab, expectedCount, firstProps) {
    if (expectedCount <= 0) return { items: [], complete: true };
    const byKey = new Map();
    const addBatch = (arr) => {
      for (const it of Array.isArray(arr) ? arr : []) {
        if (!it || typeof it !== "object") continue;
        const key = String(it.draftId || it.designId || "");
        if (key && !byKey.has(key)) byKey.set(key, it);
      }
    };
    let page = 1;
    let curProps = firstProps || await fetchPublishManagePage(tab, 1, MW_SYNC_PAGE_SIZE);
    addBatch(curProps.items);
    while (byKey.size < expectedCount && page < MW_SYNC_MAX_PAGES) {
      if (!Array.isArray(curProps.items) || !curProps.items.length) break;
      page += 1;
      curProps = await fetchPublishManagePage(tab, page, MW_SYNC_PAGE_SIZE);
      const prevSize = byKey.size;
      addBatch(curProps.items);
      if (byKey.size === prevSize) break;
    }
    const items = [...byKey.values()];
    return { items, complete: items.length >= expectedCount };
  }

  function indexSnapshotTab(tab, items, draftIds, publishedMap, failedMap) {
    for (const it of items) {
      const did = String(it.draftId || "").trim();
      if (!did) continue;
      if (tab === "draft") {
        draftIds.add(did);
      } else if (MW_PUBLISHED_TABS.includes(tab)) {
        const designId = it.designId ? String(it.designId).trim() : "";
        publishedMap.set(did, { tab, designId, title: String(it.title || "") });
      } else if (tab === "failed") {
        failedMap.set(did, { desc: String(it.resultDesc || "MakerWorld publish failed") });
      }
    }
  }

  async function fetchMakerWorldPublishSnapshot() {
    const firstDraft = await fetchPublishManagePage("draft", 1, MW_SYNC_PAGE_SIZE);
    const counts = firstDraft.counts;
    if (!hasValidCountsObject(counts)) {
      throw new Error("MakerWorld Publish Manager counts incomplete");
    }
    const draftIds = new Set();
    const publishedMap = new Map();
    const failedMap = new Map();
    let allTabsComplete = true;
    for (const tab of MW_SYNC_TABS) {
      const expected = Number(counts[tab]) || 0;
      const reuse = tab === "draft" ? firstDraft : null;
      const res = await fetchAllItemsForTab(tab, expected, reuse);
      if (!res.complete) allTabsComplete = false;
      indexSnapshotTab(tab, res.items, draftIds, publishedMap, failedMap);
    }
    return { counts, draftIds, publishedMap, failedMap, allTabsComplete };
  }

  async function reconcileOneStudioDraft(draft, snap, locale, logFn) {
    const slug = String(draft && draft.slug ? draft.slug : "").trim();
    const did = String(draft && draft.mw_draft_id ? draft.mw_draft_id : "").trim();
    if (!slug || !did) return "skip";
    if (snap.publishedMap.has(did)) {
      const info = snap.publishedMap.get(did);
      const url = info.designId
        ? `https://makerworld.com/${locale}/models/${info.designId}`
        : String(draft.mw_url || "");
      await reportStudioMwStatus(slug, { status: "PUBLISHED", draft_id: did, url });
      if (logFn) logFn(`Sync MW: '${slug}' -> PUBLISHED (${info.tab}).`);
      return "published";
    }
    if (snap.draftIds.has(did)) return "kept";
    if (snap.failedMap.has(did)) {
      const info = snap.failedMap.get(did);
      await reportStudioMwStatus(slug, { status: "FAILED", draft_id: did, error: info.desc });
      if (logFn) logFn(`Sync MW: '${slug}' -> FAILED.`);
      return "failed";
    }
    if (snap.allTabsComplete) {
      await resetStudioMwStatus(slug);
      if (logFn) logFn(`Sync MW: '${slug}' draft #${did} deleted on MW -> Re-queued.`);
      return "reset";
    }
    return "skip";
  }

  async function syncStudioDraftsWithMakerWorld(logFn, opts = {}) {
    if (mwSyncInFlight || isPipelineRunning()) return null;
    mwSyncInFlight = true;
    try {
      const q = await fetchStudioQueue();
      const drafts = Array.isArray(q && q.drafts) ? q.drafts : [];
      if (!drafts.length) {
        if (opts.verbose && logFn) logFn("Sync MW: no Studio drafts to reconcile.");
        return { checked: 0, published: 0, reset: 0, failed: 0 };
      }
      const snap = await fetchMakerWorldPublishSnapshot();
      const locale = getMakerWorldLocale();
      const tally = { checked: drafts.length, published: 0, reset: 0, failed: 0 };
      for (const draft of drafts) {
        const outcome = await reconcileOneStudioDraft(draft, snap, locale, logFn);
        if (outcome === "published" || outcome === "reset" || outcome === "failed") {
          tally[outcome] += 1;
        }
      }
      const changed = tally.published + tally.reset + tally.failed;
      if (logFn && (changed > 0 || opts.verbose)) {
        logFn(
          `Sync MW: checked ${tally.checked} | pub ${tally.published} | ` +
          `re-queued ${tally.reset} | failed ${tally.failed}`
        );
      }
      return tally;
    } catch (err) {
      if (opts.verbose && logFn) logFn(`Sync MW error: ${err.message}`);
      return null;
    } finally {
      mwSyncInFlight = false;
    }
  }

  async function watchManualPublishForDraft(draftId, logFn) {
    const did = String(draftId || "").trim();
    if (!did) return;
    const q = await fetchStudioQueue();
    const drafts = Array.isArray(q && q.drafts) ? q.drafts : [];
    const match = drafts.find((d) => String(d.mw_draft_id || "") === did);
    if (!match || !match.slug) return;
    const confirmed = await waitUntil(
      () => getRouteStage(window.location.pathname) !== "step4_publish" ||
        pageContainsText(/published|submitted|under review/i),
      { timeoutMs: 45000, intervalMs: 400, optional: true }
    );
    if (!confirmed) return;
    await sleep(600);
    const tally = await syncStudioDraftsWithMakerWorld(logFn, { verbose: false });
    if (!tally || !tally.published) {
      await reportStudioMwStatus(match.slug, { status: "PUBLISHED", draft_id: did });
      if (logFn) logFn(`Detected manual Publish for '${match.slug}'.`);
    }
    if (typeof refreshStudioPane === "function") await refreshStudioPane(false);
  }

  function installManualPublishObserver(logFn) {
    if (manualPubHooked) return;
    manualPubHooked = true;
    document.addEventListener("click", (ev) => {
      if (isPipelineRunning() || getRouteStage() !== "step4_publish") return;
      const target = ev.target && ev.target.closest
        ? ev.target.closest('button, [role="button"]')
        : null;
      if (!target || isOwnUi(target)) return;
      const label = (target.innerText || target.textContent || "").trim();
      if (!/^\s*publish\s*$/i.test(label)) return;
      const draftId = extractDraftIdFromUrl();
      if (!draftId) return;
      watchManualPublishForDraft(draftId, logFn).catch(() => {});
    }, true);
  }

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

  // --- Scoped Styles for MUA v4 Draggable 6-Tab Panel ---
  const MUA_V4_CSS = [
      `#${ROOT_ID} {`,
      "  position: fixed; right: 16px; top: 64px; z-index: 999999;",
      "  font-family: system-ui, -apple-system, sans-serif; font-size: 12px;",
      "  color: #e6edf3; width: 340px;",
      "}",
      `#${ROOT_ID} .mua-pill {`,
      "  background: #161b22; color: #e6edf3; border: 1px solid #30363d;",
      "  border-radius: 10px; box-shadow: 0 10px 28px rgba(0,0,0,0.48); overflow: hidden;",
      "}",
      `#${ROOT_ID} .mua-head {`,
      "  display: flex; align-items: center; justify-content: space-between; gap: 6px;",
      "  padding: 8px 10px; background: #0d1117; border-bottom: 1px solid #30363d;",
      "  cursor: grab; user-select: none; touch-action: none;",
      "}",
      `#${ROOT_ID} .mua-head-title { font-weight: 700; font-size: 12px; }`,
      `#${ROOT_ID} .mua-step {`,
      "  font-size: 10px; padding: 2px 6px; border-radius: 999px;",
      "  background: #1f2937; color: #93c5fd; border: 1px solid #334155;",
      "}",
      `#${ROOT_ID} .mua-tabs {`,
      "  display: flex; flex-wrap: wrap; gap: 3px; padding: 6px 8px;",
      "  background: #0d1117; border-bottom: 1px solid #30363d;",
      "}",
      `#${ROOT_ID} .mua-tab {`,
      "  flex: 1 1 auto; padding: 4px 6px; font-size: 10px; font-weight: 600;",
      "  border: 1px solid #30363d; border-radius: 6px; background: #161b22;",
      "  color: #9ca3af; cursor: pointer;",
      "}",
      `#${ROOT_ID} .mua-tab.active {`,
      "  background: #1f6feb; color: #fff; border-color: #388bfd;",
      "}",
      `#${ROOT_ID} .mua-body {`,
      "  padding: 8px 10px; display: flex; flex-direction: column; gap: 7px;",
      "  max-height: 70vh; overflow-y: auto;",
      "}",
      `#${ROOT_ID} .mua-row { display: flex; gap: 6px; align-items: center; }`,
      `#${ROOT_ID} .mua-col { display: flex; flex-direction: column; gap: 4px; }`,
      `#${ROOT_ID} .mua-card {`,
      "  background: #0d1117; border: 1px solid #30363d; border-radius: 8px;",
      "  padding: 7px 8px; display: flex; flex-direction: column; gap: 5px;",
      "}",
      `#${ROOT_ID} .mua-btn {`,
      "  background: #21262d; color: #f1f3f5; border: 1px solid #3d4450;",
      "  border-radius: 6px; padding: 5px 8px; font-size: 11px; font-weight: 600;",
      "  cursor: pointer;",
      "}",
      `#${ROOT_ID} .mua-btn.primary { background: #1f6feb; border-color: #388bfd; }`,
      `#${ROOT_ID} .mua-btn.ok { background: #238636; border-color: #2ea043; }`,
      `#${ROOT_ID} .mua-btn.danger { background: #da3633; border-color: #f85149; }`,
      `#${ROOT_ID} .mua-btn:disabled { opacity: 0.5; cursor: not-allowed; }`,
      `#${ROOT_ID} .mua-input, #${ROOT_ID} .mua-select, #${ROOT_ID} .mua-textarea {`,
      "  width: 100%; box-sizing: border-box; background: #0d1117; color: #e6edf3;",
      "  border: 1px solid #30363d; border-radius: 5px; padding: 4px 6px; font-size: 11px;",
      "}",
      `#${ROOT_ID} .mua-label { font-size: 10px; color: #8b949e; }`,
      `#${ROOT_ID} .mua-muted { font-size: 10px; color: #8b949e; }`,
      `#${ROOT_ID} .mua-list {`,
      "  display: flex; flex-direction: column; gap: 4px; max-height: 180px; overflow-y: auto;",
      "}",
      `#${ROOT_ID} .mua-item {`,
      "  display: flex; align-items: center; justify-content: space-between; gap: 6px;",
      "  padding: 5px 6px; background: #161b22; border: 1px solid #30363d;",
      "  border-radius: 6px; font-size: 11px;",
      "}",
      `#${ROOT_ID} .mua-link { color: #93c5fd; text-decoration: underline; font-size: 10px; }`,
      `#${ROOT_ID} .mua-log {`,
      "  background: #010409; border: 1px solid #30363d; border-radius: 6px;",
      "  padding: 6px; font-family: ui-monospace, monospace; font-size: 10px;",
      "  max-height: 110px; overflow-y: auto; white-space: pre-wrap; color: #c9d1d9;",
      "}",
      `#${ROOT_ID} .mua-radio-row {`,
      "  display: flex; gap: 10px; align-items: center; font-size: 11px;",
      "}",
      `#${ROOT_ID} .mua-radio-row label {`,
      "  display: inline-flex; gap: 4px; align-items: center; cursor: pointer;",
      "}",
      `#${ROOT_ID} details summary { cursor: pointer; font-size: 11px; color: #c9d1d9; }`,
      `#${ROOT_ID} .mua-hidden { display: none !important; }`
  ].join("\n");

  function injectStyles() {
    if (document.getElementById(STYLE_ID)) return;
    const style = document.createElement("style");
    style.id = STYLE_ID;
    style.textContent = MUA_V4_CSS;
    document.head.appendChild(style);
  }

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
})();
