# MakerWorld Model Upload Assistant

A Tampermonkey / Violentmonkey browser userscript (`v3.1.0`) that automates multi-step model publishing on [MakerWorld](https://makerworld.com) — built specifically to pair with the output of `bulk-3mf-generator` and `bambu-3mf-generator`.

## What It Automates

1. **1-Click Folder-to-Publish Pipeline (`⚡ 1-Click` tab)**
   - Uses the browser **File System Access API** (`showDirectoryPicker`, persisted in `IndexedDB`) to link a breed's `Upload/` folder.
   - Automatically detects and queues:
     - `*.3mf` model project file (parses breed, capacity in `mL` / `fl oz`, and pet weight in `kg` / `lbs` from filename)
     - `cover 1.*` (`4:3` web cover) and `cover 2.*` (`3:4` app cover), auto-confirming MakerWorld's crop modal
     - `*.mp4` / `*.mov` showcase video
     - `real photos/` (or `photos/` / `pictures/`) subfolder: uploads `main.*` first so it locks into **Slot #1**, then shuffles and uploads remaining photos
   - **Step 1 (`/my/models/publish`)**: Selects extra-points `.3mf` option if needed, injects the `.3mf`, waits for parsing, and advances to Step 2.
   - **Step 2 (`/my/models/drafts/*/edit`)**: Uploads covers, video, and real photos; fills Title (`≤ 50` chars), Category (`Pets` / `405`), CKEditor Description, and Community Post (`≤ 500` chars); verifies and injects up to `50` live MakerWorld tags; adds **Bambu PLA Matte BOM filaments** (`11101` Charcoal, `11100` Ivory White, `11102` Ash Gray); and advances to Step 3.
   - **Step 3 (`/my/models/drafts/*/createPrintProfile`)**: Removes MakerWorld's auto-generated default profile cover, uploads real photos (`main.*` first), fills Print Profile Description, checks **Print Profile Guidelines**, and finishes with **Publish** or **Save to draft**.

2. **30 Pre-Wired Breeds + 4-Field Quick-Add (`📚 Catalog` tab)**
   - Ships with **15 cat breeds** and **15 dog breeds** (capacities, weights, sample base names, release numbers, aliases, and sculpt highlights).
   - Adding a new breed only requires Species, Breed, Base Name, and Release # — filename match keys, tag aliases, and sculpt highlights are auto-generated.

3. **Live MakerWorld Tag Verification (`🏷️ Tags` tab)**
   - Queries `/api/v1/search-service/suggest?keyword=...&type=design_tag` in batches of 6 with a 7-day `localStorage` cache (`mw_urn_tag_cache_v1`), ranking verified tags by tier (`breed` → `core` → `extra`) and usage count.

4. **Dual Copy Modes (`📝 Brief` & `✏️ Fill` tabs)**
   - **Pet Memorial Urn Series** mode with deterministic per-breed copy rotation to avoid repetitive listing text.
   - **General 3D Model** mode for non-urn models with custom category ID capture.

## Installation

1. Install [Tampermonkey](https://www.tampermonkey.net/) or [Violentmonkey](https://violentmonkey.github.io/) in Chrome / Edge (Chromium is required for `window.showDirectoryPicker` folder linking).
2. Install [makerworld-upload-assistant.user.js](https://raw.githubusercontent.com/nsiqua/makerworld-upload-assistant/main/makerworld-upload-assistant.user.js) (or create a new userscript and paste `makerworld-upload-assistant.user.js`).
3. Open `https://makerworld.com/my/models/publish` (or any draft edit / print profile page) and click **🚀 Upload Assistant** in the top-right corner.

## Expected `Upload/` Folder Layout

```text
Upload/
├── Scottish_Fold_5kg_11lbs_220ml_7.4floz_Complete_Blank_and_Lid.3mf
├── cover 1.jpg          # 4:3 web cover
├── cover 2.jpg          # 3:4 mobile/app cover
├── showcase.mp4         # Optional video (.mp4 / .mov)
└── real photos/         # Also matches: photos/, pictures/, real_pictures/
    ├── main.jpg         # Uploaded first to lock Slot #1
    ├── angle_2.jpg
    └── angle_3.jpg
```

## Ecosystem

Part of the local 3D printing automation suite:
- [`blank-generator`](https://github.com/nsiqua/blank-generator) — Hollows raw sculptures into `BLANKv1` urn blanks + lids
- [`pet-urn-customizer`](https://github.com/nsiqua/pet-urn-customizer) — **Pet Urn Customizer**: engraves custom names onto scaled urn bases
- [`bambu-3mf-generator`](https://github.com/nsiqua/bambu-3mf-generator) — Packages editable Bambu Studio `.3mf` projects
- [`bulk-3mf-generator`](https://github.com/nsiqua/bulk-3mf-generator) — Batch-generates weight-scaled `.3mf` files directly into `<Breed>/Upload/`
- **`makerworld-upload-assistant`** — Automates uploading those `Upload/` folders to MakerWorld
