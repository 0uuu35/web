/**
 * Node.js Markdown / Obsidian Vault Service (Zero external dependencies)
 * Shares parsing, Markdown export, and PKZIP builder logic with `public/markdown-io.js`.
 */

const fs = require('fs');
const path = require('path');
const {
  PALETTE,
  VALID_SHAPES,
  parseYamlFrontmatter,
  parseMarkdownFiles,
  generateMarkdownFilesFromGraph,
  createZipUint8Array,
  sanitizeFilename,
  crc32,
} = require('../public/markdown-io');

const IGNORED_DIRS = new Set(['.git', '.obsidian', 'node_modules', '.trash', '.Trash', '__MACOSX']);
const MARKDOWN_EXT_RE = /\.(md|markdown)$/i;
const IMAGE_MIME_BY_EXT = {
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.gif': 'image/gif',
  '.webp': 'image/webp',
  '.svg': 'image/svg+xml',
  '.bmp': 'image/bmp',
  '.ico': 'image/x-icon',
  '.avif': 'image/avif',
};

const DEFAULT_MAX_FILES = 1000;
const DEFAULT_MAX_FILE_BYTES = 2 * 1024 * 1024; // 2MB
const MAX_LOCAL_IMAGE_BYTES = 800 * 1024; // 800KB
const MAX_CACHED_IMAGES = 60;

function stripWrappingQuotes(rawPath) {
  if (typeof rawPath !== 'string') return '';
  const trimmed = rawPath.trim();
  if (
    (trimmed.startsWith('"') && trimmed.endsWith('"')) ||
    (trimmed.startsWith("'") && trimmed.endsWith("'"))
  ) {
    return trimmed.slice(1, -1).trim();
  }
  return trimmed;
}

function makeServiceError(message, status, code) {
  const err = new Error(message);
  err.status = status;
  err.code = code;
  return err;
}

function normalizeLookupKey(p) {
  return String(p || '')
    .replace(/\\/g, '/')
    .replace(/^\/+/, '')
    .trim()
    .toLowerCase();
}

/**
 * Recursively scans a local Obsidian Vault or Markdown folder on disk
 * and parses it into the unified `{ meta, nodes, edges }` Graph JSON format.
 */
function scanMarkdownDirectory(dirPath, options = {}) {
  const cleanDir = stripWrappingQuotes(dirPath);
  if (!cleanDir) {
    throw makeServiceError('请先输入本地 Obsidian 仓库或 Markdown 文件夹路径。', 400, 'MISSING_DIR_PATH');
  }

  const resolvedDir = path.resolve(cleanDir);
  if (!fs.existsSync(resolvedDir)) {
    throw makeServiceError(
      `找不到指定的文件夹，请检查路径是否正确：${resolvedDir}`,
      404,
      'DIR_NOT_FOUND'
    );
  }

  let rootStat;
  try {
    rootStat = fs.statSync(resolvedDir);
  } catch (err) {
    throw makeServiceError(`无法读取该文件夹：${err.message}`, 400, 'DIR_UNREADABLE');
  }

  if (!rootStat.isDirectory()) {
    throw makeServiceError(
      '指定的路径不是文件夹，请选择包含 Markdown 笔记的目录。',
      400,
      'NOT_A_DIRECTORY'
    );
  }

  const maxFiles = Math.max(1, Math.min(Number(options.maxFiles) || DEFAULT_MAX_FILES, 5000));
  const maxFileBytes = Math.max(1024, Number(options.maxFileBytes) || DEFAULT_MAX_FILE_BYTES);

  // Auto-detect Obsidian vault via `.obsidian/` directory
  let hasObsidianDir = false;
  try {
    const obPath = path.join(resolvedDir, '.obsidian');
    hasObsidianDir = fs.existsSync(obPath) && fs.statSync(obPath).isDirectory();
  } catch {
    hasObsidianDir = false;
  }

  const fileEntries = [];
  const imagePathMap = new Map(); // normalized key (relPath or basename) -> { absPath, mime }
  const warnings = [];
  const visitedRealDirs = new Set();
  let hitFileLimit = false;
  let skippedOversizedCount = 0;

  try {
    visitedRealDirs.add(fs.realpathSync(resolvedDir));
  } catch {
    visitedRealDirs.add(resolvedDir);
  }

  function walk(currentAbsDir, currentRelPosix) {
    let dirents;
    try {
      dirents = fs.readdirSync(currentAbsDir, { withFileTypes: true });
    } catch {
      return;
    }

    // Sort deterministically so results & PALETTE group colors stay stable across platforms
    dirents.sort((a, b) => a.name.localeCompare(b.name));

    for (const dirent of dirents) {
      const name = dirent.name;
      if (!name) continue;
      if (IGNORED_DIRS.has(name)) continue;

      const absPath = path.join(currentAbsDir, name);
      const relPosix = currentRelPosix ? `${currentRelPosix}/${name}` : name;

      let stat;
      try {
        stat = fs.statSync(absPath);
      } catch {
        continue;
      }

      if (stat.isDirectory()) {
        if (name.startsWith('.')) continue; // skip hidden dot-directories
        let realSub = absPath;
        try {
          realSub = fs.realpathSync(absPath);
        } catch {
          continue;
        }
        if (visitedRealDirs.has(realSub)) continue;
        visitedRealDirs.add(realSub);
        walk(absPath, relPosix);
        continue;
      }

      if (!stat.isFile()) continue;

      if (MARKDOWN_EXT_RE.test(name)) {
        if (fileEntries.length >= maxFiles) {
          hitFileLimit = true;
          continue;
        }
        if (stat.size > maxFileBytes) {
          skippedOversizedCount++;
          continue;
        }
        try {
          const content = fs.readFileSync(absPath, 'utf8');
          fileEntries.push({
            path: relPosix,
            content,
            lastEdited: stat.mtime ? stat.mtime.toISOString() : '',
            createdTime: stat.birthtime ? stat.birthtime.toISOString() : '',
          });
        } catch {
          // Skip unreadable file cleanly
        }
      } else {
        const ext = path.extname(name).toLowerCase();
        const mime = IMAGE_MIME_BY_EXT[ext];
        if (mime && stat.size <= MAX_LOCAL_IMAGE_BYTES && imagePathMap.size < 600) {
          const relKey = normalizeLookupKey(relPosix);
          const baseKey = normalizeLookupKey(name);
          const entry = { absPath, mime };
          imagePathMap.set(relKey, entry);
          if (!imagePathMap.has(baseKey)) {
            imagePathMap.set(baseKey, entry);
          }
        }
      }
    }
  }

  walk(resolvedDir, '');

  if (hitFileLimit) {
    warnings.push(`笔记数量超过上限（${maxFiles} 篇），已读取前 ${maxFiles} 篇笔记。`);
  }
  if (skippedOversizedCount > 0) {
    warnings.push(`已跳过 ${skippedOversizedCount} 个超过 ${Math.round(maxFileBytes / (1024 * 1024))}MB 的超大 Markdown 文件。`);
  }

  // Lazy image data-URL resolver (reads local image from disk ONLY when referenced by a note)
  const imageDataCache = new Map();
  const resolveImage = (decodedRef, currentDir) => {
    if (!decodedRef || imagePathMap.size === 0) return '';
    const candidates = [];
    if (currentDir) {
      const combined = path.posix.normalize(`${currentDir}/${decodedRef.replace(/\\/g, '/')}`);
      if (!combined.startsWith('..')) {
        candidates.push(normalizeLookupKey(combined));
      }
    }
    candidates.push(normalizeLookupKey(decodedRef));
    candidates.push(normalizeLookupKey(path.posix.basename(decodedRef.replace(/\\/g, '/'))));

    for (const key of candidates) {
      const hit = imagePathMap.get(key);
      if (!hit) continue;
      if (imageDataCache.has(hit.absPath)) {
        return imageDataCache.get(hit.absPath);
      }
      if (imageDataCache.size >= MAX_CACHED_IMAGES) {
        return '';
      }
      try {
        const buf = fs.readFileSync(hit.absPath);
        if (buf.length > MAX_LOCAL_IMAGE_BYTES) return '';
        const dataUrl = `data:${hit.mime};base64,${buf.toString('base64')}`;
        imageDataCache.set(hit.absPath, dataUrl);
        return dataUrl;
      } catch {
        return '';
      }
    }
    return '';
  };

  const defaultVaultName = path.basename(resolvedDir) || '我的笔记库';
  const vaultName =
    typeof options.vaultName === 'string' && options.vaultName.trim()
      ? options.vaultName.trim()
      : defaultVaultName;

  const explicitSource =
    options.source === 'obsidian' || options.source === 'markdown'
      ? options.source
      : hasObsidianDir
        ? 'obsidian'
        : 'markdown';

  const result = parseMarkdownFiles(fileEntries, {
    ...options,
    vaultName,
    source: explicitSource,
    hasObsidianConfig: hasObsidianDir,
    warnings,
    resolveImage,
  });

  result.meta.dirPath = resolvedDir;
  result.meta.hasObsidianConfig = hasObsidianDir;

  return result;
}

/**
 * Packs `{ path, content }[]` into a Node.js `Buffer` containing a valid PKZIP archive
 * (Store method + real CRC32 + UTF-8 filename bit 11 `0x0800`).
 */
function createZipBuffer(files, options = {}) {
  const u8 = createZipUint8Array(files, options);
  return Buffer.from(u8.buffer, u8.byteOffset, u8.byteLength);
}

/**
 * Safely writes exported Markdown files `{ path, content }[]` into `targetDir`,
 * preventing any path traversal (`..`, absolute paths, drive letters, null bytes).
 */
function writeMarkdownFilesToDirectory(targetDir, files) {
  const cleanDir = stripWrappingQuotes(targetDir);
  if (!cleanDir) {
    throw makeServiceError('请先输入要导出的本地目标文件夹路径。', 400, 'MISSING_TARGET_DIR');
  }

  if (!Array.isArray(files)) {
    throw makeServiceError('导出文件列表格式错误。', 400, 'INVALID_FILES');
  }

  const rootDir = path.resolve(cleanDir);
  if (fs.existsSync(rootDir) && !fs.statSync(rootDir).isDirectory()) {
    throw makeServiceError('目标路径已存在且不是文件夹，请更换导出路径。', 400, 'TARGET_NOT_DIRECTORY');
  }

  // Validate every entry BEFORE writing anything to disk
  const writePlan = [];
  for (const item of files) {
    if (!item || typeof item.path !== 'string') {
      throw makeServiceError('导出文件项缺少有效路径。', 400, 'INVALID_FILE_PATH');
    }
    const rawRel = item.path.trim();
    if (!rawRel || rawRel.includes('\0')) {
      throw makeServiceError('检测到非法文件路径，已拒绝写入。', 400, 'PATH_TRAVERSAL');
    }
    if (
      path.isAbsolute(rawRel) ||
      rawRel.startsWith('/') ||
      rawRel.startsWith('\\') ||
      /^[a-zA-Z]:/.test(rawRel)
    ) {
      throw makeServiceError(`检测到不安全的绝对路径「${rawRel}」，已拒绝写入。`, 400, 'PATH_TRAVERSAL');
    }

    const segments = rawRel.replace(/\\/g, '/').split('/');
    if (segments.some((seg) => seg === '..')) {
      throw makeServiceError(`检测到路径越界「${rawRel}」，已拒绝写入。`, 400, 'PATH_TRAVERSAL');
    }

    const destPath = path.resolve(rootDir, ...segments.filter(Boolean));
    const relCheck = path.relative(rootDir, destPath);
    if (!relCheck || relCheck.startsWith('..') || path.isAbsolute(relCheck)) {
      throw makeServiceError(`检测到路径越界「${rawRel}」，已拒绝写入。`, 400, 'PATH_TRAVERSAL');
    }

    writePlan.push({
      relPath: segments.filter(Boolean).join('/'),
      destPath,
      content: item.content,
    });
  }

  fs.mkdirSync(rootDir, { recursive: true });

  const writtenFiles = [];
  for (const entry of writePlan) {
    fs.mkdirSync(path.dirname(entry.destPath), { recursive: true });
    if (entry.content instanceof Uint8Array || Buffer.isBuffer(entry.content)) {
      fs.writeFileSync(entry.destPath, entry.content);
    } else {
      fs.writeFileSync(entry.destPath, String(entry.content == null ? '' : entry.content), 'utf8');
    }
    writtenFiles.push(entry.relPath);
  }

  return {
    targetDir: rootDir,
    fileCount: writtenFiles.length,
    files: writtenFiles,
  };
}

module.exports = {
  PALETTE,
  VALID_SHAPES,
  scanMarkdownDirectory,
  parseMarkdownFiles,
  parseYamlFrontmatter,
  generateMarkdownFilesFromGraph,
  createZipUint8Array,
  createZipBuffer,
  writeMarkdownFilesToDirectory,
  sanitizeFilename,
  crc32,
};
