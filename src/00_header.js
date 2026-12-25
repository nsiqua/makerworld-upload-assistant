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
