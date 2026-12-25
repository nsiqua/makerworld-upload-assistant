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
