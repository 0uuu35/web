/**
 * MarkdownGraphIO — Zero-dependency Obsidian Vault & Standard Markdown Graph Engine + PKZIP Exporter
 * Works identically in the browser (`window.MarkdownGraphIO`) and Node.js (`module.exports`).
 */
(function (root, factory) {
  const api = factory();
  if (typeof module !== 'undefined' && module.exports) {
    module.exports = api;
  }
  if (typeof root !== 'undefined' && root) {
    root.MarkdownGraphIO = api;
  }
})(typeof globalThis !== 'undefined' ? globalThis : typeof window !== 'undefined' ? window : this, function () {
  'use strict';

  const PALETTE = [
    '#7C9CFF', // periwinkle
    '#F48FB1', // rose
    '#64DFDF', // cyan-mint
    '#FFD166', // warm gold
    '#B388FF', // lavender
    '#80ED99', // sage green
    '#FF9F7A', // coral peach
    '#56CFE1', // sky teal
    '#F7AEF8', // orchid
    '#A3C4F3', // soft blue
  ];

  const VALID_SHAPES = ['circle', 'rounded', 'hexagon', 'diamond', 'star', 'heart'];
  const IGNORED_DIRS = new Set(['.git', '.obsidian', 'node_modules', '.trash', '.Trash', '__MACOSX']);
  const MARKDOWN_EXT_RE = /\.(md|markdown)$/i;
  const IMAGE_EXT_RE = /\.(png|jpe?g|gif|webp|svg|bmp|ico|avif)$/i;
  const NON_NOTE_EXT_RE = /\.(png|jpe?g|gif|webp|svg|bmp|ico|avif|pdf|mp3|wav|ogg|m4a|mp4|webm|mov|avi|zip|rar|7z|tar|gz|docx?|xlsx?|pptx?|csv|json|xml|yaml|yml|css|js|ts|html?|canvas|excalidraw)$/i;
  const WINDOWS_RESERVED_RE = /^(con|prn|aux|nul|com[1-9]|lpt[1-9])$/i;
  const GHOST_GROUP = '待创建双链';
  const GHOST_COLOR = '#94A3B8';
  const MAX_BROWSER_FILES = 1000;
  const MAX_BROWSER_MD_BYTES = 2 * 1024 * 1024;
  const MAX_BROWSER_IMAGE_BYTES = 800 * 1024;

  // =========================================================================
  // Path & String Utilities
  // =========================================================================

  function normalizePosixPath(rawPath) {
    if (!rawPath || typeof rawPath !== 'string') return '';
    let p = rawPath.replace(/\\/g, '/').trim();
    p = p.replace(/^\/+/, '');
    const parts = [];
    for (const seg of p.split('/')) {
      if (!seg || seg === '.') continue;
      if (seg === '..') {
        if (parts.length > 0 && parts[parts.length - 1] !== '..') {
          parts.pop();
        }
      } else {
        parts.push(seg);
      }
    }
    return parts.join('/');
  }

  function posixDirname(p) {
    const clean = normalizePosixPath(p);
    const idx = clean.lastIndexOf('/');
    return idx === -1 ? '' : clean.slice(0, idx);
  }

  function posixBasename(p) {
    const clean = normalizePosixPath(p);
    const idx = clean.lastIndexOf('/');
    return idx === -1 ? clean : clean.slice(idx + 1);
  }

  function stripMarkdownExt(p) {
    return String(p || '').replace(MARKDOWN_EXT_RE, '');
  }

  function resolveRelativePosix(baseDir, relTarget) {
    const cleanTarget = String(relTarget || '').replace(/\\/g, '/').trim();
    if (!cleanTarget) return '';
    if (cleanTarget.startsWith('/')) {
      return normalizePosixPath(cleanTarget.slice(1));
    }
    const combined = baseDir ? `${baseDir}/${cleanTarget}` : cleanTarget;
    return normalizePosixPath(combined);
  }

  function lookupKey(str) {
    return String(str || '')
      .replace(/\\/g, '/')
      .trim()
      .replace(/^\/+/, '')
      .toLowerCase();
  }

  function safeDecodeURIComponent(str) {
    try {
      return decodeURIComponent(str);
    } catch {
      return str;
    }
  }

  function isValidColor(val) {
    if (!val || typeof val !== 'string') return false;
    const s = val.trim();
    return (
      /^#([0-9a-fA-F]{3}|[0-9a-fA-F]{6}|[0-9a-fA-F]{8})$/.test(s) ||
      /^rgba?\(\s*[\d.]+\s*,\s*[\d.]+\s*,\s*[\d.]+(\s*,\s*[\d.]+)?\s*\)$/i.test(s) ||
      /^hsla?\(\s*[\d.]+\s*,\s*[\d.]+%\s*,\s*[\d.]+%(\s*,\s*[\d.]+)?\s*\)$/i.test(s)
    );
  }

  function isHttpOrDataUrl(val) {
    if (!val || typeof val !== 'string') return false;
    return /^(https?:\/\/|data:image\/)/i.test(val.trim());
  }

  function isSafeExternalUrl(val) {
    if (!val || typeof val !== 'string') return false;
    return /^(https?:\/\/|obsidian:\/\/)/i.test(val.trim());
  }

  function sanitizeFilename(name, fallback = '未命名笔记') {
    let s = String(name == null ? '' : name)
      .replace(/[\x00-\x1f\x7f]/g, '')
      .replace(/[\/\\:*?"<>|]/g, '-')
      .replace(/\s+/g, ' ')
      .trim();
    // Strip trailing dots and spaces (forbidden on Windows)
    s = s.replace(/[. ]+$/g, '').replace(/^\.+/, '').trim();
    if (!s) s = fallback;
    if (WINDOWS_RESERVED_RE.test(s)) {
      s = `${s}_note`;
    }
    if (s.length > 80) {
      s = s.slice(0, 80).replace(/[. ]+$/g, '').trim() || fallback;
    }
    return s;
  }

  function encodeMarkdownLinkPath(relPath) {
    return String(relPath || '')
      .split('/')
      .map((seg) => {
        if (seg === '.' || seg === '..') return seg;
        return seg
          .replace(/%/g, '%25')
          .replace(/ /g, '%20')
          .replace(/#/g, '%23')
          .replace(/\?/g, '%3F')
          .replace(/\(/g, '%28')
          .replace(/\)/g, '%29')
          .replace(/\[/g, '%5B')
          .replace(/\]/g, '%5D');
      })
      .join('/');
  }

  function encodeUtf8(str) {
    if (typeof TextEncoder !== 'undefined') {
      return new TextEncoder().encode(str);
    }
    // Fallback UTF-8 encoder for environments without TextEncoder
    const bytes = [];
    for (let i = 0; i < str.length; i++) {
      let code = str.charCodeAt(i);
      if (code >= 0xd800 && code <= 0xdbff && i + 1 < str.length) {
        const next = str.charCodeAt(i + 1);
        if (next >= 0xdc00 && next <= 0xdfff) {
          code = ((code - 0xd800) << 10) + (next - 0xdc00) + 0x10000;
          i++;
        }
      }
      if (code < 0x80) {
        bytes.push(code);
      } else if (code < 0x800) {
        bytes.push(0xc0 | (code >> 6), 0x80 | (code & 0x3f));
      } else if (code < 0x10000) {
        bytes.push(0xe0 | (code >> 12), 0x80 | ((code >> 6) & 0x3f), 0x80 | (code & 0x3f));
      } else {
        bytes.push(
          0xf0 | (code >> 18),
          0x80 | ((code >> 12) & 0x3f),
          0x80 | ((code >> 6) & 0x3f),
          0x80 | (code & 0x3f)
        );
      }
    }
    return new Uint8Array(bytes);
  }

  // =========================================================================
  // YAML Frontmatter Parser (Zero-dependency, Obsidian-friendly)
  // =========================================================================

  function stripInlineYamlComment(raw) {
    let inSingle = false;
    let inDouble = false;
    let wikiDepth = 0;
    for (let i = 0; i < raw.length; i++) {
      const ch = raw[i];
      if (ch === '\\' && inDouble) {
        i++;
        continue;
      }
      if (ch === "'" && !inDouble) {
        inSingle = !inSingle;
        continue;
      }
      if (ch === '"' && !inSingle) {
        inDouble = !inDouble;
        continue;
      }
      if (!inSingle && !inDouble) {
        if (ch === '[' && raw[i + 1] === '[') {
          wikiDepth++;
          i++;
          continue;
        }
        if (ch === ']' && raw[i + 1] === ']' && wikiDepth > 0) {
          wikiDepth--;
          i++;
          continue;
        }
        if (ch === '#' && wikiDepth === 0 && i > 0 && /\s/.test(raw[i - 1])) {
          // Treat as comment only if preceded by non-whitespace earlier AND followed by whitespace or EOL
          const before = raw.slice(0, i).trim();
          const next = raw[i + 1];
          if (before.length > 0 && (!next || /\s/.test(next))) {
            return raw.slice(0, i).trimEnd();
          }
        }
      }
    }
    return raw.trimEnd();
  }

  function parseYamlScalar(raw) {
    if (raw == null) return '';
    const trimmed = stripInlineYamlComment(String(raw)).trim();
    if (!trimmed) return '';

    // Preserve unquoted Obsidian wikilinks like [[Target]] or ![[img.png]]
    if (/^!?\[\[[^\[\]]+\]\]$/.test(trimmed)) {
      return trimmed;
    }

    // Double-quoted string
    if (trimmed.length >= 2 && trimmed.startsWith('"') && trimmed.endsWith('"')) {
      try {
        return JSON.parse(trimmed);
      } catch {
        return trimmed
          .slice(1, -1)
          .replace(/\\n/g, '\n')
          .replace(/\\t/g, '\t')
          .replace(/\\"/g, '"')
          .replace(/\\\\/g, '\\');
      }
    }

    // Single-quoted string
    if (trimmed.length >= 2 && trimmed.startsWith("'") && trimmed.endsWith("'")) {
      return trimmed.slice(1, -1).replace(/''/g, "'");
    }

    // Inline flow array: [a, b, "c", [[D]]]
    if (trimmed.startsWith('[') && trimmed.endsWith(']')) {
      return parseYamlInlineArray(trimmed.slice(1, -1));
    }

    // Booleans / null / numbers
    const lower = trimmed.toLowerCase();
    if (lower === 'true') return true;
    if (lower === 'false') return false;
    if (lower === 'null' || lower === '~') return null;
    if (/^-?(?:0|[1-9]\d*)(?:\.\d+)?$/.test(trimmed)) {
      const num = Number(trimmed);
      if (Number.isFinite(num)) return num;
    }

    return trimmed;
  }

  function parseYamlInlineArray(inner) {
    const content = inner.trim();
    if (!content) return [];
    const items = [];
    let buf = '';
    let inSingle = false;
    let inDouble = false;
    let bracketDepth = 0;

    for (let i = 0; i < content.length; i++) {
      const ch = content[i];
      if (ch === '\\' && inDouble && i + 1 < content.length) {
        buf += ch + content[i + 1];
        i++;
        continue;
      }
      if (ch === "'" && !inDouble) {
        inSingle = !inSingle;
        buf += ch;
        continue;
      }
      if (ch === '"' && !inSingle) {
        inDouble = !inDouble;
        buf += ch;
        continue;
      }
      if (!inSingle && !inDouble) {
        if (ch === '[') {
          bracketDepth++;
          buf += ch;
          continue;
        }
        if (ch === ']') {
          bracketDepth = Math.max(0, bracketDepth - 1);
          buf += ch;
          continue;
        }
        if (ch === ',' && bracketDepth === 0) {
          const val = parseYamlScalar(buf);
          if (val !== '' && val !== null) items.push(val);
          buf = '';
          continue;
        }
      }
      buf += ch;
    }
    const last = parseYamlScalar(buf);
    if (last !== '' && last !== null) items.push(last);
    return items;
  }

  /**
   * Parses YAML frontmatter delimited by `---` at the start of a Markdown document.
   * Returns `{ frontmatter: Object, body: string, hasFrontmatter: boolean }`.
   */
  function parseYamlFrontmatter(rawContent) {
    const text = String(rawContent == null ? '' : rawContent).replace(/^\uFEFF/, '');
    const normalized = text.replace(/\r\n/g, '\n').replace(/\r/g, '\n');

    if (!normalized.startsWith('---')) {
      return { frontmatter: {}, body: normalized, hasFrontmatter: false };
    }

    const firstNewline = normalized.indexOf('\n');
    if (firstNewline === -1) {
      return { frontmatter: {}, body: normalized, hasFrontmatter: false };
    }
    const openingLine = normalized.slice(0, firstNewline).trim();
    if (openingLine !== '---') {
      return { frontmatter: {}, body: normalized, hasFrontmatter: false };
    }

    const lines = normalized.split('\n');
    let closingIdx = -1;
    for (let i = 1; i < lines.length; i++) {
      const trimmed = lines[i].trim();
      if (trimmed === '---' || trimmed === '...') {
        closingIdx = i;
        break;
      }
    }

    if (closingIdx === -1) {
      return { frontmatter: {}, body: normalized, hasFrontmatter: false };
    }

    const yamlLines = lines.slice(1, closingIdx);
    const body = lines.slice(closingIdx + 1).join('\n');
    const frontmatter = {};

    let i = 0;
    while (i < yamlLines.length) {
      const line = yamlLines[i];
      const trimmed = line.trim();
      if (!trimmed || trimmed.startsWith('#')) {
        i++;
        continue;
      }

      // Match top-level `key: value`
      const keyMatch = line.match(/^([^:\r\n#][^:\r\n]*?)\s*:\s*(.*)$/);
      if (!keyMatch) {
        i++;
        continue;
      }

      const rawKey = keyMatch[1].trim().replace(/^["']|["']$/g, '');
      const rawRest = keyMatch[2].trim();

      if (!rawKey) {
        i++;
        continue;
      }

      // Multiline block scalar (`|` or `>`)
      if (rawRest === '|' || rawRest === '|-' || rawRest === '|+' || rawRest === '>' || rawRest === '>-' || rawRest === '>+') {
        const isFolded = rawRest.startsWith('>');
        const blockLines = [];
        let blockIndent = null;
        i++;
        while (i < yamlLines.length) {
          const nextLine = yamlLines[i];
          if (nextLine.trim() === '') {
            blockLines.push('');
            i++;
            continue;
          }
          const indentMatch = nextLine.match(/^(\s+)/);
          if (!indentMatch) break;
          const indentLen = indentMatch[1].length;
          if (blockIndent === null) blockIndent = indentLen;
          if (indentLen < blockIndent) break;
          blockLines.push(nextLine.slice(blockIndent));
          i++;
        }
        frontmatter[rawKey] = isFolded
          ? blockLines.join(' ').replace(/\s+/g, ' ').trim()
          : blockLines.join('\n').trimEnd();
        continue;
      }

      // Inline value present
      if (rawRest !== '') {
        frontmatter[rawKey] = parseYamlScalar(rawRest);
        i++;
        continue;
      }

      // Empty rest -> check following indented lines (block array or nested map)
      const seqItems = [];
      const nestedMap = {};
      let sawSeq = false;
      let sawNested = false;
      i++;

      while (i < yamlLines.length) {
        const nextLine = yamlLines[i];
        const nextTrimmed = nextLine.trim();
        if (!nextTrimmed || nextTrimmed.startsWith('#')) {
          i++;
          continue;
        }
        const indent = nextLine.match(/^(\s*)/)[1].length;
        // YAML allows 0-indent `- item` directly under a key!
        if (nextTrimmed.startsWith('- ') || nextTrimmed === '-') {
          sawSeq = true;
          const itemRaw = nextTrimmed === '-' ? '' : nextTrimmed.slice(2).trim();
          const parsedItem = parseYamlScalar(itemRaw);
          if (parsedItem !== '' && parsedItem !== null) {
            seqItems.push(parsedItem);
          }
          i++;
          continue;
        }
        if (indent > 0) {
          const nestedMatch = nextTrimmed.match(/^([^:\r\n]+?)\s*:\s*(.*)$/);
          if (nestedMatch) {
            sawNested = true;
            nestedMap[nestedMatch[1].trim()] = parseYamlScalar(nestedMatch[2].trim());
          }
          i++;
          continue;
        }
        break;
      }

      if (sawSeq) {
        frontmatter[rawKey] = seqItems;
      } else if (sawNested) {
        frontmatter[rawKey] = nestedMap;
      } else {
        frontmatter[rawKey] = '';
      }
    }

    return { frontmatter, body, hasFrontmatter: true };
  }

  // =========================================================================
  // Markdown Body Helpers (Code Stripping, Tags, Excerpt, Links)
  // =========================================================================

  function stripCodeFromMarkdown(body) {
    if (!body) return '';
    // 1. Replace fenced code blocks (``` or ~~~) preserving newlines
    let text = body.replace(/(^|\n)[ \t]*(`{3,}|~{3,})[^\n]*\n[\s\S]*?(?:\n[ \t]*\2[ \t]*(?=\n|$)|$)/g, (m) =>
      m.replace(/[^\n]/g, ' ')
    );
    // 2. Replace inline code spans (`...` or ``...``)
    text = text.replace(/(`+)([^`\n]+?)\1/g, (m) => ' '.repeat(m.length));
    return text;
  }

  function normalizeTagName(raw) {
    if (raw == null) return '';
    return String(raw)
      .trim()
      .replace(/^#+/, '')
      .replace(/[,，;；]+$/, '')
      .trim();
  }

  function isLikelyHexColorTag(tag) {
    // Skip #7C9CFF or #ff00aa (6 or 8 hex chars containing at least one digit) and pure numbers #123
    if (/^\d+$/.test(tag)) return true;
    if (/^[0-9a-fA-F]{6}$/.test(tag) && /\d/.test(tag)) return true;
    if (/^[0-9a-fA-F]{8}$/.test(tag) && /\d/.test(tag)) return true;
    return false;
  }

  function extractInlineTags(codeStrippedBody) {
    if (!codeStrippedBody) return [];
    // Remove URLs, markdown link targets, and wikilinks so `#heading` or `https://...#hash` isn't mistaken for tags
    const cleaned = codeStrippedBody
      .replace(/!?\[\[[^\[\]\r\n]+\]\]/g, ' ')
      .replace(/\]\([^)\r\n]+\)/g, '] ')
      .replace(/https?:\/\/[^\s<>)\]]+/gi, ' ');

    const tags = [];
    const seen = new Set();
    const re = /(?:^|[\s，。；：、！？（(【\[“「『《])#([^\s#`\[\](){}<>.,;:!?'"，。；：、！？（）【】“”「」『』《》]+)/g;
    let match;
    while ((match = re.exec(cleaned)) !== null) {
      const candidate = normalizeTagName(match[1]);
      if (!candidate) continue;
      if (isLikelyHexColorTag(candidate)) continue;
      if (!seen.has(candidate)) {
        seen.add(candidate);
        tags.push(candidate);
      }
    }
    return tags;
  }

  function extractPlainExcerpt(body, maxLen = 160) {
    if (!body) return '';
    let text = stripCodeFromMarkdown(body);
    // Remove HTML comments & tags
    text = text.replace(/<!--[\s\S]*?-->/g, ' ').replace(/<[^>]+>/g, ' ');
    // Remove image embeds
    text = text.replace(/!\[\[[^\[\]\r\n]+\]\]/g, ' ').replace(/!\[[^\[\]\r\n]*\]\([^)\r\n]+\)/g, ' ');
    // Unwrap wikilinks [[Target|Alias]] -> Alias, [[Target#Sec]] -> Target
    text = text.replace(/\[\[([^\[\]\r\n]+)\]\]/g, (_, inner) => {
      const pipeIdx = inner.indexOf('|');
      if (pipeIdx !== -1) return inner.slice(pipeIdx + 1).trim();
      const hashIdx = inner.indexOf('#');
      const target = hashIdx !== -1 ? inner.slice(0, hashIdx) : inner;
      return posixBasename(stripMarkdownExt(target)).trim();
    });
    // Unwrap standard markdown links [text](url) -> text
    text = text.replace(/\[([^\[\]\r\n]+)\]\([^)\r\n]+\)/g, '$1');
    // Remove markdown structural syntax
    text = text
      .replace(/^\s{0,3}#{1,6}\s+/gm, '')
      .replace(/^\s{0,3}>\s?(?:\[![^\]]+\]\s*)?/gm, '')
      .replace(/^\s*[-*+]\s+\[[ xX]\]\s+/gm, '')
      .replace(/^\s*[-*+]\s+/gm, '')
      .replace(/^\s*\d+\.\s+/gm, '')
      .replace(/^[-*_]{3,}\s*$/gm, ' ')
      .replace(/(\*\*|__|~~|\*|_)/g, '')
      .replace(/\s+/g, ' ')
      .trim();

    if (text.length > maxLen) {
      return `${text.slice(0, maxLen).trimEnd()}…`;
    }
    return text;
  }

  function extractWikilinksFromString(str) {
    if (!str || typeof str !== 'string') return [];
    const results = [];
    const re = /(!?)\[\[([^\[\]\r\n]+)\]\]/g;
    let m;
    while ((m = re.exec(str)) !== null) {
      const isEmbed = m[1] === '!';
      const inner = m[2].trim();
      if (!inner) continue;
      const pipeIdx = inner.indexOf('|');
      const rawTarget = (pipeIdx !== -1 ? inner.slice(0, pipeIdx) : inner).trim();
      const alias = pipeIdx !== -1 ? inner.slice(pipeIdx + 1).trim() : '';
      const hashIdx = rawTarget.indexOf('#');
      const targetPath = (hashIdx !== -1 ? rawTarget.slice(0, hashIdx) : rawTarget).trim();
      if (!targetPath) continue; // e.g. [[#LocalHeading]]
      results.push({ isEmbed, rawTarget, targetPath, alias });
    }
    return results;
  }

  function extractMarkdownLinks(codeStrippedBody) {
    if (!codeStrippedBody) return [];
    const results = [];
    const re = /(!?)\[([^\[\]\r\n]*)\]\(([^)\r\n]+)\)/g;
    let m;
    while ((m = re.exec(codeStrippedBody)) !== null) {
      const isImage = m[1] === '!';
      const linkText = m[2].trim();
      let hrefRaw = m[3].trim();
      if (!hrefRaw) continue;

      // Support <path with spaces.md> and optional title "..." or '...'
      if (hrefRaw.startsWith('<')) {
        const endAngle = hrefRaw.indexOf('>');
        if (endAngle !== -1) {
          hrefRaw = hrefRaw.slice(1, endAngle).trim();
        }
      } else {
        hrefRaw = hrefRaw.replace(/\s+(?:"[^"]*"|'[^']*')\s*$/, '').trim();
      }
      if (!hrefRaw) continue;

      results.push({ isImage, linkText, hrefRaw });
    }
    return results;
  }

  function parseStringList(val, splitCommas = true) {
    const out = [];
    const pushItem = (v) => {
      if (v == null) return;
      if (Array.isArray(v)) {
        for (const item of v) pushItem(item);
        return;
      }
      const str = String(v).trim();
      if (!str) return;
      if (splitCommas) {
        for (const part of str.split(/[,，]+/)) {
          const clean = part.trim();
          if (clean) out.push(clean);
        }
      } else {
        out.push(str);
      }
    };
    pushItem(val);
    return out;
  }

  function getCaseInsensitiveProp(obj, keys) {
    if (!obj || typeof obj !== 'object') return undefined;
    const lowerMap = new Map();
    for (const k of Object.keys(obj)) {
      lowerMap.set(k.toLowerCase(), k);
    }
    for (const key of keys) {
      const actualKey = lowerMap.get(key.toLowerCase());
      if (actualKey !== undefined && obj[actualKey] !== undefined && obj[actualKey] !== '') {
        return { key: actualKey, value: obj[actualKey] };
      }
    }
    return undefined;
  }

  // =========================================================================
  // Core Parser: parseMarkdownFiles(fileEntries, options)
  // =========================================================================

  function createImageResolver(imageMap, resolveImageFn) {
    const normalizedMap = new Map();
    if (imageMap instanceof Map) {
      for (const [k, v] of imageMap.entries()) {
        if (k && v) normalizedMap.set(lookupKey(k), v);
      }
    } else if (imageMap && typeof imageMap === 'object') {
      for (const [k, v] of Object.entries(imageMap)) {
        if (k && v) normalizedMap.set(lookupKey(k), v);
      }
    }

    return function resolveImg(rawRef, currentDir) {
      if (!rawRef || typeof rawRef !== 'string') return '';
      let ref = rawRef.trim();
      if (!ref) return '';

      // Unwrap ![[img.png|200]] or [[img.png]]
      const wikiMatch = ref.match(/^!?\[\[([^\[\]]+)\]\]$/);
      if (wikiMatch) {
        ref = wikiMatch[1].split('|')[0].split('#')[0].trim();
      }
      if (isHttpOrDataUrl(ref)) return ref;

      const decoded = safeDecodeURIComponent(ref.split('#')[0].split('?')[0]).trim();
      if (!decoded) return '';

      const candidates = [];
      if (currentDir) {
        candidates.push(resolveRelativePosix(currentDir, decoded));
      }
      candidates.push(normalizePosixPath(decoded));
      candidates.push(posixBasename(decoded));

      for (const cand of candidates) {
        const key = lookupKey(cand);
        if (key && normalizedMap.has(key)) {
          return normalizedMap.get(key);
        }
      }

      if (typeof resolveImageFn === 'function') {
        const resolved = resolveImageFn(decoded, currentDir);
        if (resolved) return resolved;
      }

      return '';
    };
  }

  /**
   * Parses an array of Markdown file entries (or bundle returned by `readBrowserFileList`)
   * into the unified `{ meta, nodes, edges }` Graph JSON format.
   */
  function parseMarkdownFiles(fileEntriesInput, options = {}) {
    // Support passing either fileEntries array OR the bundle object from readBrowserFileList()
    let rawEntries = [];
    let bundleImageMap = null;
    let bundleVaultName = '';
    let bundleHasObsidian = false;

    if (Array.isArray(fileEntriesInput)) {
      rawEntries = fileEntriesInput;
    } else if (fileEntriesInput && typeof fileEntriesInput === 'object' && Array.isArray(fileEntriesInput.fileEntries)) {
      rawEntries = fileEntriesInput.fileEntries;
      bundleImageMap = fileEntriesInput.imageMap || null;
      bundleVaultName = fileEntriesInput.vaultName || '';
      bundleHasObsidian = Boolean(fileEntriesInput.hasObsidianConfig);
    }

    const vaultName = (options.vaultName || bundleVaultName || '我的笔记库').trim() || '我的笔记库';
    const includeFolderNodes = Boolean(options.includeFolderNodes);
    const includeGhostNodes = options.includeGhostNodes !== undefined ? Boolean(options.includeGhostNodes) : true;
    const parseFrontmatterRelations =
      options.parseFrontmatterRelations !== undefined ? Boolean(options.parseFrontmatterRelations) : true;
    const warnings = Array.isArray(options.warnings) ? [...options.warnings] : [];
    const resolveImage = createImageResolver(options.imageMap || bundleImageMap, options.resolveImage);

    // Filter valid markdown entries and normalize paths
    const entries = [];
    const seenPaths = new Set();
    let detectedObsidianHint = Boolean(options.hasObsidianConfig || bundleHasObsidian);

    for (const entry of rawEntries) {
      if (!entry || typeof entry !== 'object') continue;
      const rawPath = String(entry.path || entry.name || '').replace(/\\/g, '/').trim();
      if (!rawPath) continue;
      if (rawPath.split('/').some((seg) => seg === '.obsidian')) {
        detectedObsidianHint = true;
        continue;
      }
      if (rawPath.split('/').some((seg) => IGNORED_DIRS.has(seg))) continue;
      if (!MARKDOWN_EXT_RE.test(rawPath)) continue;

      const normPath = normalizePosixPath(rawPath);
      const dedupeKey = normPath.toLowerCase();
      if (!normPath || seenPaths.has(dedupeKey)) continue;
      seenPaths.add(dedupeKey);

      entries.push({
        path: normPath,
        content: typeof entry.content === 'string' ? entry.content : '',
        avatarDataUrl: typeof entry.avatarDataUrl === 'string' ? entry.avatarDataUrl : '',
        lastEdited: entry.lastEdited || '',
        createdTime: entry.createdTime || '',
      });
    }

    // Pass 1: Parse frontmatter, build nodes, and populate lookup indexes
    const parsedDocs = [];
    const nodeMap = new Map();
    const groupOrder = [];
    const groupColorMap = new Map();

    const ensureGroup = (groupName, explicitColor) => {
      if (!groupOrder.includes(groupName)) {
        groupOrder.push(groupName);
        const idx = groupOrder.length - 1;
        groupColorMap.set(groupName, explicitColor || PALETTE[idx % PALETTE.length]);
      }
      return groupOrder.indexOf(groupName);
    };

    // Lookup indexes (case-insensitive) for Obsidian & MD link target resolution
    const byFullPath = new Map(); // normalized path without .md -> nodeId
    const byBasename = new Map(); // basename without .md -> nodeId[]
    const byTitle = new Map();    // frontmatter title -> nodeId[]
    const byAlias = new Map();    // frontmatter alias -> nodeId[]

    const addMultiMap = (map, key, val) => {
      if (!key) return;
      if (!map.has(key)) map.set(key, []);
      const arr = map.get(key);
      if (!arr.includes(val)) arr.push(val);
    };

    const sizeEntries = []; // { nodeId, rawVal, propName }
    let sawAnyWikilink = false;

    const RESERVED_FM_KEYS = new Set([
      'title',
      'aliases',
      'alias',
      'tags',
      'tag',
      'emoji',
      'icon',
      'color',
      'colour',
      'shape',
      'group',
      'category',
      'folder',
      'avatar',
      'cover',
      'image',
      'banner',
      'size',
      'rating',
      'weight',
      'importance',
      'sizescale',
      'url',
      'notion_url',
      'summary',
      'description',
      'excerpt',
    ]);

    const MEDIA_FM_KEYS = new Set(['avatar', 'cover', 'image', 'banner', 'icon']);

    for (const entry of entries) {
      const pathNoExt = stripMarkdownExt(entry.path);
      const dir = posixDirname(entry.path);
      const basenameNoExt = posixBasename(pathNoExt);
      const topFolder = dir ? dir.split('/')[0] : '根目录';
      const nodeId = `md:${pathNoExt.toLowerCase()}`;

      const { frontmatter, body } = parseYamlFrontmatter(entry.content);
      const codeStrippedBody = stripCodeFromMarkdown(body);

      // Title
      const titleProp = getCaseInsensitiveProp(frontmatter, ['title']);
      const title =
        titleProp && typeof titleProp.value === 'string' && titleProp.value.trim()
          ? titleProp.value.trim()
          : basenameNoExt || '未命名笔记';

      // Aliases
      const aliasesProp = getCaseInsensitiveProp(frontmatter, ['aliases', 'alias']);
      const aliases = aliasesProp ? Array.from(new Set(parseStringList(aliasesProp.value, true))) : [];

      // Tags (YAML + inline)
      const tagsProp = getCaseInsensitiveProp(frontmatter, ['tags', 'tag']);
      const tagSet = new Set();
      if (tagsProp) {
        const rawList = Array.isArray(tagsProp.value)
          ? tagsProp.value
          : String(tagsProp.value).split(/[\s,，]+/);
        for (const t of rawList) {
          const cleanTag = normalizeTagName(t);
          if (cleanTag) tagSet.add(cleanTag);
        }
      }
      for (const inlineTag of extractInlineTags(codeStrippedBody)) {
        tagSet.add(inlineTag);
      }
      const tags = Array.from(tagSet);

      // Emoji / Icon
      const iconProp = getCaseInsensitiveProp(frontmatter, ['emoji', 'icon']);
      let emoji = '📝';
      let iconUrl = '';
      if (iconProp && typeof iconProp.value === 'string') {
        const v = iconProp.value.trim();
        if (isHttpOrDataUrl(v)) {
          iconUrl = v;
        } else if (v) {
          emoji = v;
        }
      }

      // Group
      const groupProp = getCaseInsensitiveProp(frontmatter, ['group', 'category', 'folder']);
      const group =
        groupProp && typeof groupProp.value === 'string' && groupProp.value.trim()
          ? groupProp.value.trim()
          : topFolder;
      const groupIndex = ensureGroup(group);

      // Color
      const colorProp = getCaseInsensitiveProp(frontmatter, ['color', 'colour']);
      const color =
        colorProp && typeof colorProp.value === 'string' && isValidColor(colorProp.value)
          ? colorProp.value.trim()
          : PALETTE[groupIndex % PALETTE.length];

      // Shape
      const shapeProp = getCaseInsensitiveProp(frontmatter, ['shape']);
      const shapeCandidate =
        shapeProp && typeof shapeProp.value === 'string' ? shapeProp.value.trim().toLowerCase() : '';
      const shape = VALID_SHAPES.includes(shapeCandidate) ? shapeCandidate : undefined;

      // Avatar
      let avatar = entry.avatarDataUrl || '';
      if (!avatar) {
        const avatarProp = getCaseInsensitiveProp(frontmatter, ['avatar', 'cover', 'image', 'banner']);
        if (avatarProp) {
          const rawAv = Array.isArray(avatarProp.value) ? avatarProp.value[0] : avatarProp.value;
          if (typeof rawAv === 'string') {
            avatar = resolveImage(rawAv, dir);
          }
        }
      }

      // Size / Rating
      const sizeProp = getCaseInsensitiveProp(frontmatter, ['sizeScale', 'size', 'rating', 'weight', 'importance']);
      if (sizeProp) {
        const numVal = typeof sizeProp.value === 'number' ? sizeProp.value : Number(sizeProp.value);
        if (Number.isFinite(numVal)) {
          sizeEntries.push({ nodeId, rawVal: numVal, propName: sizeProp.key.toLowerCase() });
        }
      }

      // URL
      const urlProp = getCaseInsensitiveProp(frontmatter, ['url', 'notion_url', 'link']);
      const url =
        urlProp && typeof urlProp.value === 'string' && isSafeExternalUrl(urlProp.value)
          ? urlProp.value.trim()
          : '';

      // Summary / Notes & Body Preview
      const summaryProp = getCaseInsensitiveProp(frontmatter, ['summary', 'description', 'excerpt']);
      const summaryText =
        summaryProp && typeof summaryProp.value === 'string' ? summaryProp.value.trim().slice(0, 200) : '';
      const notes = summaryText || extractPlainExcerpt(body, 160);
      const bodyPreview = body.trim().slice(0, 1200).trim();

      // Collect frontmatter relation wikilinks & Inspector properties
      const fmRelationLinks = [];
      const properties = [];

      if (aliases.length > 0) {
        properties.push({ name: '别名', value: aliases.join('、'), type: 'tags' });
      }

      for (const [k, v] of Object.entries(frontmatter)) {
        const lowerK = k.toLowerCase();
        if (v === '' || v === null || v === undefined) continue;

        // Check if property contains [[wikilinks]]
        const valItems = Array.isArray(v) ? v : [v];
        const foundLinks = [];
        if (parseFrontmatterRelations && !MEDIA_FM_KEYS.has(lowerK)) {
          for (const item of valItems) {
            if (typeof item !== 'string') continue;
            const links = extractWikilinksFromString(item);
            for (const link of links) {
              if (!link.isEmbed) {
                sawAnyWikilink = true;
                foundLinks.push(link);
              }
            }
          }
        }

        if (foundLinks.length > 0) {
          for (const link of foundLinks) {
            fmRelationLinks.push({ property: k, ...link });
          }
          const displayTargets = foundLinks.map((l) => l.alias || posixBasename(stripMarkdownExt(l.targetPath)));
          properties.push({ name: k, value: displayTargets.join('、'), type: 'relation' });
          continue;
        }

        if (RESERVED_FM_KEYS.has(lowerK)) continue;

        if (Array.isArray(v)) {
          const str = v.map((x) => String(x)).filter(Boolean).join('、');
          if (str) properties.push({ name: k, value: str.slice(0, 160), type: 'tags' });
        } else if (typeof v === 'boolean') {
          properties.push({ name: k, value: v ? '是' : '否', type: 'checkbox' });
        } else if (typeof v === 'number') {
          properties.push({ name: k, value: String(v), type: 'number' });
        } else if (typeof v === 'object') {
          const str = Object.entries(v)
            .map(([nk, nv]) => `${nk}: ${nv}`)
            .join('；');
          if (str) properties.push({ name: k, value: str.slice(0, 160), type: 'text' });
        } else {
          const str = String(v).trim();
          if (str) {
            properties.push({
              name: k,
              value: str.slice(0, 160),
              type: isSafeExternalUrl(str) ? 'url' : 'text',
            });
          }
        }
      }

      const obsidianUrl = `obsidian://open?vault=${encodeURIComponent(vaultName)}&file=${encodeURIComponent(pathNoExt)}`;

      const node = {
        id: nodeId,
        rawId: entry.path,
        label: title,
        kind: 'page',
        emoji,
        iconUrl,
        avatar,
        sizeScale: 1,
        group,
        color,
        url,
        obsidianUrl,
        filePath: entry.path,
        parentId: null,
        parentType: dir ? 'folder' : 'vault',
        tags,
        aliases,
        properties,
        notes,
        bodyPreview,
        lastEdited: entry.lastEdited || '',
        createdTime: entry.createdTime || '',
      };
      if (shape) node.shape = shape;

      nodeMap.set(nodeId, node);

      // Register in target lookup indexes
      byFullPath.set(lookupKey(pathNoExt), nodeId);
      addMultiMap(byBasename, lookupKey(basenameNoExt), nodeId);
      addMultiMap(byTitle, lookupKey(title), nodeId);
      for (const al of aliases) {
        addMultiMap(byAlias, lookupKey(al), nodeId);
      }

      parsedDocs.push({
        nodeId,
        dir,
        pathNoExt,
        codeStrippedBody,
        fmRelationLinks,
      });
    }

    // Apply numeric sizeScale mapping cleanly
    if (sizeEntries.length > 0) {
      const vals = sizeEntries.map((s) => s.rawVal);
      const minVal = Math.min(...vals);
      const maxVal = Math.max(...vals);
      for (const item of sizeEntries) {
        const node = nodeMap.get(item.nodeId);
        if (!node) continue;
        if (item.propName === 'sizescale' && item.rawVal >= 0.5 && item.rawVal <= 2.2) {
          node.sizeScale = Number(Math.max(0.6, Math.min(2.2, item.rawVal)).toFixed(3));
        } else if (maxVal > minVal) {
          const ratio = (item.rawVal - minVal) / (maxVal - minVal);
          node.sizeScale = Number((0.75 + ratio * (1.75 - 0.75)).toFixed(3));
        } else if ((item.propName === 'size' || item.propName === 'sizescale') && item.rawVal >= 0.6 && item.rawVal <= 2.2) {
          node.sizeScale = Number(item.rawVal.toFixed(3));
        } else if (item.propName === 'rating' && item.rawVal >= 1 && item.rawVal <= 5) {
          node.sizeScale = Number((0.75 + ((item.rawVal - 1) / 4) * 1.0).toFixed(3));
        } else if (item.rawVal > 0 && item.rawVal <= 10) {
          node.sizeScale = Number((0.75 + (item.rawVal / 10) * 1.0).toFixed(3));
        } else {
          node.sizeScale = 1;
        }
      }
    }

    // Target resolution helper (prefers exact path, then same-folder basename, then global basename/title/alias)
    const pickBestCandidate = (candidates, currentDir) => {
      if (!candidates || candidates.length === 0) return null;
      if (candidates.length === 1) return candidates[0];
      if (currentDir) {
        const prefix = `md:${currentDir.toLowerCase()}/`;
        const sameFolder = candidates.find((id) => id.startsWith(prefix));
        if (sameFolder) return sameFolder;
      }
      return candidates[0];
    };

    const resolveWikilinkTarget = (rawTargetPath, currentDir) => {
      const cleaned = stripMarkdownExt(String(rawTargetPath || '').replace(/\\/g, '/').trim());
      if (!cleaned) return null;

      // 1. Exact full relative path
      const exactKey = lookupKey(normalizePosixPath(cleaned));
      if (byFullPath.has(exactKey)) return byFullPath.get(exactKey);

      // 2. Relative to current file's folder
      if (currentDir) {
        const relKey = lookupKey(resolveRelativePosix(currentDir, cleaned));
        if (byFullPath.has(relKey)) return byFullPath.get(relKey);
      }

      // 3. Basename without .md
      const baseKey = lookupKey(posixBasename(cleaned));
      if (byBasename.has(baseKey)) return pickBestCandidate(byBasename.get(baseKey), currentDir);

      // 4. Frontmatter title
      if (byTitle.has(exactKey)) return pickBestCandidate(byTitle.get(exactKey), currentDir);
      if (byTitle.has(baseKey)) return pickBestCandidate(byTitle.get(baseKey), currentDir);

      // 5. Frontmatter aliases
      if (byAlias.has(exactKey)) return pickBestCandidate(byAlias.get(exactKey), currentDir);
      if (byAlias.has(baseKey)) return pickBestCandidate(byAlias.get(baseKey), currentDir);

      return null;
    };

    // Ghost node registry
    let ghostCount = 0;
    const ensureGhostNode = (rawTargetPath) => {
      const cleaned = stripMarkdownExt(String(rawTargetPath || '').replace(/\\/g, '/').trim());
      if (!cleaned) return null;
      if (NON_NOTE_EXT_RE.test(rawTargetPath)) return null;

      const normTarget = normalizePosixPath(cleaned);
      const ghostKey = lookupKey(normTarget);
      if (!ghostKey) return null;
      const ghostId = `ghost:${ghostKey}`;

      if (!nodeMap.has(ghostId)) {
        ensureGroup(GHOST_GROUP, GHOST_COLOR);
        const label = posixBasename(normTarget) || normTarget;
        nodeMap.set(ghostId, {
          id: ghostId,
          rawId: ghostId,
          label,
          kind: 'ghost',
          emoji: '👻',
          iconUrl: '',
          avatar: '',
          sizeScale: 0.85,
          group: GHOST_GROUP,
          color: GHOST_COLOR,
          url: '',
          obsidianUrl: '',
          filePath: '',
          parentId: null,
          parentType: 'ghost',
          tags: [],
          aliases: [],
          properties: [{ name: '状态', value: '待创建双链', type: 'tag' }],
          notes: '该节点由双向链接引用，但笔记库中尚未创建对应的 Markdown 文件。',
          bodyPreview: '',
          lastEdited: '',
          createdTime: '',
        });
        ghostCount++;
      }
      return ghostId;
    };

    // Edge builder (matching notion-service.js deduplication rules)
    const edges = [];
    const edgeKeySet = new Set();

    const addEdge = (source, target, type, label = '') => {
      if (!source || !target || source === target) return;
      if (!nodeMap.has(source) || !nodeMap.has(target)) return;

      const normalizedLabel = String(label || '').trim();
      const key =
        type === 'relation'
          ? `${source}->${target}:${type}:${normalizedLabel}`
          : `${source}->${target}:${type}`;
      const reverseSameLabel = `${target}->${source}:${type}:${normalizedLabel}`;

      if (edgeKeySet.has(key) || (type === 'relation' && edgeKeySet.has(reverseSameLabel))) {
        return;
      }

      edgeKeySet.add(key);
      edges.push({
        id: `${source}_${target}_${edges.length}`,
        source,
        target,
        type,
        label: normalizedLabel,
      });
    };

    // Optional Pass: Folder Hub Nodes (`includeFolderNodes: true`)
    if (includeFolderNodes && parsedDocs.length > 0) {
      const folderNodeMap = new Map(); // folderKey -> folderId

      const ensureFolderNode = (folderPath) => {
        const key = folderPath ? folderPath.toLowerCase() : '__root__';
        if (folderNodeMap.has(key)) return folderNodeMap.get(key);

        const folderId = `folder:${key}`;
        const isRoot = !folderPath;
        const topGroup = isRoot ? '根目录' : folderPath.split('/')[0];
        const groupIdx = ensureGroup(topGroup);
        const parentFolder = isRoot ? '' : posixDirname(folderPath);
        const parentFolderId = !isRoot && parentFolder ? ensureFolderNode(parentFolder) : null;

        nodeMap.set(folderId, {
          id: folderId,
          rawId: folderPath || '根目录',
          label: isRoot ? '根目录' : posixBasename(folderPath),
          kind: 'database',
          emoji: '📁',
          iconUrl: '',
          avatar: '',
          shape: 'hexagon',
          sizeScale: 1.2,
          group: topGroup,
          color: groupColorMap.get(topGroup) || PALETTE[groupIdx % PALETTE.length],
          url: '',
          obsidianUrl: '',
          filePath: folderPath,
          parentId: parentFolderId,
          parentType: parentFolderId ? 'folder' : 'vault',
          tags: [],
          aliases: [],
          properties: [{ name: '类型', value: '文件夹目录', type: 'tag' }],
          notes: isRoot ? `${vaultName} 根目录` : `目录路径：${folderPath}`,
          bodyPreview: '',
          lastEdited: '',
          createdTime: '',
        });

        folderNodeMap.set(key, folderId);
        if (parentFolderId) {
          addEdge(parentFolderId, folderId, 'hierarchy', '目录');
        }
        return folderId;
      };

      for (const doc of parsedDocs) {
        const folderId = ensureFolderNode(doc.dir);
        const node = nodeMap.get(doc.nodeId);
        if (node) {
          node.parentId = folderId;
        }
        addEdge(folderId, doc.nodeId, 'hierarchy', '目录');
      }
    }

    // Pass 2: Resolve all frontmatter relations, Obsidian wikilinks/embeds, and standard Markdown links
    for (const doc of parsedDocs) {
      const node = nodeMap.get(doc.nodeId);
      if (!node) continue;

      // 2a. Frontmatter [[wikilink]] relation properties
      for (const rel of doc.fmRelationLinks) {
        let targetId = resolveWikilinkTarget(rel.targetPath, doc.dir);
        if (!targetId && includeGhostNodes) {
          targetId = ensureGhostNode(rel.targetPath);
        }
        if (targetId) {
          addEdge(doc.nodeId, targetId, 'relation', rel.property || '关联');
        }
      }

      // 2b. Body Obsidian [[wikilinks]] and ![[embeds]]
      const bodyWikilinks = extractWikilinksFromString(doc.codeStrippedBody);
      for (const link of bodyWikilinks) {
        sawAnyWikilink = true;
        if (link.isEmbed) {
          // Skip ![[...]] embeds from wikilink edges; if it's an image embed and node has no avatar yet, try resolving it
          if (!node.avatar && (IMAGE_EXT_RE.test(link.targetPath) || !link.targetPath.includes('.'))) {
            const resolvedImg = resolveImage(link.targetPath, doc.dir);
            if (resolvedImg) {
              node.avatar = resolvedImg;
            }
          }
          continue;
        }

        let targetId = resolveWikilinkTarget(link.targetPath, doc.dir);
        if (!targetId && includeGhostNodes) {
          targetId = ensureGhostNode(link.targetPath);
        }
        if (targetId) {
          const targetNode = nodeMap.get(targetId);
          const targetBase = posixBasename(stripMarkdownExt(link.targetPath));
          const cleanAlias = link.alias.trim();
          const useAlias =
            cleanAlias &&
            cleanAlias.length <= 16 &&
            cleanAlias.toLowerCase() !== targetBase.toLowerCase() &&
            (!targetNode || cleanAlias.toLowerCase() !== targetNode.label.toLowerCase());
          addEdge(doc.nodeId, targetId, 'mention', useAlias ? cleanAlias : '双链');
        }
      }

      // 2c. Body Standard Markdown Links `[display](./relative.md)` & `![alt](img.png)`
      const mdLinks = extractMarkdownLinks(doc.codeStrippedBody);
      for (const link of mdLinks) {
        const href = link.hrefRaw;
        if (link.isImage) {
          if (!node.avatar) {
            const resolvedImg = resolveImage(href, doc.dir);
            if (resolvedImg) node.avatar = resolvedImg;
          }
          continue;
        }

        // Ignore external protocols and same-page anchors
        if (/^(https?:|mailto:|tel:|obsidian:|javascript:|data:|#)/i.test(href)) {
          continue;
        }

        const withoutFrag = href.split('#')[0].split('?')[0].trim();
        if (!withoutFrag) continue;

        const decoded = safeDecodeURIComponent(withoutFrag);
        // Ignore non-markdown file links (e.g. .pdf, .png)
        if (NON_NOTE_EXT_RE.test(decoded)) continue;

        const resolvedRel = stripMarkdownExt(resolveRelativePosix(doc.dir, decoded));
        let targetId = byFullPath.get(lookupKey(resolvedRel)) || null;
        if (!targetId) {
          // Fallback to vault-root-relative or basename lookup
          targetId = resolveWikilinkTarget(decoded, doc.dir);
        }

        if (targetId) {
          const targetNode = nodeMap.get(targetId);
          const cleanText = link.linkText.replace(/(\*\*|__|~~|\*|_)/g, '').trim();
          const useText =
            cleanText &&
            cleanText.length <= 16 &&
            (!targetNode || cleanText.toLowerCase() !== targetNode.label.toLowerCase());
          addEdge(doc.nodeId, targetId, 'mention', useText ? cleanText : '引用');
        }
      }
    }

    const nodes = Array.from(nodeMap.values());
    const resolvedSource =
      options.source === 'obsidian' || options.source === 'markdown'
        ? options.source
        : detectedObsidianHint || sawAnyWikilink
          ? 'obsidian'
          : 'markdown';

    const groups = groupOrder
      .map((name, idx) => ({
        name,
        color: groupColorMap.get(name) || PALETTE[idx % PALETTE.length],
        count: nodes.filter((n) => n.group === name).length,
      }))
      .filter((g) => g.count > 0);

    return {
      meta: {
        source: resolvedSource,
        vaultName,
        fetchedAt: new Date().toISOString(),
        nodeCount: nodes.length,
        edgeCount: edges.length,
        fileCount: entries.length,
        ghostCount,
        groups,
        warnings,
        emptyHint:
          nodes.length === 0
            ? '未在所选内容中找到任何 Markdown（.md / .markdown）笔记文件。'
            : '',
      },
      nodes,
      edges,
    };
  }

  // =========================================================================
  // Browser FileList Reader (`<input webkitdirectory>` or Drag-and-Drop)
  // =========================================================================

  function readFileAsText(file) {
    if (typeof file.text === 'function') {
      return file.text();
    }
    return new Promise((resolve, reject) => {
      const reader = new FileReader();
      reader.onload = () => resolve(String(reader.result || ''));
      reader.onerror = () => reject(reader.error || new Error('读取文本文件失败'));
      reader.readAsText(file, 'utf-8');
    });
  }

  function readFileAsDataUrl(file) {
    return new Promise((resolve, reject) => {
      const reader = new FileReader();
      reader.onload = () => resolve(String(reader.result || ''));
      reader.onerror = () => reject(reader.error || new Error('读取图片文件失败'));
      reader.readAsDataURL(file);
    });
  }

  /**
   * Reads a browser `FileList` (or array of `File` objects) from `<input webkitdirectory>` or drag-and-drop.
   * Automatically reads `.md`/`.markdown` text files and local images `<= 800KB` into an `imageMap`,
   * stripping any common top-level selected folder prefix into `vaultName`.
   * Returns `{ fileEntries, imageMap, vaultName, hasObsidianConfig, skippedCount }`.
   */
  async function readBrowserFileList(fileList) {
    const files = Array.from(fileList || []).filter(Boolean);
    if (files.length === 0) {
      return {
        fileEntries: [],
        imageMap: {},
        vaultName: '我的笔记库',
        hasObsidianConfig: false,
        skippedCount: 0,
      };
    }

    // Determine raw paths and detect shared root folder prefix (e.g. from webkitdirectory)
    const rawItems = files.map((file) => {
      const rel = String(file.webkitRelativePath || file.relativePath || file.name || '')
        .replace(/\\/g, '/')
        .replace(/^\/+/, '');
      return { file, rel };
    });

    let detectedVaultName = '';
    const firstSegments = new Set();
    let allHaveSubpath = true;
    for (const item of rawItems) {
      const slashIdx = item.rel.indexOf('/');
      if (slashIdx === -1) {
        allHaveSubpath = false;
        break;
      }
      firstSegments.add(item.rel.slice(0, slashIdx));
    }

    let stripPrefix = '';
    if (allHaveSubpath && firstSegments.size === 1) {
      detectedVaultName = Array.from(firstSegments)[0];
      stripPrefix = `${detectedVaultName}/`;
    }

    const fileEntries = [];
    const imageMap = {};
    let hasObsidianConfig = false;
    let skippedCount = 0;

    for (const { file, rel } of rawItems) {
      const cleanRel = stripPrefix && rel.startsWith(stripPrefix) ? rel.slice(stripPrefix.length) : rel;
      const normRel = normalizePosixPath(cleanRel);
      if (!normRel) continue;

      const segments = normRel.split('/');
      if (segments.includes('.obsidian')) {
        hasObsidianConfig = true;
        continue;
      }
      if (segments.some((seg) => IGNORED_DIRS.has(seg))) {
        continue;
      }

      if (MARKDOWN_EXT_RE.test(normRel)) {
        if (fileEntries.length >= MAX_BROWSER_FILES || file.size > MAX_BROWSER_MD_BYTES) {
          skippedCount++;
          continue;
        }
        try {
          const content = await readFileAsText(file);
          fileEntries.push({
            path: normRel,
            content,
            lastEdited: file.lastModified ? new Date(file.lastModified).toISOString() : '',
          });
        } catch {
          skippedCount++;
        }
      } else if (IMAGE_EXT_RE.test(normRel) && file.size <= MAX_BROWSER_IMAGE_BYTES) {
        try {
          const dataUrl = await readFileAsDataUrl(file);
          imageMap[lookupKey(normRel)] = dataUrl;
          const baseKey = lookupKey(posixBasename(normRel));
          if (!imageMap[baseKey]) {
            imageMap[baseKey] = dataUrl;
          }
        } catch {
          skippedCount++;
        }
      }
    }

    return {
      fileEntries,
      imageMap,
      vaultName: detectedVaultName || '我的笔记库',
      hasObsidianConfig,
      skippedCount,
    };
  }

  /**
   * Reads a browser `DataTransfer` from a drag-and-drop event, recursively traversing
   * dropped folders via `webkitGetAsEntry()` when available, and falling back to `dataTransfer.files`.
   * Returns the same bundle object as `readBrowserFileList(fileList)`.
   */
  async function readDataTransfer(dataTransfer) {
    if (!dataTransfer) {
      return readBrowserFileList([]);
    }
    const items = Array.from(dataTransfer.items || []);
    const entries = items
      .map((item) => (typeof item.webkitGetAsEntry === 'function' ? item.webkitGetAsEntry() : null))
      .filter(Boolean);

    if (entries.length === 0) {
      return readBrowserFileList(dataTransfer.files || []);
    }

    const collectedFiles = [];
    const readEntry = (entry, prefix = '') =>
      new Promise((resolve) => {
        if (!entry) return resolve();
        if (entry.isFile) {
          entry.file(
            (file) => {
              const fullRel = prefix ? `${prefix}/${file.name}` : file.name;
              try {
                Object.defineProperty(file, 'relativePath', {
                  value: fullRel,
                  configurable: true,
                });
              } catch {
                // ignore if non-extensible
              }
              collectedFiles.push(file);
              resolve();
            },
            () => resolve()
          );
          return;
        }
        if (entry.isDirectory) {
          if (entry.name && IGNORED_DIRS.has(entry.name) && entry.name !== '.obsidian') {
            return resolve();
          }
          const dirPrefix = prefix ? `${prefix}/${entry.name}` : entry.name;
          const reader = entry.createReader();
          const allChildren = [];
          const readBatch = () => {
            reader.readEntries(
              (batch) => {
                if (!batch || batch.length === 0) {
                  Promise.all(allChildren.map((child) => readEntry(child, dirPrefix))).then(() => resolve());
                } else {
                  allChildren.push(...batch);
                  readBatch();
                }
              },
              () => resolve()
            );
          };
          readBatch();
          return;
        }
        resolve();
      });

    await Promise.all(entries.map((entry) => readEntry(entry, '')));
    if (collectedFiles.length === 0 && dataTransfer.files && dataTransfer.files.length > 0) {
      return readBrowserFileList(dataTransfer.files);
    }
    return readBrowserFileList(collectedFiles);
  }

  // =========================================================================
  // Graph -> Obsidian Vault / Standard Markdown Exporter
  // =========================================================================

  function yamlQuote(val) {
    const str = String(val == null ? '' : val);
    return JSON.stringify(str);
  }

  function yamlScalar(val) {
    if (typeof val === 'boolean') return val ? 'true' : 'false';
    if (typeof val === 'number' && Number.isFinite(val)) return String(val);
    const str = String(val == null ? '' : val);
    if (
      !str ||
      /^[\s]|[\s]$/.test(str) ||
      /[:#\[\]{},&*!?|>'"%@`\\\r\n]/.test(str) ||
      /^(true|false|null|yes|no|on|off|~|-?\d+(\.\d+)?)$/i.test(str)
    ) {
      return JSON.stringify(str);
    }
    return str;
  }

  function buildRelativeMdLink(fromDir, toDir, toFileBase) {
    const encodedFile = `${encodeMarkdownLinkPath(toFileBase)}.md`;
    if (fromDir === toDir) {
      return `./${encodedFile}`;
    }
    if (!fromDir) {
      return `./${encodeMarkdownLinkPath(toDir)}/${encodedFile}`;
    }
    if (!toDir) {
      return `../${encodedFile}`;
    }
    return `../${encodeMarkdownLinkPath(toDir)}/${encodedFile}`;
  }

  function sanitizeMermaidLabel(str) {
    return String(str == null ? '' : str)
      .replace(/["\r\n]/g, ' ')
      .replace(/[|]/g, '／')
      .replace(/\s+/g, ' ')
      .trim()
      .slice(0, 32);
  }

  function buildMermaidGraph(exportedNodes, exportedEdges) {
    if (exportedNodes.length === 0) return '';
    const maxNodes = 80;
    const maxEdges = 120;
    const subsetNodes = exportedNodes.slice(0, maxNodes);
    const idMap = new Map();
    const lines = ['```mermaid', 'flowchart LR'];

    subsetNodes.forEach((entry, idx) => {
      const mId = `N${idx}`;
      idMap.set(entry.node.id, mId);
      const label = sanitizeMermaidLabel(entry.node.label || entry.fileBase);
      lines.push(`  ${mId}["${label}"]`);
    });

    let edgeCount = 0;
    for (const edge of exportedEdges) {
      if (edgeCount >= maxEdges) break;
      const src = idMap.get(edge.sourceId);
      const tgt = idMap.get(edge.targetId);
      if (!src || !tgt || src === tgt) continue;
      const edgeLabel = sanitizeMermaidLabel(edge.label);
      if (edgeLabel) {
        lines.push(`  ${src} -->|"${edgeLabel}"| ${tgt}`);
      } else {
        lines.push(`  ${src} --> ${tgt}`);
      }
      edgeCount++;
    }

    lines.push('```');
    return lines.join('\n');
  }

  /**
   * Converts a `{ title?, meta?, nodes, edges }` graph into an array of
   * `{ path: 'Group/Note.md', content: '...' }` Markdown files in either
   * `'obsidian'` or `'markdown'` format.
   */
  function generateMarkdownFilesFromGraph(graphData, options = {}) {
    const graph = graphData && typeof graphData === 'object' ? graphData : {};
    const format = options.format === 'markdown' ? 'markdown' : 'obsidian';
    const workspaceTitle =
      String(options.workspaceTitle || graph.title || graph.meta?.vaultName || '我的关系网').trim() || '我的关系网';
    const includeReadme = options.includeReadme !== undefined ? Boolean(options.includeReadme) : true;
    const includeMermaid = options.includeMermaid !== undefined ? Boolean(options.includeMermaid) : true;

    const rawNodes = Array.isArray(graph.nodes) ? graph.nodes : [];
    const rawEdges = Array.isArray(graph.edges) ? graph.edges : [];

    // Filter out virtual tag nodes (and ghost nodes from file creation, while tracking ghost labels for obsidian wikilinks)
    const ghostLabelById = new Map();
    const realNodes = [];
    for (const n of rawNodes) {
      if (!n || !n.id) continue;
      if (n.kind === 'tag') continue;
      if (n.kind === 'ghost') {
        ghostLabelById.set(n.id, String(n.label || n.id));
        continue;
      }
      realNodes.push(n);
    }

    // Assign sanitized, deduplicated folder & file paths
    const usedPaths = new Set();
    const usedObsidianNames = new Set();
    const nodePlanById = new Map();
    const nodePlans = [];

    for (const node of realNodes) {
      const folder = sanitizeFilename(node.group || '未分类', '未分类');
      const rawBase = sanitizeFilename(node.label || node.id, '未命名笔记');

      let fileBase = rawBase;
      let counter = 2;
      while (
        usedPaths.has(`${folder}/${fileBase}.md`.toLowerCase()) ||
        (format === 'obsidian' && usedObsidianNames.has(fileBase.toLowerCase()))
      ) {
        fileBase = `${rawBase} (${counter})`;
        counter++;
      }

      const relPath = `${folder}/${fileBase}.md`;
      usedPaths.add(relPath.toLowerCase());
      usedObsidianNames.add(fileBase.toLowerCase());

      const plan = {
        node,
        folder,
        fileBase,
        path: relPath,
        outgoing: [],
        incoming: [],
      };
      nodePlanById.set(node.id, plan);
      nodePlans.push(plan);
    }

    // Normalize & attach edges
    const normalizedEdges = [];
    for (const e of rawEdges) {
      if (!e) continue;
      const sourceId = typeof e.source === 'object' && e.source ? e.source.id : e.source;
      const targetId = typeof e.target === 'object' && e.target ? e.target.id : e.target;
      if (!sourceId || !targetId || sourceId === targetId) continue;

      const srcPlan = nodePlanById.get(sourceId);
      const tgtPlan = nodePlanById.get(targetId);
      const ghostTargetLabel = !tgtPlan ? ghostLabelById.get(targetId) : null;

      if (!srcPlan) continue;
      if (!tgtPlan && !(format === 'obsidian' && ghostTargetLabel)) continue;

      const edgeInfo = {
        sourceId,
        targetId,
        type: e.type || 'relation',
        label: String(e.label || '').trim(),
        tgtPlan: tgtPlan || null,
        ghostTargetLabel: ghostTargetLabel || '',
      };

      srcPlan.outgoing.push(edgeInfo);
      if (tgtPlan) {
        tgtPlan.incoming.push({
          sourceId,
          targetId,
          type: edgeInfo.type,
          label: edgeInfo.label,
          srcPlan,
        });
        normalizedEdges.push(edgeInfo);
      }
    }

    const files = [];

    for (const plan of nodePlans) {
      const { node, folder, fileBase, outgoing, incoming } = plan;
      const title = String(node.label || fileBase).trim();
      const tags = Array.isArray(node.tags)
        ? Array.from(new Set(node.tags.map(normalizeTagName).filter(Boolean)))
        : [];
      const props = Array.isArray(node.properties) ? node.properties : [];
      const mainBody =
        (typeof node.markdownBody === 'string' && node.markdownBody.trim()) ||
        (typeof node.bodyPreview === 'string' && node.bodyPreview.trim()) ||
        (typeof node.notes === 'string' && node.notes.trim()) ||
        '';

      if (format === 'obsidian') {
        const fmLines = ['---'];
        const usedFmKeys = new Set();
        const pushFm = (key, line) => {
          usedFmKeys.add(key.toLowerCase());
          fmLines.push(line);
        };

        pushFm('title', `title: ${yamlQuote(title)}`);
        pushFm('group', `group: ${yamlQuote(node.group || folder)}`);
        if (node.emoji) pushFm('emoji', `emoji: ${yamlQuote(node.emoji)}`);
        if (node.color) pushFm('color', `color: ${yamlQuote(node.color)}`);
        if (node.shape) pushFm('shape', `shape: ${yamlQuote(node.shape)}`);
        if (node.kind && node.kind !== 'page') pushFm('kind', `kind: ${yamlQuote(node.kind)}`);
        if (typeof node.sizeScale === 'number' && Number.isFinite(node.sizeScale) && node.sizeScale !== 1) {
          pushFm('size', `size: ${node.sizeScale}`);
        }
        if (node.avatar && isSafeExternalUrl(node.avatar)) {
          pushFm('avatar', `avatar: ${yamlQuote(node.avatar)}`);
        }
        if (tags.length > 0) {
          usedFmKeys.add('tags');
          fmLines.push('tags:');
          for (const tag of tags) {
            fmLines.push(`  - ${yamlScalar(tag)}`);
          }
        }
        if (node.url && isSafeExternalUrl(node.url)) {
          pushFm('notion_url', `notion_url: ${yamlQuote(node.url)}`);
        }

        // Group outgoing `relation` edges by property/label for native Obsidian YAML frontmatter wikilinks
        const relationGroups = new Map();
        for (const out of outgoing) {
          if (out.type === 'relation') {
            const relKey = sanitizeFilename(out.label || '关联', '关联');
            const targetLinkName = out.tgtPlan ? out.tgtPlan.fileBase : out.ghostTargetLabel;
            if (!relationGroups.has(relKey)) relationGroups.set(relKey, []);
            const arr = relationGroups.get(relKey);
            const wiki = `[[${targetLinkName}]]`;
            if (!arr.includes(wiki)) arr.push(wiki);
          }
        }

        for (const [relKey, links] of relationGroups.entries()) {
          if (usedFmKeys.has(relKey.toLowerCase())) continue;
          usedFmKeys.add(relKey.toLowerCase());
          if (links.length === 1) {
            fmLines.push(`${relKey}: ${yamlQuote(links[0])}`);
          } else {
            fmLines.push(`${relKey}:`);
            for (const wiki of links) {
              fmLines.push(`  - ${yamlQuote(wiki)}`);
            }
          }
        }

        // Custom properties
        for (const p of props) {
          if (!p || !p.name || p.value == null || p.value === '') continue;
          const cleanKey = String(p.name).replace(/[:\r\n]/g, '').trim();
          if (!cleanKey || usedFmKeys.has(cleanKey.toLowerCase())) continue;
          usedFmKeys.add(cleanKey.toLowerCase());
          fmLines.push(`${cleanKey}: ${yamlScalar(p.value)}`);
        }

        fmLines.push('---');

        const sections = [fmLines.join('\n')];
        sections.push(`# ${node.emoji ? `${node.emoji} ` : ''}${title}`);

        if (mainBody) {
          sections.push(mainBody);
        }

        if (outgoing.length > 0 || incoming.length > 0) {
          const relLines = ['## 关联关系', ''];
          if (outgoing.length > 0) {
            for (const out of outgoing) {
              const targetLinkName = out.tgtPlan ? out.tgtPlan.fileBase : out.ghostTargetLabel;
              const display =
                out.tgtPlan && out.tgtPlan.node.label && out.tgtPlan.node.label !== targetLinkName
                  ? `[[${targetLinkName}|${out.tgtPlan.node.label}]]`
                  : `[[${targetLinkName}]]`;
              if (out.label) {
                relLines.push(`- **${out.label}** → ${display}`);
              } else {
                relLines.push(`- → ${display}`);
              }
            }
          }
          if (incoming.length > 0) {
            if (outgoing.length > 0) relLines.push('');
            relLines.push('### 反向关联');
            relLines.push('');
            for (const inc of incoming) {
              const srcLinkName = inc.srcPlan.fileBase;
              const display =
                inc.srcPlan.node.label && inc.srcPlan.node.label !== srcLinkName
                  ? `[[${srcLinkName}|${inc.srcPlan.node.label}]]`
                  : `[[${srcLinkName}]]`;
              const suffix = inc.label ? `（${inc.label}）` : '';
              relLines.push(`- ← ${display}${suffix}`);
            }
          }
          sections.push(relLines.join('\n'));
        }

        if (tags.length > 0) {
          sections.push(tags.map((t) => `#${t.replace(/\s+/g, '-')}`).join(' '));
        }

        files.push({
          path: plan.path,
          content: `${sections.join('\n\n')}\n`,
        });
      } else {
        // Standard Markdown format (VS Code / Typora / GitHub compatible)
        const fmLines = [
          '---',
          `title: ${yamlQuote(title)}`,
          `group: ${yamlQuote(node.group || folder)}`,
        ];
        if (tags.length > 0) {
          fmLines.push(`tags: [${tags.map((t) => yamlQuote(t)).join(', ')}]`);
        }
        if (node.url && isSafeExternalUrl(node.url)) {
          fmLines.push(`url: ${yamlQuote(node.url)}`);
        }
        fmLines.push('---');

        const sections = [fmLines.join('\n')];
        sections.push(`# ${node.emoji ? `${node.emoji} ` : ''}${title}`);

        // Metadata table
        const metaRows = [['分组', node.group || folder]];
        if (tags.length > 0) {
          metaRows.push(['标签', tags.map((t) => `\`#${t}\``).join(' ')]);
        }
        if (node.url && isSafeExternalUrl(node.url)) {
          metaRows.push(['原链接', `[查看原文](${node.url})`]);
        }
        for (const p of props) {
          if (!p || !p.name || p.value == null || p.value === '') continue;
          metaRows.push([String(p.name), String(p.value)]);
        }

        if (metaRows.length > 0) {
          const tableLines = ['| 属性 | 内容 |', '| --- | --- |'];
          for (const [k, v] of metaRows) {
            const safeK = k.replace(/\|/g, '\\|').replace(/\r?\n/g, ' ');
            const safeV = v.replace(/\|/g, '\\|').replace(/\r?\n/g, ' ');
            tableLines.push(`| ${safeK} | ${safeV} |`);
          }
          sections.push(tableLines.join('\n'));
        }

        if (mainBody) {
          sections.push(mainBody);
        }

        const realOutgoing = outgoing.filter((o) => o.tgtPlan);
        if (realOutgoing.length > 0 || incoming.length > 0) {
          const relLines = ['## 关联关系', ''];
          for (const out of realOutgoing) {
            const href = buildRelativeMdLink(folder, out.tgtPlan.folder, out.tgtPlan.fileBase);
            const targetTitle = out.tgtPlan.node.label || out.tgtPlan.fileBase;
            if (out.label) {
              relLines.push(`- **${out.label}** → [${targetTitle}](${href})`);
            } else {
              relLines.push(`- → [${targetTitle}](${href})`);
            }
          }
          if (incoming.length > 0) {
            if (realOutgoing.length > 0) relLines.push('');
            relLines.push('### 反向关联');
            relLines.push('');
            for (const inc of incoming) {
              const href = buildRelativeMdLink(folder, inc.srcPlan.folder, inc.srcPlan.fileBase);
              const srcTitle = inc.srcPlan.node.label || inc.srcPlan.fileBase;
              const suffix = inc.label ? `（${inc.label}）` : '';
              relLines.push(`- ← [${srcTitle}](${href})${suffix}`);
            }
          }
          sections.push(relLines.join('\n'));
        }

        files.push({
          path: plan.path,
          content: `${sections.join('\n\n')}\n`,
        });
      }
    }

    // Index / Overview File
    if (includeReadme) {
      const groupBuckets = new Map();
      for (const plan of nodePlans) {
        const gName = plan.node.group || plan.folder;
        if (!groupBuckets.has(gName)) groupBuckets.set(gName, []);
        groupBuckets.get(gName).push(plan);
      }

      const exportedDate = new Date().toISOString().slice(0, 10);
      const mermaidBlock = includeMermaid ? buildMermaidGraph(nodePlans, normalizedEdges) : '';

      if (format === 'obsidian') {
        const lines = [
          '---',
          `title: ${yamlQuote(`${workspaceTitle} · 关系总览`)}`,
          'tags:',
          '  - MOC',
          '  - 关系总览',
          '---',
          '',
          `# ✨ ${workspaceTitle} · 关系总览`,
          '',
          `> 导出日期：${exportedDate} · 共 **${nodePlans.length}** 篇笔记、**${normalizedEdges.length}** 条关系、**${groupBuckets.size}** 个分组。`,
          '> 解压后，在 Obsidian 中选择「打开本地仓库」选中此文件夹，点击左侧「关系图谱」即可看到完整星图！',
          '',
          '## 🗂️ 分组目录（MOC）',
          '',
        ];

        for (const [gName, list] of groupBuckets.entries()) {
          lines.push(`### ${gName} (${list.length})`);
          lines.push('');
          for (const plan of list) {
            const link =
              plan.node.label && plan.node.label !== plan.fileBase
                ? `[[${plan.fileBase}|${plan.node.label}]]`
                : `[[${plan.fileBase}]]`;
            const emoji = plan.node.emoji ? `${plan.node.emoji} ` : '';
            lines.push(`- ${emoji}${link}`);
          }
          lines.push('');
        }

        if (mermaidBlock) {
          lines.push('## 🌌 Mermaid 关系预览');
          lines.push('');
          lines.push(mermaidBlock);
          lines.push('');
        }

        files.unshift({
          path: '_欢迎页·关系总览.md',
          content: lines.join('\n'),
        });
      } else {
        const lines = [
          `# 📚 ${workspaceTitle}`,
          '',
          `> 导出日期：${exportedDate} · 共 **${nodePlans.length}** 篇文档、**${normalizedEdges.length}** 条关联、**${groupBuckets.size}** 个分组。`,
          '> 所有内部链接均采用标准相对路径，可在 VS Code、Typora、GitHub 与任意 Markdown 编辑器中直接跳转。',
          '',
          '## 🗂️ 目录索引',
          '',
        ];

        for (const [gName, list] of groupBuckets.entries()) {
          lines.push(`### ${gName} (${list.length})`);
          lines.push('');
          for (const plan of list) {
            const href = buildRelativeMdLink('', plan.folder, plan.fileBase);
            const emoji = plan.node.emoji ? `${plan.node.emoji} ` : '';
            const label = plan.node.label || plan.fileBase;
            lines.push(`- ${emoji}[${label}](${href})`);
          }
          lines.push('');
        }

        if (mermaidBlock) {
          lines.push('## 🌌 关系图谱预览（Mermaid）');
          lines.push('');
          lines.push(mermaidBlock);
          lines.push('');
        }

        files.unshift({
          path: 'README.md',
          content: lines.join('\n'),
        });
      }
    }

    return files;
  }

  // =========================================================================
  // Zero-Dependency Standards-Compliant PKZIP Builder (Store + CRC32 + UTF-8)
  // =========================================================================

  const CRC32_TABLE = (function buildCrc32Table() {
    const table = new Uint32Array(256);
    for (let i = 0; i < 256; i++) {
      let c = i;
      for (let k = 0; k < 8; k++) {
        c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
      }
      table[i] = c >>> 0;
    }
    return table;
  })();

  function crc32(bytes) {
    const data = bytes instanceof Uint8Array ? bytes : encodeUtf8(String(bytes || ''));
    let crc = 0xffffffff;
    for (let i = 0; i < data.length; i++) {
      crc = CRC32_TABLE[(crc ^ data[i]) & 0xff] ^ (crc >>> 8);
    }
    return (crc ^ 0xffffffff) >>> 0;
  }

  function toDosDateTime(date) {
    const d = date instanceof Date && !Number.isNaN(date.getTime()) ? date : new Date();
    const year = Math.max(1980, d.getFullYear());
    const dosTime =
      ((d.getHours() & 0x1f) << 11) |
      ((d.getMinutes() & 0x3f) << 5) |
      (Math.floor(d.getSeconds() / 2) & 0x1f);
    const dosDate =
      (((year - 1980) & 0x7f) << 9) |
      (((d.getMonth() + 1) & 0x0f) << 5) |
      (d.getDate() & 0x1f);
    return { dosTime, dosDate };
  }

  /**
   * Builds a standards-compliant PKZIP archive (`Uint8Array`) using Store method (0),
   * real IEEE 802.3 CRC-32, and UTF-8 filename flag (bit 11 = `0x0800`).
   * @param {Array<{ path: string, content: string | Uint8Array }>} files
   * @param {{ mtime?: Date }} [options]
   * @returns {Uint8Array}
   */
  function createZipUint8Array(files, options = {}) {
    const list = Array.isArray(files) ? files : [];
    const { dosTime, dosDate } = toDosDateTime(options.mtime);
    const UTF8_FLAG = 0x0800;

    const prepared = [];
    let localSectionSize = 0;
    let centralDirSize = 0;

    for (const file of list) {
      if (!file || !file.path) continue;
      const cleanPath = normalizePosixPath(String(file.path));
      if (!cleanPath) continue;

      const nameBytes = encodeUtf8(cleanPath);
      const dataBytes =
        file.content instanceof Uint8Array
          ? file.content
          : encodeUtf8(typeof file.content === 'string' ? file.content : String(file.content || ''));
      const checksum = crc32(dataBytes);
      const localHeaderOffset = localSectionSize;

      localSectionSize += 30 + nameBytes.length + dataBytes.length;
      centralDirSize += 46 + nameBytes.length;

      prepared.push({
        nameBytes,
        dataBytes,
        checksum,
        localHeaderOffset,
      });
    }

    const totalSize = localSectionSize + centralDirSize + 22;
    const out = new Uint8Array(totalSize);
    const view = new DataView(out.buffer);
    let offset = 0;

    // 1. Write Local File Headers + File Data
    for (const item of prepared) {
      view.setUint32(offset, 0x04034b50, true); // Local file header signature (PK\x03\x04)
      view.setUint16(offset + 4, 20, true); // Version needed to extract (2.0)
      view.setUint16(offset + 6, UTF8_FLAG, true); // General purpose bit flag (UTF-8)
      view.setUint16(offset + 8, 0, true); // Compression method (0 = Store)
      view.setUint16(offset + 10, dosTime, true); // Mod time
      view.setUint16(offset + 12, dosDate, true); // Mod date
      view.setUint32(offset + 14, item.checksum, true); // CRC-32
      view.setUint32(offset + 18, item.dataBytes.length, true); // Compressed size
      view.setUint32(offset + 22, item.dataBytes.length, true); // Uncompressed size
      view.setUint16(offset + 26, item.nameBytes.length, true); // File name length
      view.setUint16(offset + 28, 0, true); // Extra field length
      offset += 30;

      out.set(item.nameBytes, offset);
      offset += item.nameBytes.length;

      out.set(item.dataBytes, offset);
      offset += item.dataBytes.length;
    }

    const centralDirOffset = offset;

    // 2. Write Central Directory Headers
    for (const item of prepared) {
      view.setUint32(offset, 0x02014b50, true); // Central file header signature (PK\x01\x02)
      view.setUint16(offset + 4, 20, true); // Version made by
      view.setUint16(offset + 6, 20, true); // Version needed to extract
      view.setUint16(offset + 8, UTF8_FLAG, true); // General purpose bit flag (UTF-8)
      view.setUint16(offset + 10, 0, true); // Compression method (0 = Store)
      view.setUint16(offset + 12, dosTime, true); // Mod time
      view.setUint16(offset + 14, dosDate, true); // Mod date
      view.setUint32(offset + 16, item.checksum, true); // CRC-32
      view.setUint32(offset + 20, item.dataBytes.length, true); // Compressed size
      view.setUint32(offset + 24, item.dataBytes.length, true); // Uncompressed size
      view.setUint16(offset + 28, item.nameBytes.length, true); // File name length
      view.setUint16(offset + 30, 0, true); // Extra field length
      view.setUint16(offset + 32, 0, true); // File comment length
      view.setUint16(offset + 34, 0, true); // Disk number start
      view.setUint16(offset + 36, 0, true); // Internal file attributes
      view.setUint32(offset + 38, 0, true); // External file attributes
      view.setUint32(offset + 42, item.localHeaderOffset, true); // Relative offset of local header
      offset += 46;

      out.set(item.nameBytes, offset);
      offset += item.nameBytes.length;
    }

    // 3. Write End of Central Directory Record (EOCD)
    view.setUint32(offset, 0x06054b50, true); // EOCD signature (PK\x05\x06)
    view.setUint16(offset + 4, 0, true); // Number of this disk
    view.setUint16(offset + 6, 0, true); // Disk where central directory starts
    view.setUint16(offset + 8, prepared.length, true); // Entries on this disk
    view.setUint16(offset + 10, prepared.length, true); // Total entries
    view.setUint32(offset + 12, centralDirSize, true); // Size of central directory
    view.setUint32(offset + 16, centralDirOffset, true); // Offset of central directory
    view.setUint16(offset + 20, 0, true); // Comment length

    return out;
  }

  /**
   * Browser helper: exports `graphData` as Obsidian Vault or Standard Markdown `.zip`
   * and triggers an immediate file download.
   */
  function downloadGraphAsZip(graphData, options = {}) {
    const format = options.format === 'markdown' ? 'markdown' : 'obsidian';
    const workspaceTitle =
      String(options.workspaceTitle || graphData?.title || graphData?.meta?.vaultName || '我的关系网').trim() ||
      '我的关系网';
    const files = generateMarkdownFilesFromGraph(graphData, { ...options, format, workspaceTitle });
    const zipBytes = createZipUint8Array(files);
    const suffix = format === 'markdown' ? 'markdown' : 'obsidian-vault';
    const filename = `${sanitizeFilename(workspaceTitle, 'notion-graph')}-${suffix}.zip`;

    if (typeof document !== 'undefined' && typeof Blob !== 'undefined' && typeof URL !== 'undefined') {
      const blob = new Blob([zipBytes], { type: 'application/zip' });
      const blobUrl = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = blobUrl;
      a.download = filename;
      a.style.display = 'none';
      document.body.appendChild(a);
      a.click();
      setTimeout(() => {
        if (a.parentNode) a.parentNode.removeChild(a);
        URL.revokeObjectURL(blobUrl);
      }, 1500);
    }

    return {
      filename,
      fileCount: files.length,
      byteLength: zipBytes.byteLength,
      zipBytes,
    };
  }

  return {
    PALETTE,
    VALID_SHAPES,
    parseYamlFrontmatter,
    parseMarkdownFiles,
    readBrowserFileList,
    readDataTransfer,
    generateMarkdownFilesFromGraph,
    createZipUint8Array,
    downloadGraphAsZip,
    sanitizeFilename,
    crc32,
  };
});
