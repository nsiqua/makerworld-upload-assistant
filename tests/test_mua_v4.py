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


class TestBuildAndHeader(unittest.TestCase):
    """Contract tests for build.py and src/00_header.js."""

    def test_build_bundle_is_deterministic_with_v4_metadata(self) -> None:
        import build

        bundle_a = build.build_bundle(REPO_ROOT)
        bundle_b = build.build_bundle(REPO_ROOT)
        self.assertEqual(bundle_a, bundle_b)
        self.assertTrue(bundle_a.startswith("// ==UserScript==\n"))
        self.assertIn("@version      4.0.0", bundle_a)
        for directive in (
            "@name         MakerWorld Model Upload Assistant",
            "@namespace    mw-pet-urn-tag-studio",
            "@match        https://makerworld.com/*",
            "@grant        GM_xmlhttpRequest",
            "@grant        GM_getValue",
            "@grant        GM_setValue",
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


if __name__ == "__main__":
    unittest.main()
