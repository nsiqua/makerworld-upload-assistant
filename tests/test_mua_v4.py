"""Unit and static contract tests for MakerWorld Upload Assistant v4."""

from __future__ import annotations

import json
import re
import shutil
import subprocess
import tempfile
import unittest
from pathlib import Path

REPO_ROOT = Path(__file__).resolve().parent.parent
SRC_DIR = REPO_ROOT / "src"


def _strip_js_comments_and_strings(src: str) -> str:
    """Replace JS comments, strings, regex literals, and template text with spaces."""
    out: list[str] = []
    i = 0
    n = len(src)
    prev_sig = ""
    tpl_brace_stack: list[int] = []
    while i < n:
        ch = src[i]
        nxt = src[i + 1] if i + 1 < n else ""
        if ch == "/" and nxt == "/":
            i += 2
            while i < n and src[i] != "\n":
                i += 1
            out.append("\n")
            continue
        if ch == "/" and nxt == "*":
            i += 2
            while i + 1 < n and not (src[i] == "*" and src[i + 1] == "/"):
                if src[i] == "\n":
                    out.append("\n")
                i += 1
            i += 2
            continue
        if ch in ("'", '"'):
            quote = ch
            i += 1
            while i < n:
                if src[i] == "\\":
                    i += 2
                    continue
                if src[i] == quote:
                    i += 1
                    break
                if src[i] == "\n":
                    out.append("\n")
                i += 1
            prev_sig = "s"
            continue
        if ch == "`":
            i += 1
            i = _consume_template_chunk(src, i, out, tpl_brace_stack)
            prev_sig = "s"
            continue
        if ch == "/" and _regex_can_start(prev_sig):
            i = _consume_regex_literal(src, i + 1, out)
            prev_sig = "r"
            continue
        if ch == "}" and tpl_brace_stack and tpl_brace_stack[-1] == 0:
            tpl_brace_stack.pop()
            i = _consume_template_chunk(src, i + 1, out, tpl_brace_stack)
            prev_sig = "s"
            continue
        if ch == "{" and tpl_brace_stack:
            tpl_brace_stack[-1] += 1
        elif ch == "}" and tpl_brace_stack:
            tpl_brace_stack[-1] -= 1
        out.append(ch)
        if not ch.isspace():
            prev_sig = ch
        i += 1
    return "".join(out)


def _regex_can_start(prev_sig: str) -> bool:
    """Return True if a slash following prev_sig starts a JS regex literal."""
    return prev_sig in ("", "(", "[", "{", ",", ";", ":", "=", "!", "&", "|", "?", "+", "-", "~")


def _consume_regex_literal(src: str, i: int, out: list[str]) -> int:
    """Advance past a JS regex literal body and flags."""
    n = len(src)
    in_class = False
    while i < n:
        ch = src[i]
        if ch == "\\":
            i += 2
            continue
        if ch == "[":
            in_class = True
        elif ch == "]":
            in_class = False
        elif ch == "/" and not in_class:
            i += 1
            while i < n and src[i].isalpha():
                i += 1
            break
        elif ch == "\n":
            out.append("\n")
            break
        i += 1
    return i


def _consume_template_chunk(
    src: str, i: int, out: list[str], stack: list[int]
) -> int:
    """Advance through a template literal until closing backtick or ${ expression."""
    n = len(src)
    while i < n:
        ch = src[i]
        if ch == "\\":
            i += 2
            continue
        if ch == "`":
            return i + 1
        if ch == "$" and i + 1 < n and src[i + 1] == "{":
            stack.append(0)
            return i + 2
        if ch == "\n":
            out.append("\n")
        i += 1
    return i


def _check_bracket_balance(code: str) -> tuple[bool, str]:
    """Check (), [], {} balance on comment/string-stripped JS code."""
    stripped = _strip_js_comments_and_strings(code)
    pairs = {")": "(", "]": "[", "}": "{"}
    stack: list[tuple[str, int]] = []
    line = 1
    for ch in stripped:
        if ch == "\n":
            line += 1
        elif ch in "([{":
            stack.append((ch, line))
        elif ch in ")]}":
            if not stack or stack[-1][0] != pairs[ch]:
                return False, f"Unmatched '{ch}' at line {line}"
            stack.pop()
    if stack:
        ch, ln = stack[-1]
        return False, f"Unclosed '{ch}' opened at line {ln}"
    return True, "ok"


def _measure_js_functions(code: str) -> list[tuple[str, int]]:
    """Return (name, line_count) for every top-level/named function declaration."""
    stripped = _strip_js_comments_and_strings(code)
    results: list[tuple[str, int]] = []
    fn_re = re.compile(r"\b(?:async\s+)?function\s+([A-Za-z_$][\w$]*)\s*\(")
    for match in fn_re.finditer(stripped):
        name = match.group(1)
        start_line = stripped.count("\n", 0, match.start()) + 1
        paren_idx = stripped.find("(", match.start())
        if paren_idx == -1:
            continue
        pdepth = 0
        brace_idx = -1
        for idx in range(paren_idx, len(stripped)):
            ch = stripped[idx]
            if ch == "(":
                pdepth += 1
            elif ch == ")":
                pdepth -= 1
                if pdepth == 0:
                    brace_idx = stripped.find("{", idx + 1)
                    break
        if brace_idx == -1:
            continue
        bdepth = 0
        end_idx = -1
        for idx in range(brace_idx, len(stripped)):
            ch = stripped[idx]
            if ch == "{":
                bdepth += 1
            elif ch == "}":
                bdepth -= 1
                if bdepth == 0:
                    end_idx = idx
                    break
        if end_idx == -1:
            continue
        end_line = stripped.count("\n", 0, end_idx) + 1
        results.append((name, end_line - start_line + 1))
    return results


def _extract_js_regex_literal(code: str, const_name: str) -> str:
    """Extract the pattern body of `const <name> = /.../;` from JS source."""
    match = re.search(rf"\bconst\s+{re.escape(const_name)}\s*=\s*/", code)
    if not match:
        raise AssertionError(f"Regex constant {const_name} not found")
    i = match.end()
    start = i
    in_class = False
    while i < len(code):
        ch = code[i]
        if ch == "\\":
            i += 2
            continue
        if ch == "[":
            in_class = True
        elif ch == "]":
            in_class = False
        elif ch == "/" and not in_class:
            return code[start:i]
        i += 1
    raise AssertionError(f"Unterminated regex constant {const_name}")


class TestBuildAndHeader(unittest.TestCase):
    """Contract tests for build.py and src/00_header.js."""

    def test_build_bundle_is_deterministic_with_v4_metadata(self) -> None:
        import build

        bundle_a = build.build_bundle(REPO_ROOT)
        bundle_b = build.build_bundle(REPO_ROOT)
        self.assertEqual(bundle_a, bundle_b)
        self.assertTrue(bundle_a.startswith("// ==UserScript==\n"))
        self.assertIn("@version      4.1.1", bundle_a)
        for directive in (
            "@name         MakerWorld Model Upload Assistant",
            "@namespace    mw-pet-urn-tag-studio",
            "@match        https://makerworld.com/*",
            "@grant        GM_xmlhttpRequest",
            "@grant        GM_getValue",
            "@grant        GM_setValue",
            "@grant        unsafeWindow",
            "@connect      127.0.0.1",
            "@connect      localhost",
        ):
            self.assertIn(directive, bundle_a)
        self.assertIn('(() => {\n"use strict";\n', bundle_a)
        self.assertTrue(bundle_a.endswith("\n})();\n"))

    def test_header_constants_present(self) -> None:
        text = (SRC_DIR / "00_header.js").read_text(encoding="utf-8")
        for token in (
            'STUDIO_BASE = "http://127.0.0.1:8010"',
            'CREATOR_UPLOAD_NEW_URL = "https://makerworld.com/en/my/creator-center/upload/new"',
            "MAX_V3_TAGS = 10",
            "MAX_TITLE_LEN = 50",
            "MAX_PROFILE_NAME_LEN = 50",
            "MAX_POST_LEN = 500",
            "CACHE_KEY",
            "STATE_KEY",
            "CATS_KEY",
            "CATALOG_KEY",
            "IDB_NAME",
            "IDB_STORE",
            "CACHE_TTL_MS",
            "SUGGEST_URL",
            'ROOT_ID = "mw-mua-root"',
            'STYLE_ID = "mw-mua-style"',
            "DEFAULT_CATEGORIES",
            "DEFAULT_BOM_FILAMENTS",
            '"dcs_mua_v4_pipeline"',
            '"dcs_mua_v4_panel_pos"',
            '"dcs_mua_v4_final_action"',
            '"dcs_mua_v4_auto_drain"',
            "STUDIO_POLL_MS",
        ):
            self.assertIn(token, text)

    def test_build_cli_check_and_write_in_temp_repo(self) -> None:
        import build

        with tempfile.TemporaryDirectory() as tmpd:
            tmp_root = Path(tmpd)
            tmp_src = tmp_root / "src"
            tmp_src.mkdir()
            for p in SRC_DIR.glob("*.js"):
                shutil.copy2(p, tmp_src / p.name)
            out_path = tmp_root / "makerworld-upload-assistant.user.js"
            self.assertEqual(build.main(["--check", "--root", str(tmp_root)]), 1)
            self.assertEqual(build.main(["--root", str(tmp_root)]), 0)
            self.assertTrue(out_path.is_file())
            self.assertEqual(build.main(["--check", "--root", str(tmp_root)]), 0)
            compiled = out_path.read_text(encoding="utf-8")
            out_path.write_text(compiled + "// drift\n", encoding="utf-8")
            self.assertEqual(build.main(["--check", "--root", str(tmp_root)]), 1)


class TestCoreModules(unittest.TestCase):
    """Contract tests for src/01_catalog.js through src/04_markdown_html.js."""

    def test_catalog_preserves_30_breeds(self) -> None:
        text = (SRC_DIR / "01_catalog.js").read_text(encoding="utf-8")
        catalog_block = text.split("const DEFAULT_CATALOG = [", 1)[1].split(
            "const SPECIES_PRESETS", 1
        )[0]
        cats = re.findall(r'species:\s*"cat"', catalog_block)
        dogs = re.findall(r'species:\s*"dog"', catalog_block)
        self.assertEqual(len(cats), 15)
        self.assertEqual(len(dogs), 15)
        for token in (
            "SPECIES_PRESETS",
            "SHARED_URN_CORE",
            "CUSTOM_CORE",
            "STATUE_EXTRA",
            "JUNK_BONUS_RE",
            "DEFAULT_BRIEF",
            "autoGenerateBreedFields",
            "parse3mfMetadata",
        ):
            self.assertIn(token, text)
        self.assertNotIn("DEFAULT_BOOST_TEXT", text)

    def test_storage_exports_expected_functions(self) -> None:
        text = (SRC_DIR / "02_storage.js").read_text(encoding="utf-8")
        for fn in (
            "gmGet",
            "gmSet",
            "lsGet",
            "lsSet",
            "loadCatalog",
            "saveCatalog",
            "loadBrief",
            "saveBrief",
            "loadCache",
            "saveCache",
            "openIDB",
            "saveDirHandle",
            "loadDirHandle",
        ):
            self.assertRegex(text, rf"\b(function|const)\s+{fn}\b")

    def test_copy_tags_caps_at_max_v3_tags_and_no_boost_me(self) -> None:
        text = (SRC_DIR / "03_copy_tags.js").read_text(encoding="utf-8")
        for fn in (
            "buildUrnTitle",
            "generateUrnWriteups",
            "generateGeneralWriteups",
            "buildTagPlan",
            "buildDoorbellTagPlan",
            "verifyTags",
        ):
            self.assertRegex(text, rf"\b(async\s+)?function\s+{fn}\b")
        self.assertIn("MAX_V3_TAGS", text)
        self.assertIn("tier_doorbell", text)
        self.assertIn("tier_theme", text)
        self.assertIn("tier_design", text)
        self.assertIn("fallback_top_10", text)
        self.assertIn("/api/v1/search-service/suggest", text.replace("${SUGGEST_URL}",
            "/api/v1/search-service/suggest"))
        self.assertNotIn("boost me", text.lower())
        self.assertNotIn("DEFAULT_BOOST_TEXT", text)
        self.assertNotIn("innerHTML", text)

    def test_storage_hardening_guards(self) -> None:
        text = (SRC_DIR / "02_storage.js").read_text(encoding="utf-8")
        self.assertIn('saved.filter((x) => x && typeof x === "object" && x.id)', text)
        self.assertIn("Array.isArray(raw)", text)
        self.assertIn("Math.min(MAX_V3_TAGS, Math.max(1,", text)

    def test_markdown_html_elements_escaping_and_no_boost_me(self) -> None:
        text = (SRC_DIR / "04_markdown_html.js").read_text(encoding="utf-8")
        for token in (
            "function escapeHtml",
            "function markdownToEditorHtml",
            "<table>",
            "<thead>",
            "<tbody>",
            "<blockquote>",
            "<ul>",
            "<ol>",
            "<h1>",
            "<h2>",
            "<h3>",
            "<strong>",
            "<em>",
            "<code>",
            "&lt;",
            "&gt;",
            "&amp;",
        ):
            self.assertIn(token, text)
        self.assertNotIn("boost me", text.lower())

    def test_markdown_html_runtime_if_node_available(self) -> None:
        node = shutil.which("node")
        if not node:
            self.skipTest("node not installed")
        md_js = (SRC_DIR / "04_markdown_html.js").read_text(encoding="utf-8")
        sample = "\n".join(
            [
                "# Title <script>",
                "## Section & More",
                "### Sub",
                "Hello **bold** and *italic* with `a < b`.",
                "- one",
                "- two",
                "1. first",
                "2. second",
                "> quoted line",
                "| Key | Val |",
                "| --- | --- |",
                "| A & B | <ok> |",
            ]
        )
        script = (
            f"{md_js}\n"
            f"const out = markdownToEditorHtml({json.dumps(sample)});\n"
            "console.log(out);\n"
        )
        proc = subprocess.run(
            [node, "-e", script], capture_output=True, text=True, check=True
        )
        html = proc.stdout
        for expected in (
            "<h1>Title &lt;script&gt;</h1>",
            "<h2>Section &amp; More</h2>",
            "<h3>Sub</h3>",
            "<strong>bold</strong>",
            "<em>italic</em>",
            "<code>a &lt; b</code>",
            "<ul><li>one</li><li>two</li></ul>",
            "<ol><li>first</li><li>second</li></ol>",
            "<blockquote><p>quoted line</p></blockquote>",
            "<table><thead><tr><th>Key</th><th>Val</th></tr></thead>"
            "<tbody><tr><td>A &amp; B</td><td>&lt;ok&gt;</td></tr></tbody></table>",
        ):
            self.assertIn(expected, html)
        self.assertNotIn("<script>", html)


class TestStaticSafety(unittest.TestCase):
    """Bracket balance and banned-pattern checks across src/*.js and compiled bundle."""

    def test_brackets_and_banned_patterns_in_sources_and_bundle(self) -> None:
        import build

        files = sorted(SRC_DIR.glob("*.js"))
        self.assertTrue(files)
        for path in files:
            code = path.read_text(encoding="utf-8")
            ok, msg = _check_bracket_balance(code)
            self.assertTrue(ok, f"{path.name}: {msg}")
            stripped = _strip_js_comments_and_strings(code)
            self.assertNotRegex(stripped, r"\beval\s*\(", f"{path.name} uses eval(")
            self.assertNotRegex(
                stripped, r"\bnew\s+Function\b", f"{path.name} uses new Function"
            )
            self.assertNotRegex(
                stripped, r"\binstanceof\b", f"{path.name} uses instanceof"
            )
        bundle = build.build_bundle(REPO_ROOT)
        ok, msg = _check_bracket_balance(bundle)
        self.assertTrue(ok, f"bundle: {msg}")
        stripped_bundle = _strip_js_comments_and_strings(bundle)
        self.assertNotRegex(stripped_bundle, r"\beval\s*\(")
        self.assertNotRegex(stripped_bundle, r"\bnew\s+Function\b")
        self.assertNotRegex(stripped_bundle, r"\binstanceof\b")


class TestV3DomAndSteps(unittest.TestCase):
    """Contract tests for src/05_v3_dom.js and src/06_v3_steps.js."""

    def test_v3_dom_exports_and_no_sleep_redeclaration(self) -> None:
        text = (SRC_DIR / "05_v3_dom.js").read_text(encoding="utf-8")
        for fn in (
            "isVisible",
            "waitUntil",
            "getRouteStage",
            "extractDraftIdFromUrl",
            "setNativeInputValue",
            "injectFilesToInput",
            "findButtonByText",
            "findStep1FileInput",
            "findStep2FileInputs",
            "findDrawerElement",
            "findDrawerFileInput",
            "findScopedCKEditor",
            "confirmCoverCropModal",
            "selectMuiCategory",
            "injectV3Tags",
            "applyV3BomFilaments",
            "toggleMuiSwitchByLabel",
            "selectRadioByLabel",
        ):
            self.assertRegex(text, rf"\b(async\s+)?function\s+{fn}\b")
        self.assertNotRegex(text, r"\bfunction\s+sleep\b")

    def test_v3_steps_exports(self) -> None:
        text = (SRC_DIR / "06_v3_steps.js").read_text(encoding="utf-8")
        for fn in (
            "runStep1Files",
            "runStep2Info",
            "runStep3Profiles",
            "runStep4Publish",
        ):
            self.assertRegex(text, rf"\basync\s+function\s+{fn}\b")

    def test_page_text_excludes_own_ui_and_step2_dom_hardening(self) -> None:
        dom_text = (SRC_DIR / "05_v3_dom.js").read_text(encoding="utf-8")
        steps_text = (SRC_DIR / "06_v3_steps.js").read_text(encoding="utf-8")
        self.assertIn("function pageContainsText", dom_text)
        self.assertIn("ROOT_ID", dom_text)
        self.assertIn("isOwnUi", dom_text)
        self.assertNotIn("bodyContainsText", steps_text)
        self.assertIn("pageContainsText", steps_text)
        self.assertNotIn("Waiting for 'Sliced successfully'", steps_text)
        self.assertIn("function isStep1Sliced", steps_text)
        self.assertIn("NEXT_BTN_RE", steps_text)
        self.assertIn("function isUsableUploadFileInput", dom_text)
        self.assertIn('.closest(".ck, .ck-editor, .ck-toolbar")', dom_text)
        self.assertIn("function findVisibleInputByPlaceholder", dom_text)
        self.assertIn("category keyword", dom_text)
        self.assertIn("separate tags", dom_text)
        self.assertIn("Give your model a good name", steps_text)
        self.assertIn(r"(?:\\(\\d+\\))?", dom_text)
        tag_re = re.compile(r"^\s*" + re.escape("doorbell") + r"\s*(?:\(\d+\))?\s*$", re.I)
        self.assertTrue(tag_re.match("doorbell(884)"))
        self.assertTrue(tag_re.match("doorbell"))
        self.assertFalse(tag_re.match("doorbell mount"))

    def test_v4_0_2_live_dom_fixes(self) -> None:
        dom_text = (SRC_DIR / "05_v3_dom.js").read_text(encoding="utf-8")
        steps_text = (SRC_DIR / "06_v3_steps.js").read_text(encoding="utf-8")
        self.assertIn("function setCKEditorHtml", dom_text)
        self.assertIn("ClipboardEvent", dom_text)
        self.assertIn("function getV3TagCount", dom_text)
        self.assertIn("isDisabledEl(input)", dom_text)
        self.assertIn("'.MuiDrawer-paper, [role=\"dialog\"]", dom_text)
        self.assertNotIn("semi-sidesheet, aside", dom_text)
        self.assertIn("BOM_MULTIPACK_RE", dom_text)
        self.assertIn("function collectCascaderRowsForSku", dom_text)
        self.assertIn("clickEl: spoolHit.lbl", dom_text)
        self.assertIn("clickEl: refillHit.lbl", dom_text)
        self.assertIn("variant: \"refill\"", dom_text)
        self.assertIn("function selectExclusiveProgramCard", dom_text)
        self.assertIn("aria-expanded", dom_text)
        self.assertIn("function findVisibleTextMatch", dom_text)
        self.assertIn('selector = "input"', dom_text)
        self.assertIn("function findStep1SliceError", steps_text)
        self.assertIn("failHits", steps_text)
        self.assertIn("setCKEditorHtml(document", steps_text)
        self.assertIn("setCKEditorHtml(drawer", steps_text)
        self.assertIn("selectExclusiveProgramCard", steps_text)
        self.assertIn("Share the story of this model", steps_text)

    def test_v4_0_3_general_bom_toggle_and_cascader(self) -> None:
        dom_text = (SRC_DIR / "05_v3_dom.js").read_text(encoding="utf-8")
        self.assertIn("function ensureGeneralBomEnabled", dom_text)
        self.assertIn("General bill of materials", dom_text)
        self.assertIn("findSwitchInputNearLabel(/General bill of materials/i", dom_text)
        self.assertIn("await ensureGeneralBomEnabled(logFn, isAborted)", dom_text)
        self.assertIn('[role="menuitem"], .semi-cascader-option', dom_text)
        self.assertIn('input:checked, [aria-checked="true"]', dom_text)
        self.assertIn("scrollIntoView", dom_text)
        self.assertIn("match.row.click()", dom_text)
        self.assertIn(".semi-cascader", dom_text)
        self.assertIn(".bom-quantity-input", dom_text)

    def test_route_stage_and_draft_id_regexes(self) -> None:
        text = (SRC_DIR / "05_v3_dom.js").read_text(encoding="utf-8")
        step1_re = re.compile(_extract_js_regex_literal(text, "ROUTE_STEP1_RE"))
        step2_re = re.compile(_extract_js_regex_literal(text, "ROUTE_STEP2_RE"))
        step3_re = re.compile(_extract_js_regex_literal(text, "ROUTE_STEP3_RE"))
        step4_re = re.compile(_extract_js_regex_literal(text, "ROUTE_STEP4_RE"))
        manage_re = re.compile(_extract_js_regex_literal(text, "ROUTE_MANAGE_RE"))
        draft_re = re.compile(_extract_js_regex_literal(text, "ROUTE_DRAFT_ID_RE"))

        def stage_of(path: str) -> str:
            if step1_re.search(path):
                return "step1_files"
            if step2_re.search(path):
                return "step2_info"
            if step3_re.search(path):
                return "step3_profiles"
            if step4_re.search(path):
                return "step4_publish"
            if manage_re.search(path):
                return "publish_manage"
            return "other"

        def draft_of(url: str) -> str:
            m = draft_re.search(url)
            if not m or m.group(1) == "new":
                return ""
            return m.group(1)

        self.assertEqual(stage_of("/en/my/creator-center/upload/new"), "step1_files")
        self.assertEqual(stage_of("/en/my/creator-center/upload/11382541/files"), "step1_files")
        self.assertEqual(stage_of("/en/my/creator-center/upload/11382541/info"), "step2_info")
        self.assertEqual(stage_of("/de/my/creator-center/upload/999/info"), "step2_info")
        self.assertEqual(
            stage_of("/en/my/creator-center/upload/11382541/profiles"), "step3_profiles"
        )
        self.assertEqual(
            stage_of("/en/my/creator-center/upload/11382541/publish"), "step4_publish"
        )
        self.assertEqual(stage_of("/en/my/creator-center/publish-manage"), "publish_manage")
        self.assertEqual(stage_of("/en/models/12345"), "other")

        self.assertEqual(
            draft_of("https://makerworld.com/en/my/creator-center/upload/11382541/info"),
            "11382541",
        )
        self.assertEqual(
            draft_of("https://makerworld.com/de/my/creator-center/upload/999/publish"),
            "999",
        )
        self.assertEqual(
            draft_of("https://makerworld.com/en/my/creator-center/upload/new"),
            "",
        )

    def test_v3_contract_tokens_and_no_legacy_selectors(self) -> None:
        dom_text = (SRC_DIR / "05_v3_dom.js").read_text(encoding="utf-8")
        steps_text = (SRC_DIR / "06_v3_steps.js").read_text(encoding="utf-8")
        combined = dom_text + "\n" + steps_text
        for legacy in (".js-scroll-", "findFormik", "innerHTML"):
            self.assertNotIn(legacy, dom_text, f"Unexpected {legacy} in 05_v3_dom.js")
            self.assertNotIn(legacy, steps_text, f"Unexpected {legacy} in 06_v3_steps.js")
        for token in (
            "Sliced successfully",
            "Web/App cover: 4:3",
            "App prefers 3:4 cover",
            "Real photos",
            "semi-cascader",
            "Filament with spool",
            "Agree & Join",
            "Exclusive model",
            "14-Day Exclusive First Release",
            "Link a community post",
            "Publish now",
            "Schedule publish",
            "Saved successfully",
        ):
            self.assertIn(token, combined, f"Missing contract token: {token}")

    def test_v3_function_and_line_length_limits(self) -> None:
        for fname in ("05_v3_dom.js", "06_v3_steps.js"):
            code = (SRC_DIR / fname).read_text(encoding="utf-8")
            for lineno, line in enumerate(code.splitlines(), start=1):
                self.assertLessEqual(
                    len(line), 100, f"{fname}:{lineno} exceeds 100 chars ({len(line)})"
                )
            funcs = _measure_js_functions(code)
            self.assertTrue(funcs, f"No functions parsed in {fname}")
            for fn_name, count in funcs:
                self.assertLess(
                    count, 50, f"{fname}:{fn_name} is {count} lines (must be < 50)"
                )

    def test_v3_runtime_route_helpers_if_node_available(self) -> None:
        node = shutil.which("node")
        if not node:
            self.skipTest("node not installed")
        dom_js = (SRC_DIR / "05_v3_dom.js").read_text(encoding="utf-8")
        draft_url = "https://makerworld.com/en/my/creator-center/upload/11382541/info"
        new_url = "https://makerworld.com/en/my/creator-center/upload/new"
        script = (
            "const window = { location: { pathname: '', href: '' } };\n"
            "const document = { body: null };\n"
            f"{dom_js}\n"
            "console.log(JSON.stringify({"
            "a: getRouteStage('/en/my/creator-center/upload/new'),"
            "b: getRouteStage('/de/my/creator-center/upload/999/info'),"
            f"c: extractDraftIdFromUrl('{draft_url}'),"
            f"d: extractDraftIdFromUrl('{new_url}')"
            "}));\n"
        )
        proc = subprocess.run([node, "-e", script], capture_output=True, text=True, check=True)
        data = json.loads(proc.stdout)
        self.assertEqual(data["a"], "step1_files")
        self.assertEqual(data["b"], "step2_info")
        self.assertEqual(data["c"], "11382541")
        self.assertEqual(data["d"], "")


class TestBridgeScannerAndPipeline(unittest.TestCase):
    """Contract and quality checks for src/07..09."""

    def test_studio_bridge_endpoints_and_headers(self) -> None:
        code = (SRC_DIR / "07_studio_bridge.js").read_text(encoding="utf-8")
        for token in (
            "GM_xmlhttpRequest",
            "X-MUA-Version",
            "/api/mw/status?ping=1",
            "/api/mw/queue",
            "/api/mw/bundle/",
            "/status",
            "downloadAssetAsFile",
            "buildPayloadFromListing",
            "fetchStudioPayload",
            "https://makerworld.com/",
            "markdownToEditorHtml",
        ):
            self.assertIn(token, code, f"Missing bridge token: {token}")

    def test_folder_scanner_supports_listing_and_urn(self) -> None:
        code = (SRC_DIR / "08_folder_scanner.js").read_text(encoding="utf-8")
        for token in (
            "scanUploadDirectory",
            "buildPayloadFromFolder",
            "folder_listing",
            "folder_urn",
            "listing\\.json",
            "parse3mfMetadata",
            "generateUrnWriteups",
            "DEFAULT_BOM_FILAMENTS",
            "PERMISSION_REQUIRED",
        ):
            self.assertIn(token, code, f"Missing folder scanner token: {token}")

    def test_pipeline_persistence_statuses_and_autodrain(self) -> None:
        code = (SRC_DIR / "09_pipeline.js").read_text(encoding="utf-8")
        for token in (
            "STORE_KEYS.pipeline",
            "loadPipeline",
            "savePipeline",
            "clearPipeline",
            "stopPipeline",
            "runPipelineOnCurrentPage",
            "startStudioItem",
            "startAutoDrain",
            "resumePipelineIfActive",
            '"DRAFT"',
            '"PUBLISHED"',
            '"FAILED"',
            "CREATOR_UPLOAD_NEW_URL",
        ):
            self.assertIn(token, code, f"Missing pipeline token: {token}")

    def test_v4_1_1_persistent_auto_drain_watch(self) -> None:
        pipe = (SRC_DIR / "09_pipeline.js").read_text(encoding="utf-8")
        panel = (SRC_DIR / "11_ui_panel.js").read_text(encoding="utf-8")
        main = (SRC_DIR / "12_main.js").read_text(encoding="utf-8")
        for token in (
            "function isAutoDrainArmed",
            "function setAutoDrainArmed",
            "function toggleAutoDrain",
            "STORE_KEYS.autoDrain",
            "setAutoDrainArmed(false)",
            "isAutoDrainArmed()",
            r"/\/upload\/new\/?$/i",
            "watching Studio",
        ):
            self.assertIn(token, pipe, f"Missing pipeline token: {token!r}")
        for token in (
            "function updateAutoDrainButton",
            "Auto-Drain: ON",
            "uiState.autoDrainBtn",
            "toggleAutoDrain",
        ):
            self.assertIn(token, panel, f"Missing panel token: {token!r}")
        for token in (
            "async function pollStudioWatch",
            "STUDIO_POLL_MS",
            "isAutoDrainArmed()",
            "refreshStudioPane(false)",
            "startStudioItem",
            "updateAutoDrainButton()",
        ):
            self.assertIn(token, main, f"Missing main token: {token!r}")

    def test_bridge_scanner_pipeline_limits_and_safety(self) -> None:
        for fname in ("07_studio_bridge.js", "08_folder_scanner.js", "09_pipeline.js"):
            code = (SRC_DIR / fname).read_text(encoding="utf-8")
            for lineno, line in enumerate(code.splitlines(), start=1):
                self.assertLessEqual(
                    len(line), 100, f"{fname}:{lineno} exceeds 100 chars ({len(line)})"
                )
            for banned in ("innerHTML", "eval(", "new Function", "instanceof"):
                self.assertNotIn(banned, code, f"Banned token {banned!r} in {fname}")
            funcs = _measure_js_functions(code)
            self.assertTrue(funcs, f"No functions parsed in {fname}")
            for fn_name, count in funcs:
                self.assertLess(
                    count, 50, f"{fname}:{fn_name} is {count} lines (must be < 50)"
                )


class TestUiPanelAndBundle(unittest.TestCase):
    """Contract and quality checks for src/10..12 and compiled bundle."""

    def test_ui_drag_tabs_and_defaults(self) -> None:
        panel = (SRC_DIR / "11_ui_panel.js").read_text(encoding="utf-8")
        main = (SRC_DIR / "12_main.js").read_text(encoding="utf-8")
        for token in (
            "clampPanelPosition",
            "applyPanelPosition",
            "restorePanelPosition",
            "resetPanelPosition",
            "captureHeaderPointer",
            "setupPanelDrag",
            "STORE_KEYS.panelPos",
            "Studio Queue",
            "Folder",
            "Catalog",
            "Brief",
            "Tags",
            "Fill",
            "Save Draft",
            "Publish",
            "Run 1 Next",
            "Auto-Drain",
            "MAX_V3_TAGS",
        ):
            self.assertIn(token, panel, f"Missing UI token: {token}")
        self.assertIn("resumePipelineIfActive", main)
        self.assertIn("bootMuaV4", main)

    def test_mw_sync_module_and_ui_controls(self) -> None:
        bridge = (SRC_DIR / "07_studio_bridge.js").read_text(encoding="utf-8")
        self.assertIn("function resetStudioMwStatus", bridge)
        self.assertIn("/reset", bridge)
        self.assertIn('MUA_CLIENT_VERSION = "4.1.1"', bridge)

        sync_path = SRC_DIR / "09_mw_sync.js"
        self.assertTrue(sync_path.is_file(), "src/09_mw_sync.js missing")
        sync_code = sync_path.read_text(encoding="utf-8")
        for lineno, line in enumerate(sync_code.splitlines(), start=1):
            self.assertLessEqual(
                len(line), 100, f"09_mw_sync.js:{lineno} exceeds 100 chars ({len(line)})"
            )
        for banned in ("innerHTML", "eval(", "new Function", "instanceof"):
            self.assertNotIn(banned, sync_code, f"Banned token {banned!r} in 09_mw_sync.js")
        for fn_name, count in _measure_js_functions(sync_code):
            self.assertLess(
                count, 50, f"09_mw_sync.js:{fn_name} is {count} lines (must be < 50)"
            )
        for token in (
            "function getNextBuildId",
            "function fetchPublishManagePage",
            "function fetchMakerWorldPublishSnapshot",
            "function syncStudioDraftsWithMakerWorld",
            "function installManualPublishObserver",
            "/_next/data/",
            "__NEXT_DATA__",
            "allTabsComplete",
            "resetStudioMwStatus",
            "/models/",
            "succeeded",
            "verifying",
            "scheduled",
            "step4_publish",
        ):
            self.assertIn(token, sync_code, f"Missing sync token: {token!r}")

        panel = (SRC_DIR / "11_ui_panel.js").read_text(encoding="utf-8")
        for token in (
            "MUA v4.1.1",
            "Sync MW",
            "Re-queue",
            "syncStudioDraftsWithMakerWorld",
            "resetStudioMwStatus",
        ):
            self.assertIn(token, panel, f"Missing UI sync token: {token!r}")

        main = (SRC_DIR / "12_main.js").read_text(encoding="utf-8")
        self.assertIn("installManualPublishObserver", main)
        self.assertIn("syncStudioDraftsWithMakerWorld", main)
        self.assertIn("publish_manage", main)

    def test_ui_and_main_function_lengths_and_safety(self) -> None:
        for fname in ("10_styles.js", "11_ui_panel.js", "12_main.js"):
            code = (SRC_DIR / fname).read_text(encoding="utf-8")
            for banned in ("innerHTML", "eval(", "new Function", "instanceof"):
                self.assertNotIn(banned, code, f"Banned token {banned!r} in {fname}")
            funcs = _measure_js_functions(code)
            self.assertTrue(funcs, f"No functions parsed in {fname}")
            for fn_name, count in funcs:
                self.assertLess(
                    count, 50, f"{fname}:{fn_name} is {count} lines (must be < 50)"
                )

    def test_compiled_bundle_matches_src(self) -> None:
        import build

        bundle_path = REPO_ROOT / "makerworld-upload-assistant.user.js"
        self.assertTrue(bundle_path.is_file(), "Compiled bundle missing")
        self.assertEqual(
            bundle_path.read_bytes(),
            build.build_bundle(REPO_ROOT).encode("utf-8"),
            "Bundle out of date; run python build.py",
        )


if __name__ == "__main__":
    unittest.main()
