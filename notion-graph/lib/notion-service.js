const NOTION_API_BASE = 'https://api.notion.com/v1';
const NOTION_VERSION = '2022-06-28';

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

function normalizeId(raw) {
  if (!raw || typeof raw !== 'string') return '';
  return raw.replace(/-/g, '').toLowerCase().trim();
}

function toDashedUuid(id) {
  const clean = normalizeId(id);
  if (!/^[0-9a-f]{32}$/.test(clean)) return id;
  return `${clean.slice(0, 8)}-${clean.slice(8, 12)}-${clean.slice(12, 16)}-${clean.slice(16, 20)}-${clean.slice(20)}`;
}

/**
 * Extracts a Notion 32-char ID from a raw ID, UUID, or full Notion URL.
 * Carefully strips query string (?v=...) and hash (#...) first so we don't grab a view ID.
 */
function extractNotionId(input) {
  if (!input || typeof input !== 'string') return '';
  const trimmed = input.trim();
  if (!trimmed) return '';

  const withoutQuery = trimmed.split('?')[0].split('#')[0];
  const uuidMatch = withoutQuery.match(/[0-9a-fA-F]{8}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{12}/g);
  if (uuidMatch && uuidMatch.length > 0) {
    return normalizeId(uuidMatch[uuidMatch.length - 1]);
  }
  const hexMatch = withoutQuery.match(/[0-9a-fA-F]{32}/g);
  if (hexMatch && hexMatch.length > 0) {
    return normalizeId(hexMatch[hexMatch.length - 1]);
  }
  return '';
}

/**
 * Extracts deduplicated 32-char Notion IDs from one or more URLs/IDs.
 * Supports strings separated by commas, Chinese commas (，), semicolons, newlines, or whitespace,
 * as well as arrays (nested or flat).
 */
function extractNotionIds(input) {
  const seen = new Set();
  const result = [];

  const visit = (val) => {
    if (!val) return;
    if (Array.isArray(val)) {
      for (const item of val) visit(item);
      return;
    }
    if (typeof val !== 'string') return;
    const parts = val.split(/[\s,，;；]+/);
    for (const part of parts) {
      const id = extractNotionId(part);
      if (id && !seen.has(id)) {
        seen.add(id);
        result.push(id);
      }
    }
  };

  visit(input);
  return result;
}

function normalizeMapping(rawMapping) {
  const m = rawMapping && typeof rawMapping === 'object' && !Array.isArray(rawMapping) ? rawMapping : {};

  let relationWhitelist = [];
  if (Array.isArray(m.relationWhitelist)) {
    relationWhitelist = m.relationWhitelist
      .map((item) => (typeof item === 'string' ? item.trim() : ''))
      .filter(Boolean);
  } else if (typeof m.relationWhitelist === 'string' && m.relationWhitelist.trim()) {
    relationWhitelist = m.relationWhitelist
      .split(/[,，;\r\n]+/)
      .map((s) => s.trim())
      .filter(Boolean);
  }
  relationWhitelist = Array.from(new Set(relationWhitelist));

  const edgeColorMap = {};
  if (m.edgeColorMap && typeof m.edgeColorMap === 'object' && !Array.isArray(m.edgeColorMap)) {
    for (const [k, v] of Object.entries(m.edgeColorMap)) {
      const key = typeof k === 'string' ? k.trim() : '';
      const val = typeof v === 'string' ? v.trim() : '';
      if (key && val) {
        edgeColorMap[key] = val;
      }
    }
  }

  return {
    groupByProperty: typeof m.groupByProperty === 'string' ? m.groupByProperty.trim() : '',
    avatarProperty: typeof m.avatarProperty === 'string' ? m.avatarProperty.trim() : '',
    includePageCoverAsAvatar: Boolean(m.includePageCoverAsAvatar),
    sizeProperty: typeof m.sizeProperty === 'string' ? m.sizeProperty.trim() : '',
    notesProperty: typeof m.notesProperty === 'string' ? m.notesProperty.trim() : '',
    relationWhitelist,
    edgeColorMap,
  };
}

function sleep(ms) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

async function notionRequest(token, endpoint, { method = 'GET', body = null, retries = 3 } = {}) {
  const url = `${NOTION_API_BASE}${endpoint}`;
  const headers = {
    Authorization: `Bearer ${token}`,
    'Notion-Version': NOTION_VERSION,
    'Content-Type': 'application/json',
  };

  for (let attempt = 0; attempt <= retries; attempt++) {
    let response;
    try {
      response = await fetch(url, {
        method,
        headers,
        body: body ? JSON.stringify(body) : undefined,
      });
    } catch (err) {
      if (attempt < retries) {
        await sleep(500 * (attempt + 1));
        continue;
      }
      const networkError = new Error('无法连接到 Notion 服务器，请检查网络或代理设置后重试。');
      networkError.status = 502;
      networkError.details = err.message;
      throw networkError;
    }

    if (response.status === 429 && attempt < retries) {
      const retryAfter = Number(response.headers.get('retry-after')) || 1;
      await sleep(Math.min(retryAfter * 1000, 5000));
      continue;
    }

    const text = await response.text();
    let data = null;
    try {
      data = text ? JSON.parse(text) : null;
    } catch {
      data = { raw: text };
    }

    if (!response.ok) {
      const code = data?.code || '';
      let message = data?.message || `Notion API 返回错误 (${response.status})`;
      if (response.status === 401 || code === 'unauthorized') {
        message = 'Notion 密钥（Token）无效或已失效，请检查是否完整复制了 ntn_ 或 secret_ 开头的密钥。';
      } else if (response.status === 403 || code === 'restricted_resource') {
        message = '机器人没有权限访问该内容。请在 Notion 页面右上角点「···」→「Connect to（连接）」授权你的机器人。';
      } else if (response.status === 404 || code === 'object_not_found') {
        message = '找不到对应的 Notion 页面或数据库。请确认链接正确，并且已在 Notion 右上角「··· → Connect to」中连接了你的机器人。';
      } else if (response.status === 429) {
        message = '请求过于频繁，触发了 Notion 接口限流，请稍等几秒再试。';
      }
      const apiError = new Error(message);
      apiError.status = response.status;
      apiError.code = code;
      throw apiError;
    }

    return data;
  }
}

function richTextToPlain(richText) {
  if (!Array.isArray(richText)) return '';
  return richText.map((item) => item?.plain_text || '').join('').trim();
}

function richTextToRawPlain(richText) {
  if (!Array.isArray(richText)) return '';
  return richText
    .map((item) => {
      if (!item) return '';
      if (typeof item.plain_text === 'string') return item.plain_text;
      if (typeof item.text?.content === 'string') return item.text.content;
      return '';
    })
    .join('');
}

function lookupNodeTitle(nodeTitleById, rawId) {
  const norm = normalizeId(rawId);
  if (!norm || !nodeTitleById) return '';
  if (nodeTitleById instanceof Map) {
    return nodeTitleById.get(norm) || nodeTitleById.get(rawId) || '';
  }
  if (typeof nodeTitleById === 'object') {
    return nodeTitleById[norm] || nodeTitleById[rawId] || '';
  }
  return '';
}

function formatCodeInline(text) {
  if (!text) return '';
  if (text.includes('`')) {
    const needsPad = text.startsWith('`') || text.endsWith('`');
    return needsPad ? `\`\` ${text} \`\`` : `\`\`${text}\`\``;
  }
  return `\`${text}\``;
}

function applyInlineAnnotations(rawText, annotations, href) {
  if (!rawText) return '';
  const ann = annotations && typeof annotations === 'object' ? annotations : {};
  const hasFormatting = Boolean(
    ann.code || ann.bold || ann.italic || ann.strikethrough || href
  );
  if (!hasFormatting) return rawText;

  const match = rawText.match(/^(\s*)([\s\S]*?)(\s*)$/);
  const lead = match ? match[1] : '';
  const core = match ? match[2] : rawText;
  const trail = match ? match[3] : '';

  if (!core) return rawText;

  let formatted = core;
  if (ann.code) {
    formatted = formatCodeInline(formatted);
  }
  if (ann.bold && ann.italic) {
    formatted = `***${formatted}***`;
  } else if (ann.bold) {
    formatted = `**${formatted}**`;
  } else if (ann.italic) {
    formatted = `*${formatted}*`;
  }
  if (ann.strikethrough) {
    formatted = `~~${formatted}~~`;
  }
  if (href) {
    formatted = `[${formatted}](${href})`;
  }

  return `${lead}${formatted}${trail}`;
}

function richTextToMarkdown(richText, { format = 'obsidian', nodeTitleById = new Map() } = {}) {
  if (!Array.isArray(richText) || richText.length === 0) return '';
  const isObsidian = format !== 'markdown';

  return richText
    .map((rt) => {
      if (!rt || typeof rt !== 'object') return '';

      if (rt.type === 'mention' && rt.mention) {
        const mention = rt.mention;
        if (mention.type === 'page' || mention.type === 'database') {
          const targetId =
            mention.type === 'page' ? mention.page?.id : mention.database?.id;
          const mappedTitle = lookupNodeTitle(nodeTitleById, targetId);
          const fallbackTitle = (rt.plain_text || '').trim();
          const title =
            mappedTitle ||
            (fallbackTitle && fallbackTitle !== 'Untitled' ? fallbackTitle : '') ||
            fallbackTitle ||
            '未命名页面';

          let rendered;
          if (isObsidian) {
            rendered = `[[${title}]]`;
          } else {
            const normId = normalizeId(targetId);
            const targetUrl =
              rt.href || (normId && /^[0-9a-f]{32}$/.test(normId) ? `https://www.notion.so/${normId}` : '');
            rendered = targetUrl ? `[${title}](${targetUrl})` : `[${title}]`;
          }
          return applyInlineAnnotations(rendered, rt.annotations, '');
        }

        if (mention.type === 'date' && mention.date?.start) {
          const dateStr = mention.date.end
            ? `${mention.date.start} → ${mention.date.end}`
            : mention.date.start;
          return applyInlineAnnotations(dateStr, rt.annotations, rt.href || '');
        }

        if (mention.type === 'link_preview' && mention.link_preview?.url) {
          const url = mention.link_preview.url;
          const label = (rt.plain_text || '').trim() || url;
          return `[${label}](${url})`;
        }

        if (mention.type === 'user') {
          const name = (rt.plain_text || '').trim() || `@${mention.user?.name || '用户'}`;
          return applyInlineAnnotations(name, rt.annotations, '');
        }
      }

      if (rt.type === 'equation' && rt.equation?.expression) {
        return `$${rt.equation.expression}$`;
      }

      const text =
        typeof rt.plain_text === 'string'
          ? rt.plain_text
          : typeof rt.text?.content === 'string'
            ? rt.text.content
            : '';
      if (!text) return '';

      const href = rt.href || rt.text?.link?.url || '';
      return applyInlineAnnotations(text, rt.annotations, href);
    })
    .join('');
}

function prefixBlockquoteLines(text) {
  return String(text || '')
    .split('\n')
    .map((line) => (line.length > 0 ? `> ${line}` : '>'))
    .join('\n');
}

function renderBlocksInternal(blocks, opts, depth = 0) {
  if (!Array.isArray(blocks) || blocks.length === 0) return '';

  const isObsidian = opts.format !== 'markdown';
  const indent = '  '.repeat(depth);
  const segments = [];
  let numberedCounter = 0;

  const isListType = (t) =>
    t === 'bulleted_list_item' || t === 'numbered_list_item' || t === 'to_do';

  for (const block of blocks) {
    if (!block || typeof block !== 'object' || !block.type) continue;
    const type = block.type;
    const payload = block[type] && typeof block[type] === 'object' ? block[type] : {};

    if (type !== 'numbered_list_item') {
      numberedCounter = 0;
    }

    const childBlocks = Array.isArray(block.children)
      ? block.children
      : Array.isArray(payload.children)
        ? payload.children
        : [];

    let rendered = '';

    switch (type) {
      case 'paragraph': {
        rendered = richTextToMarkdown(payload.rich_text, opts).trim();
        if (childBlocks.length > 0) {
          const childMd = renderBlocksInternal(childBlocks, opts, depth);
          rendered = [rendered, childMd].filter(Boolean).join('\n\n');
        }
        break;
      }

      case 'heading_1':
      case 'heading_2':
      case 'heading_3': {
        const level = type === 'heading_1' ? '#' : type === 'heading_2' ? '##' : '###';
        const text = richTextToMarkdown(payload.rich_text, opts).trim();
        if (text) {
          rendered = `${level} ${text}`;
        }
        if (childBlocks.length > 0) {
          const childMd = renderBlocksInternal(childBlocks, opts, depth);
          rendered = [rendered, childMd].filter(Boolean).join('\n\n');
        }
        break;
      }

      case 'bulleted_list_item': {
        const text = richTextToMarkdown(payload.rich_text, opts).trim();
        rendered = `${indent}- ${text}`;
        if (childBlocks.length > 0) {
          const childMd = renderBlocksInternal(childBlocks, opts, depth + 1);
          if (childMd) rendered += `\n${childMd}`;
        }
        break;
      }

      case 'numbered_list_item': {
        numberedCounter += 1;
        const text = richTextToMarkdown(payload.rich_text, opts).trim();
        rendered = `${indent}${numberedCounter}. ${text}`;
        if (childBlocks.length > 0) {
          const childMd = renderBlocksInternal(childBlocks, opts, depth + 1);
          if (childMd) rendered += `\n${childMd}`;
        }
        break;
      }

      case 'to_do': {
        const checked = Boolean(payload.checked);
        const text = richTextToMarkdown(payload.rich_text, opts).trim();
        rendered = `${indent}- [${checked ? 'x' : ' '}] ${text}`;
        if (childBlocks.length > 0) {
          const childMd = renderBlocksInternal(childBlocks, opts, depth + 1);
          if (childMd) rendered += `\n${childMd}`;
        }
        break;
      }

      case 'toggle': {
        const text = richTextToMarkdown(payload.rich_text, opts).trim();
        if (childBlocks.length > 0) {
          const childMd = renderBlocksInternal(childBlocks, opts, 0);
          rendered = `<details>\n<summary>${text || '展开详情'}</summary>\n\n${childMd}\n</details>`;
        } else if (text) {
          rendered = `- **${text}**`;
        }
        break;
      }

      case 'quote': {
        const text = richTextToMarkdown(payload.rich_text, opts).trim();
        const parts = [];
        if (text) parts.push(prefixBlockquoteLines(text));
        if (childBlocks.length > 0) {
          const childMd = renderBlocksInternal(childBlocks, opts, 0);
          if (childMd) parts.push(prefixBlockquoteLines(childMd));
        }
        rendered = parts.join('\n>\n');
        break;
      }

      case 'callout': {
        const text = richTextToMarkdown(payload.rich_text, opts).trim();
        const iconEmoji = payload.icon?.type === 'emoji' ? payload.icon.emoji || '' : '';
        const bodyLead = iconEmoji && text ? `${iconEmoji} ${text}` : text || iconEmoji;
        const childMd =
          childBlocks.length > 0 ? renderBlocksInternal(childBlocks, opts, 0) : '';

        if (isObsidian) {
          const calloutLines = ['> [!note]'];
          if (bodyLead) calloutLines.push(prefixBlockquoteLines(bodyLead));
          if (childMd) {
            if (bodyLead) calloutLines.push('>');
            calloutLines.push(prefixBlockquoteLines(childMd));
          }
          rendered = calloutLines.join('\n');
        } else {
          const quoteParts = [];
          if (bodyLead) quoteParts.push(prefixBlockquoteLines(bodyLead));
          if (childMd) quoteParts.push(prefixBlockquoteLines(childMd));
          rendered = quoteParts.join('\n>\n');
        }
        break;
      }

      case 'code': {
        const rawLang = typeof payload.language === 'string' ? payload.language.trim() : '';
        const lang = rawLang && rawLang.toLowerCase() !== 'plain text' ? rawLang : '';
        const codeText = richTextToRawPlain(payload.rich_text);
        const fence = codeText.includes('```') ? '````' : '```';
        rendered = `${fence}${lang}\n${codeText}\n${fence}`;
        const caption = richTextToPlain(payload.caption);
        if (caption) {
          rendered += `\n*${caption}*`;
        }
        break;
      }

      case 'divider': {
        rendered = '---';
        break;
      }

      case 'image': {
        const url =
          payload.type === 'external'
            ? payload.external?.url
            : payload.type === 'file'
              ? payload.file?.url
              : payload.external?.url || payload.file?.url || payload.url || '';
        const caption = richTextToPlain(payload.caption);
        if (url) {
          rendered = `![${caption}](${url})`;
        }
        break;
      }

      case 'bookmark': {
        const url = payload.url || '';
        const caption = richTextToPlain(payload.caption);
        if (url) {
          rendered = `[${caption || url}](${url})`;
        }
        break;
      }

      case 'link_to_page': {
        const targetId = payload.page_id || payload.database_id || '';
        const normId = normalizeId(targetId);
        const title =
          lookupNodeTitle(opts.nodeTitleById, targetId) ||
          (typeof payload.title === 'string' && payload.title.trim()) ||
          normId ||
          '关联页面';
        if (isObsidian) {
          rendered = `[[${title}]]`;
        } else if (normId && /^[0-9a-f]{32}$/.test(normId)) {
          rendered = `[${title}](https://www.notion.so/${normId})`;
        } else {
          rendered = `[${title}]`;
        }
        break;
      }

      case 'child_page':
      case 'child_database': {
        const title =
          (typeof payload.title === 'string' && payload.title.trim()) ||
          lookupNodeTitle(opts.nodeTitleById, block.id) ||
          (type === 'child_database' ? '子数据库' : '子页面');
        const normId = normalizeId(block.id);
        if (isObsidian) {
          rendered = `[[${title}]]`;
        } else if (normId && /^[0-9a-f]{32}$/.test(normId)) {
          rendered = `[${title}](https://www.notion.so/${normId})`;
        } else {
          rendered = `[${title}]`;
        }
        break;
      }

      case 'embed':
      case 'video':
      case 'file':
      case 'pdf':
      case 'audio': {
        const url =
          payload.type === 'external'
            ? payload.external?.url
            : payload.type === 'file'
              ? payload.file?.url
              : payload.url || payload.external?.url || payload.file?.url || '';
        const caption = richTextToPlain(payload.caption) || payload.name || url;
        if (url) {
          rendered = `[${caption}](${url})`;
        }
        break;
      }

      case 'equation': {
        const expr = typeof payload.expression === 'string' ? payload.expression.trim() : '';
        if (expr) {
          rendered = `$$\n${expr}\n$$`;
        }
        break;
      }

      case 'table': {
        const rows = childBlocks.filter((c) => c && c.type === 'table_row');
        if (rows.length > 0) {
          const formattedRows = rows.map((r) => {
            const cells = Array.isArray(r.table_row?.cells) ? r.table_row.cells : [];
            return `| ${cells
              .map((cell) => richTextToMarkdown(cell, opts).replace(/\|/g, '\\|').trim())
              .join(' | ')} |`;
          });
          const colCount = Math.max(
            1,
            ...(rows.map((r) => (Array.isArray(r.table_row?.cells) ? r.table_row.cells.length : 0)))
          );
          const sep = `| ${Array.from({ length: colCount }, () => '---').join(' | ')} |`;
          rendered = [formattedRows[0], sep, ...formattedRows.slice(1)].join('\n');
        }
        break;
      }

      case 'table_row': {
        const cells = Array.isArray(payload.cells) ? payload.cells : [];
        if (cells.length > 0) {
          rendered = `| ${cells
            .map((cell) => richTextToMarkdown(cell, opts).replace(/\|/g, '\\|').trim())
            .join(' | ')} |`;
        }
        break;
      }

      case 'column_list':
      case 'column':
      case 'synced_block': {
        if (childBlocks.length > 0) {
          rendered = renderBlocksInternal(childBlocks, opts, depth);
        }
        break;
      }

      default: {
        if (Array.isArray(payload.rich_text)) {
          rendered = richTextToMarkdown(payload.rich_text, opts).trim();
        }
        break;
      }
    }

    if (rendered) {
      segments.push({ type, text: rendered });
    }
  }

  if (segments.length === 0) return '';

  let output = segments[0].text;
  for (let i = 1; i < segments.length; i++) {
    const prev = segments[i - 1];
    const curr = segments[i];
    const tightList = isListType(prev.type) && curr.type === prev.type;
    output += (tightList ? '\n' : '\n\n') + curr.text;
  }
  return output;
}

/**
 * Converts an array of Notion block objects into clean Markdown (Obsidian or standard Markdown).
 */
function blocksToMarkdown(blocks, { format = 'obsidian', nodeTitleById = new Map() } = {}) {
  const normalizedFormat = format === 'markdown' ? 'markdown' : 'obsidian';
  return renderBlocksInternal(blocks, {
    format: normalizedFormat,
    nodeTitleById: nodeTitleById || new Map(),
  });
}

/**
 * Fetches Notion page block children (concurrency 3, rate-limit safe) and attaches
 * `node.markdownBody` onto page nodes so exported .md files contain real page contents.
 */
async function enrichGraphWithNotionMarkdown(
  graph,
  { token, format = 'obsidian', maxPages = 60 } = {}
) {
  if (!graph || !Array.isArray(graph.nodes) || graph.nodes.length === 0) {
    return graph;
  }

  const cleanToken = typeof token === 'string' ? token.trim() : '';
  if (!cleanToken) {
    return graph;
  }

  const normalizedFormat = format === 'markdown' ? 'markdown' : 'obsidian';
  const pageLimit = Math.max(0, Math.min(Number(maxPages) || 60, 200));

  const nodeTitleById = new Map();
  for (const node of graph.nodes) {
    if (!node) continue;
    const label = typeof node.label === 'string' ? node.label.trim() : '';
    if (!label) continue;
    const normId = normalizeId(node.id);
    if (normId) nodeTitleById.set(normId, label);
    const normRawId = normalizeId(node.rawId);
    if (normRawId) nodeTitleById.set(normRawId, label);
  }

  const pageNodes = [];
  for (const node of graph.nodes) {
    if (pageNodes.length >= pageLimit) break;
    if (!node) continue;
    if (node.kind === 'database' || node.kind === 'tag' || node.kind === 'ghost') continue;
    const notionId = normalizeId(node.rawId || node.id);
    if (!/^[0-9a-f]{32}$/.test(notionId)) continue;
    pageNodes.push({ node, notionId });
  }

  let enrichedCount = 0;

  await runWithConcurrency(pageNodes, 3, async ({ node, notionId }) => {
    try {
      const allBlocks = [];
      let cursor = undefined;
      for (let page = 0; page < 2; page++) {
        const query = cursor
          ? `?page_size=100&start_cursor=${encodeURIComponent(cursor)}`
          : '?page_size=100';
        const res = await notionRequest(
          cleanToken,
          `/blocks/${toDashedUuid(notionId)}/children${query}`
        );
        const results = Array.isArray(res?.results) ? res.results : [];
        allBlocks.push(...results);
        if (!res?.has_more || !res?.next_cursor) break;
        cursor = res.next_cursor;
      }

      if (allBlocks.length > 0) {
        const md = blocksToMarkdown(allBlocks, {
          format: normalizedFormat,
          nodeTitleById,
        });
        if (md) {
          node.markdownBody = md;
          enrichedCount++;
        }
      }
    } catch {
      // Ignore individual pages whose block tree cannot be read
    }
  });

  if (graph.meta && typeof graph.meta === 'object') {
    graph.meta.markdownEnrichedCount = enrichedCount;
  }

  return graph;
}

function extractIcon(icon) {
  if (!icon) return { emoji: '', iconUrl: '' };
  if (icon.type === 'emoji') return { emoji: icon.emoji || '', iconUrl: '' };
  if (icon.type === 'external') return { emoji: '', iconUrl: icon.external?.url || '' };
  if (icon.type === 'file') return { emoji: '', iconUrl: icon.file?.url || '' };
  return { emoji: '', iconUrl: '' };
}

function extractCoverUrl(cover) {
  if (!cover || typeof cover !== 'object') return '';
  if (cover.type === 'external') return cover.external?.url || '';
  if (cover.type === 'file') return cover.file?.url || '';
  return cover.external?.url || cover.file?.url || '';
}

function extractTitle(item) {
  if (item.object === 'database') {
    return richTextToPlain(item.title) || '未命名数据库';
  }
  const props = item.properties || {};
  for (const prop of Object.values(props)) {
    if (prop && prop.type === 'title') {
      return richTextToPlain(prop.title) || '无标题页面';
    }
  }
  return '无标题页面';
}

function extractGroupFromProperty(props, propName) {
  if (!props || typeof props !== 'object' || !propName) {
    return { found: false, value: '' };
  }
  if (!Object.prototype.hasOwnProperty.call(props, propName)) {
    return { found: false, value: '' };
  }
  const prop = props[propName];
  if (!prop || !prop.type) {
    return { found: true, value: '' };
  }
  if (prop.type === 'select') {
    return { found: true, value: prop.select?.name ? String(prop.select.name).trim() : '' };
  }
  if (prop.type === 'status') {
    return { found: true, value: prop.status?.name ? String(prop.status.name).trim() : '' };
  }
  if (prop.type === 'multi_select') {
    const first = Array.isArray(prop.multi_select)
      ? prop.multi_select.find((entry) => entry && entry.name)
      : null;
    return { found: true, value: first?.name ? String(first.name).trim() : '' };
  }
  return { found: false, value: '' };
}

function extractAvatarFromProperty(props, propName) {
  if (!props || typeof props !== 'object' || !propName) return '';
  const prop = props[propName];
  if (!prop || !prop.type) return '';

  if (prop.type === 'files' && Array.isArray(prop.files)) {
    for (const f of prop.files) {
      if (!f || typeof f !== 'object') continue;
      const url =
        f.type === 'file'
          ? f.file?.url
          : f.type === 'external'
            ? f.external?.url
            : f.file?.url || f.external?.url;
      if (typeof url === 'string' && url.trim()) {
        return url.trim();
      }
    }
    return '';
  }

  if (prop.type === 'url' && typeof prop.url === 'string') {
    return prop.url.trim();
  }

  if (prop.type === 'rich_text') {
    const text = richTextToPlain(prop.rich_text);
    if (/^https?:\/\//i.test(text)) {
      return text;
    }
  }

  return '';
}

function extractNumericFromProperty(props, propName) {
  if (!props || typeof props !== 'object' || !propName) return null;
  const prop = props[propName];
  if (!prop || !prop.type) return null;

  if (prop.type === 'number' && typeof prop.number === 'number' && Number.isFinite(prop.number)) {
    return prop.number;
  }
  if (
    prop.type === 'formula' &&
    prop.formula?.type === 'number' &&
    typeof prop.formula.number === 'number' &&
    Number.isFinite(prop.formula.number)
  ) {
    return prop.formula.number;
  }
  return null;
}

function extractNotesFromProperty(props, propName) {
  if (!props || typeof props !== 'object' || !propName) return '';
  const prop = props[propName];
  if (!prop || prop.type !== 'rich_text') return '';
  return richTextToPlain(prop.rich_text).slice(0, 500);
}

function discoverPropertiesFromItem(item, buckets) {
  const props = item?.properties;
  if (!props || typeof props !== 'object') return;

  for (const [name, prop] of Object.entries(props)) {
    if (!name || !prop || !prop.type) continue;
    switch (prop.type) {
      case 'select':
      case 'status':
      case 'multi_select':
        buckets.groupable.add(name);
        break;
      case 'files':
      case 'url':
        buckets.imageable.add(name);
        break;
      case 'number':
        buckets.numeric.add(name);
        break;
      case 'formula':
        if (prop.formula?.type === 'number') {
          buckets.numeric.add(name);
        }
        break;
      case 'rich_text':
        buckets.text.add(name);
        break;
      case 'relation':
        buckets.relations.add(name);
        break;
      default:
        break;
    }
  }
}

function extractPropertySummary(props) {
  const tags = [];
  const relations = [];
  const details = [];
  let excerpt = '';

  if (!props || typeof props !== 'object') {
    return { tags, relations, details, excerpt };
  }

  for (const [name, prop] of Object.entries(props)) {
    if (!prop || !prop.type) continue;

    switch (prop.type) {
      case 'title':
        break;
      case 'relation': {
        const list = Array.isArray(prop.relation) ? prop.relation : [];
        for (const rel of list) {
          if (rel?.id) {
            relations.push({
              property: name,
              targetId: normalizeId(rel.id),
            });
          }
        }
        break;
      }
      case 'select': {
        if (prop.select?.name) {
          tags.push({ name: prop.select.name, color: prop.select.color || 'default', property: name });
          details.push({ name, value: prop.select.name, type: 'tag' });
        }
        break;
      }
      case 'status': {
        if (prop.status?.name) {
          tags.push({ name: prop.status.name, color: prop.status.color || 'default', property: name });
          details.push({ name, value: prop.status.name, type: 'tag' });
        }
        break;
      }
      case 'multi_select': {
        const items = Array.isArray(prop.multi_select) ? prop.multi_select : [];
        if (items.length > 0) {
          const names = items.map((i) => i.name).filter(Boolean);
          for (const item of items) {
            if (item?.name) {
              tags.push({ name: item.name, color: item.color || 'default', property: name });
            }
          }
          details.push({ name, value: names.join('、'), type: 'tags' });
        }
        break;
      }
      case 'rich_text': {
        const text = richTextToPlain(prop.rich_text);
        if (text) {
          if (!excerpt) excerpt = text.slice(0, 140);
          details.push({ name, value: text.slice(0, 160), type: 'text' });
        }
        break;
      }
      case 'date': {
        if (prop.date?.start) {
          const range = prop.date.end ? `${prop.date.start} → ${prop.date.end}` : prop.date.start;
          details.push({ name, value: range, type: 'date' });
        }
        break;
      }
      case 'number': {
        if (prop.number !== null && prop.number !== undefined) {
          details.push({ name, value: String(prop.number), type: 'number' });
        }
        break;
      }
      case 'checkbox': {
        details.push({ name, value: prop.checkbox ? '是' : '否', type: 'checkbox' });
        break;
      }
      case 'url': {
        if (prop.url) {
          details.push({ name, value: prop.url, type: 'url' });
        }
        break;
      }
      case 'people': {
        const people = (prop.people || []).map((p) => p.name).filter(Boolean);
        if (people.length > 0) {
          details.push({ name, value: people.join('、'), type: 'people' });
        }
        break;
      }
      case 'formula': {
        const f = prop.formula;
        if (!f) break;
        const val = f[f.type];
        if (val !== null && val !== undefined && val !== '') {
          const str = typeof val === 'object' ? val.start || JSON.stringify(val) : String(val);
          details.push({ name, value: str, type: 'formula' });
        }
        break;
      }
      default:
        break;
    }
  }

  return { tags, relations, details, excerpt };
}

function collectMentionsFromBlocks(blocks) {
  const mentionedIds = new Set();
  if (!Array.isArray(blocks)) return mentionedIds;

  for (const block of blocks) {
    if (!block || !block.type) continue;

    if (block.type === 'link_to_page') {
      const ltp = block.link_to_page;
      if (ltp?.page_id) mentionedIds.add(normalizeId(ltp.page_id));
      if (ltp?.database_id) mentionedIds.add(normalizeId(ltp.database_id));
    }

    const payload = block[block.type];
    const richTexts = payload?.rich_text || payload?.caption || [];
    if (Array.isArray(richTexts)) {
      for (const rt of richTexts) {
        if (rt?.type === 'mention') {
          if (rt.mention?.type === 'page' && rt.mention.page?.id) {
            mentionedIds.add(normalizeId(rt.mention.page.id));
          } else if (rt.mention?.type === 'database' && rt.mention.database?.id) {
            mentionedIds.add(normalizeId(rt.mention.database.id));
          }
        }
        if (typeof rt?.href === 'string' && (rt.href.includes('notion.so') || rt.href.startsWith('/'))) {
          const extracted = extractNotionId(rt.href);
          if (extracted) mentionedIds.add(extracted);
        }
      }
    }
  }

  return mentionedIds;
}

async function runWithConcurrency(items, limit, worker) {
  const results = [];
  let idx = 0;
  const runners = Array.from({ length: Math.min(limit, items.length) }, async () => {
    while (idx < items.length) {
      const current = idx++;
      results[current] = await worker(items[current], current);
    }
  });
  await Promise.all(runners);
  return results;
}

function sortPropertyNames(set) {
  return Array.from(set).sort((a, b) => a.localeCompare(b));
}

/**
 * Pure graph builder transforming Notion page/database items into Graph JSON
 * with DIY property mapping and available property discovery.
 */
function buildGraphFromItems(items = [], options = {}) {
  const mapping = normalizeMapping(options.mapping);
  const externalItems = Array.isArray(options.externalItems) ? options.externalItems : [];
  const mentionEdges = Array.isArray(options.mentionEdges) ? options.mentionEdges : [];
  const includeMentions = Boolean(options.includeMentions);
  const mentionScannedCount = Number(options.mentionScannedCount) || 0;
  const databaseIds = Array.isArray(options.databaseIds) ? options.databaseIds : [];
  const warnings = Array.isArray(options.warnings) ? options.warnings : [];

  const databaseMap = new Map();
  const dedupedItems = [];
  const seenItemIds = new Set();
  const externalIdSet = new Set();

  const registerItem = (item, isExternal = false) => {
    if (!item || item.archived || item.in_trash) return;
    const id = normalizeId(item.id);
    if (!id || seenItemIds.has(id)) return;
    seenItemIds.add(id);
    if (isExternal) {
      externalIdSet.add(id);
    }
    if (item.object === 'database') {
      databaseMap.set(id, extractTitle(item));
    }
    dedupedItems.push(item);
  };

  for (const item of Array.isArray(items) ? items : []) {
    registerItem(item, false);
  }
  for (const extItem of externalItems) {
    registerItem(extItem, true);
  }

  const discovered = {
    groupable: new Set(),
    imageable: new Set(),
    numeric: new Set(),
    text: new Set(),
    relations: new Set(),
  };

  const nodeMap = new Map();
  const groupOrder = [];
  const ensureGroup = (groupName) => {
    if (!groupOrder.includes(groupName)) {
      groupOrder.push(groupName);
    }
    return groupOrder.indexOf(groupName);
  };

  const pendingRelations = [];
  const sizeValueMap = new Map();

  for (const item of dedupedItems) {
    const id = normalizeId(item.id);
    const isExternal = externalIdSet.has(id);
    const isDatabase = item.object === 'database';

    discoverPropertiesFromItem(item, discovered);

    const title = extractTitle(item);
    const { emoji, iconUrl } = extractIcon(item.icon);
    const { tags, relations, details, excerpt } = extractPropertySummary(item.properties);

    // Default grouping
    let group = '独立页面';
    if (isExternal) {
      group = '外部关联页面';
    } else if (isDatabase) {
      group = title;
    } else if (item.parent?.type === 'database_id') {
      const parentDbId = normalizeId(item.parent.database_id);
      group = databaseMap.get(parentDbId) || '数据库条目';
    } else if (item.parent?.type === 'page_id') {
      group = '子页面';
    }

    // DIY groupByProperty override for pages
    if (!isDatabase && mapping.groupByProperty) {
      const grouped = extractGroupFromProperty(item.properties, mapping.groupByProperty);
      if (grouped.found) {
        group = grouped.value || '未分类';
      }
    }

    // DIY avatar extraction
    let avatar = '';
    if (mapping.avatarProperty) {
      avatar = extractAvatarFromProperty(item.properties, mapping.avatarProperty);
    }
    if (!avatar && mapping.includePageCoverAsAvatar) {
      avatar = extractCoverUrl(item.cover) || iconUrl || '';
    }

    // DIY notesProperty override
    let notes = excerpt;
    if (mapping.notesProperty) {
      const preferredNotes = extractNotesFromProperty(item.properties, mapping.notesProperty);
      if (preferredNotes) {
        notes = preferredNotes;
      }
    }

    // DIY sizeProperty numeric capture
    if (!isDatabase && mapping.sizeProperty) {
      const numericVal = extractNumericFromProperty(item.properties, mapping.sizeProperty);
      if (numericVal !== null) {
        sizeValueMap.set(id, numericVal);
      }
    }

    const groupIndex = ensureGroup(group);

    nodeMap.set(id, {
      id,
      rawId: item.id,
      label: title,
      kind: isDatabase ? 'database' : 'page',
      emoji: emoji || (isExternal ? '🔗' : isDatabase ? '🗂️' : '📄'),
      iconUrl,
      avatar,
      sizeScale: 1,
      group,
      color: PALETTE[groupIndex % PALETTE.length],
      url: item.url || `https://www.notion.so/${id}`,
      parentId: isExternal
        ? null
        : item.parent?.type === 'database_id'
          ? normalizeId(item.parent.database_id)
          : item.parent?.type === 'page_id'
            ? normalizeId(item.parent.page_id)
            : null,
      parentType: item.parent?.type || 'workspace',
      tags: tags.map((t) => t.name),
      properties: details,
      notes,
      lastEdited: item.last_edited_time || '',
      createdTime: item.created_time || '',
    });

    if (!isExternal) {
      for (const rel of relations) {
        pendingRelations.push({
          source: id,
          target: rel.targetId,
          label: rel.property,
        });
      }
    }
  }

  // Normalize sizeScale across pages between 0.75 and 1.75
  if (mapping.sizeProperty && sizeValueMap.size > 0) {
    const values = Array.from(sizeValueMap.values());
    const minVal = Math.min(...values);
    const maxVal = Math.max(...values);
    for (const [nodeId, val] of sizeValueMap.entries()) {
      const node = nodeMap.get(nodeId);
      if (!node) continue;
      if (maxVal === minVal) {
        node.sizeScale = 1;
      } else {
        const ratio = (val - minVal) / (maxVal - minVal);
        node.sizeScale = Number((0.75 + ratio * (1.75 - 0.75)).toFixed(3));
      }
    }
  }

  const edges = [];
  const edgeKeySet = new Set();
  const relationWhitelistSet =
    mapping.relationWhitelist.length > 0 ? new Set(mapping.relationWhitelist) : null;

  const addEdge = (source, target, type, label = '') => {
    if (!source || !target || source === target) return;
    if (!nodeMap.has(source) || !nodeMap.has(target)) return;

    const normalizedLabel = label.trim();
    const key =
      type === 'relation'
        ? `${source}->${target}:${type}:${normalizedLabel}`
        : `${source}->${target}:${type}`;

    const reverseSameLabel = `${target}->${source}:${type}:${normalizedLabel}`;
    if (edgeKeySet.has(key) || (type === 'relation' && edgeKeySet.has(reverseSameLabel))) {
      return;
    }

    edgeKeySet.add(key);
    const edge = {
      id: `${source}_${target}_${edges.length}`,
      source,
      target,
      type,
      label: normalizedLabel,
    };

    if (type === 'relation' && normalizedLabel && mapping.edgeColorMap[normalizedLabel]) {
      edge.color = mapping.edgeColorMap[normalizedLabel];
    }

    edges.push(edge);
  };

  // 1. Hierarchy edges (Database -> Page, Parent Page -> Child Page)
  for (const node of nodeMap.values()) {
    if (node.parentId && nodeMap.has(node.parentId)) {
      const parent = nodeMap.get(node.parentId);
      addEdge(
        node.parentId,
        node.id,
        'hierarchy',
        parent.kind === 'database' ? '包含' : '子页面'
      );
    }
  }

  // 2. Database Relation edges (respecting relationWhitelist & edgeColorMap)
  for (const rel of pendingRelations) {
    if (relationWhitelistSet && !relationWhitelistSet.has(rel.label)) {
      continue;
    }
    addEdge(rel.source, rel.target, 'relation', rel.label || '关联');
  }

  // 3. Mention edges (from optional deep body scan)
  for (const mention of mentionEdges) {
    if (!mention) continue;
    addEdge(normalizeId(mention.source), normalizeId(mention.target), 'mention', mention.label || '提及');
  }

  const nodes = Array.from(nodeMap.values());

  return {
    meta: {
      source: 'notion',
      fetchedAt: new Date().toISOString(),
      nodeCount: nodes.length,
      edgeCount: edges.length,
      databaseIds,
      groups: groupOrder.map((name, idx) => ({
        name,
        color: PALETTE[idx % PALETTE.length],
        count: nodes.filter((n) => n.group === name).length,
      })),
      availableProperties: {
        groupable: sortPropertyNames(discovered.groupable),
        imageable: sortPropertyNames(discovered.imageable),
        numeric: sortPropertyNames(discovered.numeric),
        text: sortPropertyNames(discovered.text),
        relations: sortPropertyNames(discovered.relations),
      },
      appliedMapping: mapping,
      includeMentions,
      mentionScannedCount,
      warnings,
      emptyHint:
        nodes.length === 0
          ? '连接成功，但暂时没有读到任何页面！请在 Notion 中打开你想生成关系网的页面，点击右上角「···」→「Connect to（连接）」选择你的机器人，然后再点同步。'
          : '',
    },
    nodes,
    edges,
  };
}

/**
 * Fetches Notion workspace or one/multiple databases and converts into a rich Graph JSON.
 */
async function fetchNotionGraph({
  token,
  databaseId = '',
  databaseIds = '',
  includeMentions = false,
  mapping = null,
  maxItems = 250,
  maxMentionScans = 50,
} = {}) {
  if (!token || typeof token !== 'string' || !token.trim()) {
    const err = new Error('请先输入你的 Notion Integration Token。');
    err.status = 400;
    err.code = 'MISSING_TOKEN';
    throw err;
  }

  const cleanToken = token.trim();
  const normalizedMapping = normalizeMapping(mapping);
  const resolvedDbIds = extractNotionIds([databaseIds, databaseId]);

  const items = [];
  const seenItemIds = new Set();
  const warnings = [];

  const pushUniqueItem = (obj) => {
    if (!obj || obj.archived || obj.in_trash) return;
    const id = normalizeId(obj.id);
    if (!id || seenItemIds.has(id)) return;
    seenItemIds.add(id);
    items.push(obj);
  };

  if (resolvedDbIds.length > 0) {
    let firstError = null;
    let succeededCount = 0;

    for (const dbId of resolvedDbIds) {
      if (items.length >= maxItems) break;
      try {
        const dbMeta = await notionRequest(cleanToken, `/databases/${toDashedUuid(dbId)}`);
        pushUniqueItem(dbMeta);

        let cursor = undefined;
        while (items.length < maxItems) {
          const payload = { page_size: Math.min(100, maxItems - items.length) };
          if (cursor) payload.start_cursor = cursor;
          const res = await notionRequest(cleanToken, `/databases/${toDashedUuid(dbId)}/query`, {
            method: 'POST',
            body: payload,
          });
          for (const page of res.results || []) {
            pushUniqueItem(page);
            if (items.length >= maxItems) break;
          }
          if (!res.has_more || !res.next_cursor) break;
          cursor = res.next_cursor;
        }
        succeededCount++;
      } catch (err) {
        if (resolvedDbIds.length === 1) {
          throw err;
        }
        if (!firstError) firstError = err;
        warnings.push(`数据库 ${dbId} 读取失败：${err.message}`);
      }
    }

    if (succeededCount === 0 && firstError) {
      throw firstError;
    }
  } else {
    // Full authorized workspace search mode
    let cursor = undefined;
    while (items.length < maxItems) {
      const payload = {
        page_size: Math.min(100, maxItems - items.length),
        sort: { direction: 'descending', timestamp: 'last_edited_time' },
      };
      if (cursor) payload.start_cursor = cursor;
      const res = await notionRequest(cleanToken, '/search', {
        method: 'POST',
        body: payload,
      });
      for (const obj of res.results || []) {
        pushUniqueItem(obj);
        if (items.length >= maxItems) break;
      }
      if (!res.has_more || !res.next_cursor) break;
      cursor = res.next_cursor;
    }
  }

  // Find external relation targets not yet fetched (respecting relationWhitelist)
  const whitelistSet =
    normalizedMapping.relationWhitelist.length > 0
      ? new Set(normalizedMapping.relationWhitelist)
      : null;

  const missingTargetIds = [];
  const missingSet = new Set();
  for (const item of items) {
    const { relations } = extractPropertySummary(item.properties);
    for (const rel of relations) {
      if (whitelistSet && !whitelistSet.has(rel.property)) continue;
      if (rel.targetId && !seenItemIds.has(rel.targetId) && !missingSet.has(rel.targetId)) {
        missingSet.add(rel.targetId);
        missingTargetIds.push(rel.targetId);
        if (missingTargetIds.length >= 25) break;
      }
    }
    if (missingTargetIds.length >= 25) break;
  }

  const externalItems = [];
  if (missingTargetIds.length > 0) {
    await runWithConcurrency(missingTargetIds, 3, async (targetId) => {
      try {
        const page = await notionRequest(cleanToken, `/pages/${toDashedUuid(targetId)}`);
        if (!page || page.archived || page.in_trash) return;
        externalItems.push(page);
      } catch {
        // Ignore pages the integration does not have access to
      }
    });
  }

  // Optional deep scan of page body blocks for @mentions & link_to_page
  const mentionEdges = [];
  let mentionScannedCount = 0;
  if (includeMentions) {
    const pageIds = [];
    const seenPages = new Set();
    for (const obj of [...items, ...externalItems]) {
      if (!obj || obj.object === 'database' || obj.archived || obj.in_trash) continue;
      const id = normalizeId(obj.id);
      if (id && !seenPages.has(id)) {
        seenPages.add(id);
        pageIds.push(id);
      }
      if (pageIds.length >= maxMentionScans) break;
    }

    await runWithConcurrency(pageIds, 3, async (pageId) => {
      try {
        const res = await notionRequest(
          cleanToken,
          `/blocks/${toDashedUuid(pageId)}/children?page_size=100`
        );
        mentionScannedCount++;
        const mentions = collectMentionsFromBlocks(res.results || []);
        for (const targetId of mentions) {
          mentionEdges.push({ source: pageId, target: targetId, label: '提及' });
        }
      } catch {
        // Ignore inaccessible block trees
      }
    });
  }

  return buildGraphFromItems(items, {
    mapping: normalizedMapping,
    externalItems,
    mentionEdges,
    includeMentions,
    mentionScannedCount,
    databaseIds: resolvedDbIds,
    warnings,
  });
}

module.exports = {
  fetchNotionGraph,
  buildGraphFromItems,
  blocksToMarkdown,
  enrichGraphWithNotionMarkdown,
  richTextToMarkdown,
  extractNotionId,
  extractNotionIds,
  normalizeId,
  normalizeMapping,
  PALETTE,
};
