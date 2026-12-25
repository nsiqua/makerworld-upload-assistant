# MakerWorld Model Upload Assistant (`v4.0.0`)

A Tampermonkey / Violentmonkey browser userscript (`v4.0.0`) targeting **MakerWorld Creator Center v3** (`/en/my/creator-center/upload/{new|id}/{files|info|profiles|publish}`), built for both **Doorbell Cover Studio** automated publishing and **Pet Memorial Urn** local-folder uploads.

## Key Features

1. **Studio Queue Bridge (`Studio Queue` tab — zero folder prompts)**
   - Connects directly to Doorbell Cover Studio (`http://127.0.0.1:8010/api/mw/*`) via `GM_xmlhttpRequest`.
   - Lists oldest-first upload-ready covers (`PASS`/`WARN` CAD + `READY` SEO + `READY`/approved photos + `.3mf`), skipping `batch_excluded` and already-drafted/published covers.
   - Displays **Saved Drafts** with direct MakerWorld links and reports `UPLOADING` / `DRAFT` / `PUBLISHED` / `FAILED` status back to Studio.
   - **Finish with** selector defaults to **`Save Draft`** (safe test mode) and switches cleanly to **`Publish`** for batch runs.
   - Supports per-item **`Upload`**, **`Run 1 Next`**, **`Auto-Drain`**, and **`Stop`**.

2. **Creator Center v3 4-Step Engine (`src/05_v3_dom.js`, `src/06_v3_steps.js`)**
   - **Step 1 (`files`):** Injects `.3mf` and waits for `Sliced successfully`.
   - **Step 2 (`info`):** Uploads `Cover 1` (`4:3`) and `Cover 2` (`3:4`) with auto crop-modal confirm, uploads `Real photos` (`1.jpg` / `main.*` first), fills Model Name (`≤ 50`), selects MUI Category (`Household / Decor` or `Pets`), writes CKEditor 5 HTML description (Markdown tables/headings/lists/blockquotes; **no duplicate Boost Me**), and injects up to **10 verified tags**.
   - **Step 3 (`profiles`):** Opens the Print Profile drawer, sets profile name (`≤ 50`), removes default auto-generated cover, uploads real photos, fills profile description, saves drawer, and selects General BOM filaments (`Filament with spool / 1kg`, excluding refills) via Semi Design Cascader.
   - **Step 4 (`publish`):** Sets Upload Source, Visibility, Exclusive Model Program (auto-accepting terms modal), Community Post (`≤ 500`), Publish Time, and clicks **`Save`** or **`Publish`**.

3. **Preserved Local Folder & Pet Memorial Urn Workflows**
   - **`Folder` tab:** Links a local `Upload/` directory via `showDirectoryPicker` (IndexedDB-persisted) and auto-detects either `listing.json` (Doorbell/Generic) or a Pet Memorial Urn `.3mf`.
   - **`Catalog` / `Brief` / `Tags` / `Fill` tabs:** Preserves all **30 pre-wired cat & dog breeds**, 4-field Quick-Add, Export/Import JSON, copy rotation, live tag verification (**10-tag v3 cap**), and manual Creator Center v3 fill helpers.

4. **Draggable Panel**
   - Drag the panel header anywhere inside the viewport (persisted via `GM_setValue`, clamped with an 8px margin, double-click header to reset).

## Building from Source

```powershell
python build.py          # Compiles src/00_header.js..src/12_main.js -> makerworld-upload-assistant.user.js
python build.py --check  # Verifies bundle matches compiled src/
python -m unittest tests.test_mua_v4 -v
```

## Installation

1. Install [Tampermonkey](https://www.tampermonkey.net/) or [Violentmonkey](https://violentmonkey.github.io/) in Chrome / Edge.
2. Install or update from `makerworld-upload-assistant.user.js` (`v4.0.0`).
3. Open `https://makerworld.com/en/my/creator-center/upload/new` — the **MUA v4.0** panel opens automatically.
