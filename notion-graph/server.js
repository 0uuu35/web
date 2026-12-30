const http = require('http');
const fs = require('fs');
const path = require('path');
const { URL } = require('url');
const { fetchNotionGraph, enrichGraphWithNotionMarkdown } = require('./lib/notion-service');
const {
  scanMarkdownDirectory,
  generateMarkdownFilesFromGraph,
  createZipBuffer,
  writeMarkdownFilesToDirectory,
  sanitizeFilename,
} = require('./lib/markdown-service');

const PORT = Number(process.env.PORT) || 3789;
const PUBLIC_DIR = path.join(__dirname, 'public');
const DATA_DIR = path.join(__dirname, 'data');
const DIY_PROFILE_PATH = path.join(DATA_DIR, 'diy-profile.json');
const MAX_GRAPH_BODY_BYTES = 2 * 1024 * 1024;
const MAX_DIY_PROFILE_BYTES = 5 * 1024 * 1024;
const MAX_EXPORT_BODY_BYTES = 10 * 1024 * 1024;

const MIME_TYPES = {
  '.html': 'text/html; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.js': 'application/javascript; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.ico': 'image/x-icon',
  '.md': 'text/markdown; charset=utf-8',
};

function sendJson(res, statusCode, payload) {
  res.writeHead(statusCode, {
    'Content-Type': 'application/json; charset=utf-8',
    'Access-Control-Allow-Origin': '*',
    'Access-Control-Allow-Methods': 'GET, POST, OPTIONS',
    'Access-Control-Allow-Headers': 'Content-Type, Authorization, X-Notion-Token',
  });
  res.end(JSON.stringify(payload));
}

function readBody(req, maxBytes = MAX_GRAPH_BODY_BYTES) {
  return new Promise((resolve, reject) => {
    const chunks = [];
    let totalBytes = 0;
    let settled = false;

    const fail = (message, status, code) => {
      if (settled) return;
      settled = true;
      const err = new Error(message);
      err.status = status;
      err.code = code;
      reject(err);
    };

    req.on('data', (chunk) => {
      if (settled) return;
      totalBytes += chunk.length;
      if (totalBytes > maxBytes) {
        fail(`请求体过大（上限 ${Math.round(maxBytes / (1024 * 1024))}MB）`, 413, 'PAYLOAD_TOO_LARGE');
        req.resume();
        return;
      }
      chunks.push(chunk);
    });

    req.on('end', () => {
      if (settled) return;
      settled = true;
      if (chunks.length === 0) return resolve({});
      const raw = Buffer.concat(chunks).toString('utf8').trim();
      if (!raw) return resolve({});
      try {
        resolve(JSON.parse(raw));
      } catch {
        const err = new Error('请求数据格式错误（需要 JSON）');
        err.status = 400;
        err.code = 'INVALID_JSON';
        reject(err);
      }
    });

    req.on('error', (err) => {
      if (settled) return;
      settled = true;
      reject(err);
    });
  });
}

function parseOptionalJson(raw) {
  if (!raw || typeof raw !== 'string') return undefined;
  try {
    return JSON.parse(raw);
  } catch {
    return undefined;
  }
}

function serveStatic(reqPath, res) {
  const safePath = reqPath === '/' ? '/index.html' : reqPath;
  const fullPath = path.resolve(PUBLIC_DIR, `.${safePath}`);

  if (!fullPath.startsWith(PUBLIC_DIR)) {
    res.writeHead(403);
    res.end('Forbidden');
    return;
  }

  fs.readFile(fullPath, (err, content) => {
    if (err) {
      if (err.code === 'ENOENT') {
        res.writeHead(404, { 'Content-Type': 'text/plain; charset=utf-8' });
        res.end('404 Not Found');
      } else {
        res.writeHead(500, { 'Content-Type': 'text/plain; charset=utf-8' });
        res.end('Internal Server Error');
      }
      return;
    }

    const ext = path.extname(fullPath).toLowerCase();
    res.writeHead(200, {
      'Content-Type': MIME_TYPES[ext] || 'application/octet-stream',
      'Cache-Control': 'no-cache',
    });
    res.end(content);
  });
}

function createServer({ profilePath = DIY_PROFILE_PATH } = {}) {
  return http.createServer(async (req, res) => {
    const parsedUrl = new URL(req.url, `http://localhost:${PORT}`);
    const pathname = parsedUrl.pathname;

    if (req.method === 'OPTIONS') {
      res.writeHead(204, {
        'Access-Control-Allow-Origin': '*',
        'Access-Control-Allow-Methods': 'GET, POST, OPTIONS',
        'Access-Control-Allow-Headers': 'Content-Type, Authorization, X-Notion-Token',
      });
      res.end();
      return;
    }

    if (pathname === '/api/health') {
      sendJson(res, 200, {
        ok: true,
        mode: 'local-server',
        supportsDiyProfile: true,
        supportsLocalMarkdown: true,
        hasEnvToken: Boolean(process.env.NOTION_TOKEN),
        hasEnvDatabaseId: Boolean(process.env.NOTION_DATABASE_ID),
      });
      return;
    }

    if (pathname === '/api/diy-profile') {
      if (req.method === 'GET') {
        try {
          const raw = await fs.promises.readFile(profilePath, 'utf8');
          const profile = JSON.parse(raw);
          sendJson(res, 200, { ok: true, exists: true, profile });
        } catch (err) {
          if (err.code === 'ENOENT') {
            sendJson(res, 200, { ok: true, exists: false, profile: null });
          } else {
            sendJson(res, 200, {
              ok: true,
              exists: false,
              profile: null,
              warning: '本地 DIY 配置文件读取失败，已回退默认设置。',
            });
          }
        }
        return;
      }

      if (req.method === 'POST') {
        try {
          const body = await readBody(req, MAX_DIY_PROFILE_BYTES);
          const profile =
            body &&
            typeof body === 'object' &&
            !Array.isArray(body) &&
            body.profile &&
            typeof body.profile === 'object' &&
            !Array.isArray(body.profile) &&
            Object.keys(body).length === 1
              ? body.profile
              : body;

          if (!profile || typeof profile !== 'object' || Array.isArray(profile)) {
            sendJson(res, 400, {
              error: 'DIY 配置必须为 JSON 对象',
              code: 'INVALID_PROFILE',
            });
            return;
          }

          await fs.promises.mkdir(path.dirname(profilePath), { recursive: true });
          await fs.promises.writeFile(profilePath, JSON.stringify(profile, null, 2), 'utf8');
          sendJson(res, 200, {
            ok: true,
            savedAt: new Date().toISOString(),
            profile,
          });
        } catch (err) {
          sendJson(res, err.status || 500, {
            error: err.message || '保存 DIY 配置失败',
            code: err.code || 'PROFILE_SAVE_ERROR',
          });
        }
        return;
      }

      sendJson(res, 405, { error: 'Method Not Allowed', code: 'METHOD_NOT_ALLOWED' });
      return;
    }

    if (pathname === '/api/notion-graph') {
      try {
        let body = {};
        if (req.method === 'POST') {
          body = await readBody(req, MAX_GRAPH_BODY_BYTES);
        }

        const queryDbId = parsedUrl.searchParams.get('databaseId');
        const queryDbIds = parsedUrl.searchParams.get('databaseIds');
        const hasExplicitDb =
          body.databaseIds !== undefined ||
          body.databaseId !== undefined ||
          queryDbIds !== null ||
          queryDbId !== null;

        const token =
          body.token ||
          req.headers['x-notion-token'] ||
          process.env.NOTION_TOKEN ||
          '';
        const databaseId = hasExplicitDb
          ? (body.databaseId ?? queryDbId ?? '')
          : (process.env.NOTION_DATABASE_ID ?? '');
        const databaseIds = hasExplicitDb
          ? (body.databaseIds ?? queryDbIds ?? '')
          : '';
        const includeMentions =
          body.includeMentions !== undefined
            ? Boolean(body.includeMentions)
            : parsedUrl.searchParams.get('mentions') === '1';
        const mapping =
          body.mapping !== undefined
            ? body.mapping
            : parseOptionalJson(parsedUrl.searchParams.get('mapping'));

        const graph = await fetchNotionGraph({
          token,
          databaseId,
          databaseIds,
          includeMentions,
          mapping,
        });

        sendJson(res, 200, graph);
      } catch (err) {
        sendJson(res, err.status || 500, {
          error: err.message || '同步 Notion 数据时发生未知错误',
          code: err.code || 'INTERNAL_ERROR',
        });
      }
      return;
    }

    if (pathname === '/api/markdown-graph') {
      if (req.method !== 'POST') {
        sendJson(res, 405, { error: 'Method Not Allowed', code: 'METHOD_NOT_ALLOWED' });
        return;
      }

      try {
        const body = await readBody(req, MAX_GRAPH_BODY_BYTES);
        const dirPath = typeof body.dirPath === 'string' ? body.dirPath : '';
        const scanOptions = {};

        if (typeof body.vaultName === 'string' && body.vaultName.trim()) {
          scanOptions.vaultName = body.vaultName.trim();
        }
        if (body.includeFolderNodes !== undefined) {
          scanOptions.includeFolderNodes = Boolean(body.includeFolderNodes);
        }
        if (body.includeGhostNodes !== undefined) {
          scanOptions.includeGhostNodes = Boolean(body.includeGhostNodes);
        }
        if (body.parseFrontmatterRelations !== undefined) {
          scanOptions.parseFrontmatterRelations = Boolean(body.parseFrontmatterRelations);
        }

        const graph = scanMarkdownDirectory(dirPath, scanOptions);
        sendJson(res, 200, graph);
      } catch (err) {
        sendJson(res, err.status || 500, {
          error: err.message || '读取本地 Markdown / Obsidian 文件夹失败',
          code: err.code || 'MARKDOWN_SCAN_ERROR',
        });
      }
      return;
    }

    if (pathname === '/api/export-markdown') {
      if (req.method !== 'POST') {
        sendJson(res, 405, { error: 'Method Not Allowed', code: 'METHOD_NOT_ALLOWED' });
        return;
      }

      try {
        const body = await readBody(req, MAX_EXPORT_BODY_BYTES);
        const graph = body && typeof body.graph === 'object' && body.graph ? body.graph : null;

        if (!graph || !Array.isArray(graph.nodes)) {
          sendJson(res, 400, {
            error: '请提供有效的图谱数据（缺少 graph.nodes）',
            code: 'INVALID_GRAPH',
          });
          return;
        }

        const format = body.format === 'markdown' ? 'markdown' : 'obsidian';
        const includeNotionBody = Boolean(body.includeNotionBody);
        const effectiveToken =
          (typeof body.notionToken === 'string' && body.notionToken.trim()) ||
          (typeof req.headers['x-notion-token'] === 'string' && req.headers['x-notion-token'].trim()) ||
          process.env.NOTION_TOKEN ||
          '';

        if (
          includeNotionBody &&
          effectiveToken &&
          (graph.meta?.source === 'notion' || graph.source === 'notion')
        ) {
          await enrichGraphWithNotionMarkdown(graph, {
            token: effectiveToken,
            format,
          });
        }

        const workspaceTitle =
          (typeof body.workspaceTitle === 'string' && body.workspaceTitle.trim()) ||
          (typeof graph.title === 'string' && graph.title.trim()) ||
          (typeof graph.meta?.vaultName === 'string' && graph.meta.vaultName.trim()) ||
          '我的关系网';

        const files = generateMarkdownFilesFromGraph(graph, {
          format,
          workspaceTitle,
          includeReadme: body.includeReadme !== undefined ? Boolean(body.includeReadme) : true,
          includeMermaid: body.includeMermaid !== undefined ? Boolean(body.includeMermaid) : true,
        });

        const targetDir = typeof body.targetDir === 'string' ? body.targetDir.trim() : '';
        if (targetDir) {
          const written = writeMarkdownFilesToDirectory(targetDir, files);
          sendJson(res, 200, {
            ok: true,
            mode: 'directory',
            format,
            fileCount: written.fileCount,
            targetDir: written.targetDir,
            markdownEnrichedCount: Number(graph.meta?.markdownEnrichedCount) || 0,
          });
          return;
        }

        const zipBuffer = createZipBuffer(files);
        const safeBase = sanitizeFilename(workspaceTitle, 'constellation-graph');
        const suffix = format === 'markdown' ? 'markdown' : 'obsidian-vault';
        const zipFilename = `${safeBase}-${suffix}.zip`;
        const asciiBase =
          safeBase
            .replace(/[^\x20-\x7E]/g, '')
            .replace(/["\\;]/g, '')
            .trim() || 'constellation-graph';
        const asciiFilename = `${asciiBase}-${suffix}.zip`;
        const encodedFilename = encodeURIComponent(zipFilename);

        res.writeHead(200, {
          'Content-Type': 'application/zip',
          'Content-Length': zipBuffer.length,
          'Content-Disposition': `attachment; filename="${asciiFilename}"; filename*=UTF-8''${encodedFilename}`,
          'Access-Control-Allow-Origin': '*',
          'Access-Control-Allow-Methods': 'GET, POST, OPTIONS',
          'Access-Control-Allow-Headers': 'Content-Type, Authorization, X-Notion-Token',
          'Access-Control-Expose-Headers':
            'Content-Disposition, X-Export-File-Count, X-Markdown-Enriched-Count',
          'X-Export-File-Count': String(files.length),
          'X-Markdown-Enriched-Count': String(Number(graph.meta?.markdownEnrichedCount) || 0),
        });
        res.end(zipBuffer);
      } catch (err) {
        sendJson(res, err.status || 500, {
          error: err.message || '导出 Markdown / Obsidian 失败',
          code: err.code || 'MARKDOWN_EXPORT_ERROR',
        });
      }
      return;
    }

    serveStatic(pathname, res);
  });
}

if (require.main === module) {
  const server = createServer();
  server.listen(PORT, '127.0.0.1', () => {
    console.log('');
    console.log('  ✨ Notion 关系网 · Constellation Graph 已启动！');
    console.log(`  ➜  本地访问地址: http://localhost:${PORT}`);
    console.log('  ➜  按 Ctrl+C 可关闭服务');
    console.log('');
  });
}

module.exports = {
  createServer,
  DIY_PROFILE_PATH,
  MAX_DIY_PROFILE_BYTES,
};
