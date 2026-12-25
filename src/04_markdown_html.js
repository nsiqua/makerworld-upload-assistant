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
