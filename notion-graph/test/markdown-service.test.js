const assert = require('assert');
const fs = require('fs');
const os = require('os');
const path = require('path');

const {
  PALETTE,
  scanMarkdownDirectory,
  parseMarkdownFiles,
  parseYamlFrontmatter,
  generateMarkdownFilesFromGraph,
  createZipUint8Array,
  createZipBuffer,
  writeMarkdownFilesToDirectory,
  sanitizeFilename,
  crc32,
} = require('../lib/markdown-service');

const browserEngine = require('../public/markdown-io');

const tests = [];
function test(name, fn) {
  tests.push({ name, fn });
}

function makeTempDir(prefix = 'md-service-test-') {
  return fs.mkdtempSync(path.join(os.tmpdir(), prefix));
}

function cleanupDir(dir) {
  try {
    fs.rmSync(dir, { recursive: true, force: true });
  } catch {
    // ignore cleanup errors on Windows
  }
}

/**
 * Minimal independent PKZIP parser to verify local headers, central directory,
 * EOCD, UTF-8 flag (0x0800), CRC-32 checksums, and exact file payloads.
 */
function inspectZipBuffer(buf) {
  assert.ok(Buffer.isBuffer(buf), 'ZIP output must be a Buffer');
  assert.ok(buf.length >= 22, 'ZIP buffer too short for EOCD');

  // Locate EOCD at end (no zip comment -> exact last 22 bytes)
  const eocdOffset = buf.length - 22;
  assert.strictEqual(buf.readUInt32LE(eocdOffset), 0x06054b50, 'Missing PK\\x05\\x06 EOCD signature');
  const entryCount = buf.readUInt16LE(eocdOffset + 10);
  const centralDirSize = buf.readUInt32LE(eocdOffset + 12);
  const centralDirOffset = buf.readUInt32LE(eocdOffset + 16);
  assert.strictEqual(centralDirOffset + centralDirSize, eocdOffset, 'Central directory size/offset mismatch');

  const files = [];
  let cdCursor = centralDirOffset;

  for (let i = 0; i < entryCount; i++) {
    assert.strictEqual(buf.readUInt32LE(cdCursor), 0x02014b50, `Missing PK\\x01\\x02 at entry ${i}`);
    const cdFlags = buf.readUInt16LE(cdCursor + 8);
    const cdMethod = buf.readUInt16LE(cdCursor + 10);
    const cdCrc = buf.readUInt32LE(cdCursor + 16);
    const cdCompSize = buf.readUInt32LE(cdCursor + 20);
    const cdUncompSize = buf.readUInt32LE(cdCursor + 24);
    const cdNameLen = buf.readUInt16LE(cdCursor + 28);
    const cdExtraLen = buf.readUInt16LE(cdCursor + 30);
    const cdCommentLen = buf.readUInt16LE(cdCursor + 32);
    const localOffset = buf.readUInt32LE(cdCursor + 42);
    const cdName = buf.slice(cdCursor + 46, cdCursor + 46 + cdNameLen).toString('utf8');

    assert.strictEqual(cdFlags & 0x0800, 0x0800, `UTF-8 flag 0x0800 must be set on central header: ${cdName}`);
    assert.strictEqual(cdMethod, 0, 'Store method must be 0');
    assert.strictEqual(cdCompSize, cdUncompSize, 'Store compressed and uncompressed size must match');

    // Verify corresponding local file header
    assert.strictEqual(buf.readUInt32LE(localOffset), 0x04034b50, `Missing PK\\x03\\x04 at local header for ${cdName}`);
    const lhFlags = buf.readUInt16LE(localOffset + 6);
    const lhMethod = buf.readUInt16LE(localOffset + 8);
    const lhCrc = buf.readUInt32LE(localOffset + 14);
    const lhCompSize = buf.readUInt32LE(localOffset + 18);
    const lhNameLen = buf.readUInt16LE(localOffset + 26);
    const lhExtraLen = buf.readUInt16LE(localOffset + 28);
    const lhName = buf.slice(localOffset + 30, localOffset + 30 + lhNameLen).toString('utf8');

    assert.strictEqual(lhFlags & 0x0800, 0x0800, `UTF-8 flag 0x0800 must be set on local header: ${lhName}`);
    assert.strictEqual(lhMethod, 0);
    assert.strictEqual(lhName, cdName, 'Local and central filenames must match');
    assert.strictEqual(lhCrc, cdCrc, 'Local and central CRC32 must match');
    assert.strictEqual(lhCompSize, cdCompSize);

    const dataStart = localOffset + 30 + lhNameLen + lhExtraLen;
    const dataBuf = buf.slice(dataStart, dataStart + lhCompSize);
    assert.strictEqual(crc32(dataBuf), lhCrc, `CRC32 verification failed for ${cdName}`);

    files.push({
      path: cdName,
      content: dataBuf.toString('utf8'),
      crc: lhCrc,
      size: lhCompSize,
    });

    cdCursor += 46 + cdNameLen + cdExtraLen + cdCommentLen;
  }

  assert.strictEqual(cdCursor, eocdOffset, 'Central directory cursor should reach EOCD exactly');
  return { entryCount, files };
}

// ============================================================================
// 1. YAML Frontmatter Parsing Tests
// ============================================================================
test('parseYamlFrontmatter parses rich Obsidian properties, colors, arrays, and wikilinks', () => {
  const md = `\uFEFF---\r\n` +
    `title: "林知夏"\r\n` +
    `aliases: 阿夏, 夏夏\r\n` +
    `tags:\r\n` +
    `  - 主角\r\n` +
    `  - 人物/天文系\r\n` +
    `emoji: 🌸\r\n` +
    `color: #F48FB1\r\n` +
    `shape: heart\r\n` +
    `group: 主角团\r\n` +
    `avatar: avatar-lin.png\r\n` +
    `rating: 5 # 满分评价\r\n` +
    `url: https://example.com/lin\r\n` +
    `summary: >\r\n` +
    `  热爱天文与摄影的温柔主角\r\n` +
    `  总带着一台胶片相机\r\n` +
    `师徒: "[[顾清辞]]"\r\n` +
    `related: ["[[沈砚青]]", [[天文台#屋顶|观星台]]]\r\n` +
    `---\r\n` +
    `这是正文内容。`;

  const { frontmatter, body, hasFrontmatter } = parseYamlFrontmatter(md);
  assert.strictEqual(hasFrontmatter, true);
  assert.strictEqual(frontmatter.title, '林知夏');
  assert.strictEqual(frontmatter.aliases, '阿夏, 夏夏');
  assert.deepStrictEqual(frontmatter.tags, ['主角', '人物/天文系']);
  assert.strictEqual(frontmatter.emoji, '🌸');
  assert.strictEqual(frontmatter.color, '#F48FB1');
  assert.strictEqual(frontmatter.shape, 'heart');
  assert.strictEqual(frontmatter.group, '主角团');
  assert.strictEqual(frontmatter.avatar, 'avatar-lin.png');
  assert.strictEqual(frontmatter.rating, 5);
  assert.strictEqual(frontmatter.url, 'https://example.com/lin');
  assert.strictEqual(frontmatter.summary, '热爱天文与摄影的温柔主角 总带着一台胶片相机');
  assert.strictEqual(frontmatter['师徒'], '[[顾清辞]]');
  assert.deepStrictEqual(frontmatter.related, ['[[沈砚青]]', '[[天文台#屋顶|观星台]]']);
  assert.strictEqual(body.trim(), '这是正文内容。');
});

// ============================================================================
// 2. Obsidian Wikilinks, Aliases, Frontmatter Relations, Embeds & Ghost Nodes
// ============================================================================
test('parseMarkdownFiles resolves wikilinks, aliases, frontmatter relations, image embeds, and ghost nodes', () => {
  const fakeAvatarData = 'data:image/png;base64,iVBORw0KGgo=';
  const fakeCoverData = 'data:image/jpeg;base64,/9j/4AAQSkZJRg==';

  const entries = [
    {
      path: 'Characters/林知夏.md',
      content: [
        '---',
        'title: 林知夏',
        'aliases: [阿夏, 夏夏]',
        'tags: [主角, 星海社]',
        'emoji: 🌸',
        'color: #F48FB1',
        'shape: star',
        'avatar: lin.png',
        'rating: 5',
        '师徒: "[[顾清辞]]"',
        '挚友:',
        '  - "[[阿青]]"',
        '  - "[[未创建的神秘角色]]"',
        '---',
        '林知夏常在 [[Locations/天文台#露台|观星露台]] 拍照，也提到了 [[未创建的笔记]] 和 [[#本页小节]]。',
        '附件不应生成幽灵节点：[[指南.pdf]]。',
      ].join('\n'),
    },
    {
      path: 'Characters/沈砚青.md',
      content: [
        '---',
        'aliases: 阿青',
        'rating: 2',
        '---',
        '![[cover.jpg|240]]',
        '他和 [[阿夏]] 是老同学，常常交流 [[顾清辞|顾老师]] 的讲义。',
      ].join('\n'),
    },
    {
      path: 'Characters/顾清辞.md',
      content: [
        '---',
        'group: 导师组',
        'rating: 4',
        '---',
        '天文学教授，指导 [[林知夏]] 完成毕业课题。',
      ].join('\n'),
    },
    {
      path: 'Locations/天文台.md',
      content: '# 屋顶天文台\n可以俯瞰整座城市的星空。',
    },
  ];

  const graph = parseMarkdownFiles(entries, {
    vaultName: '星海故事库',
    includeGhostNodes: true,
    parseFrontmatterRelations: true,
    imageMap: {
      'lin.png': fakeAvatarData,
      'assets/cover.jpg': fakeCoverData,
      'cover.jpg': fakeCoverData,
    },
  });

  assert.strictEqual(graph.meta.source, 'obsidian');
  assert.strictEqual(graph.meta.vaultName, '星海故事库');
  assert.strictEqual(graph.meta.fileCount, 4);
  assert.strictEqual(graph.meta.ghostCount, 2, 'Should create exactly 2 ghost nodes (excluding #heading & .pdf)');
  assert.strictEqual(graph.nodes.length, 6);

  const lin = graph.nodes.find((n) => n.label === '林知夏');
  const shen = graph.nodes.find((n) => n.label === '沈砚青');
  const gu = graph.nodes.find((n) => n.label === '顾清辞');
  const obs = graph.nodes.find((n) => n.label === '天文台');
  const ghost1 = graph.nodes.find((n) => n.kind === 'ghost' && n.label === '未创建的笔记');
  const ghost2 = graph.nodes.find((n) => n.kind === 'ghost' && n.label === '未创建的神秘角色');

  assert.ok(lin && shen && gu && obs && ghost1 && ghost2);

  // Frontmatter overrides & avatar resolution
  assert.strictEqual(lin.emoji, '🌸');
  assert.strictEqual(lin.color, '#F48FB1');
  assert.strictEqual(lin.shape, 'star');
  assert.strictEqual(lin.avatar, fakeAvatarData);
  assert.strictEqual(lin.group, 'Characters');
  assert.strictEqual(gu.group, '导师组');
  assert.strictEqual(lin.sizeScale, 1.75);
  assert.strictEqual(shen.sizeScale, 0.75);
  assert.strictEqual(lin.filePath, 'Characters/林知夏.md');
  assert.strictEqual(
    lin.obsidianUrl,
    `obsidian://open?vault=${encodeURIComponent('星海故事库')}&file=${encodeURIComponent('Characters/林知夏')}`
  );
  assert.ok(lin.bodyPreview.includes('林知夏常在'));

  // ![[cover.jpg|240]] embed should NOT create a ghost node or edge, and should populate avatar
  assert.strictEqual(shen.avatar, fakeCoverData);
  assert.ok(!graph.nodes.some((n) => n.label.includes('cover.jpg')));

  // Ghost node schema check
  assert.strictEqual(ghost1.emoji, '👻');
  assert.strictEqual(ghost1.group, '待创建双链');

  // Frontmatter relation edges (with propertyName labels)
  const relMentor = graph.edges.find(
    (e) => e.source === lin.id && e.target === gu.id && e.type === 'relation' && e.label === '师徒'
  );
  const relFriend = graph.edges.find(
    (e) => e.source === lin.id && e.target === shen.id && e.type === 'relation' && e.label === '挚友'
  );
  const relGhost = graph.edges.find(
    (e) => e.source === lin.id && e.target === ghost2.id && e.type === 'relation' && e.label === '挚友'
  );
  assert.ok(relMentor, 'Frontmatter 师徒 relation should exist');
  assert.ok(relFriend, 'Frontmatter 挚友 alias resolution should match 沈砚青');
  assert.ok(relGhost, 'Frontmatter 挚友 ghost relation should exist');

  // Body wikilinks (path#heading|alias, alias target resolution, ghost)
  const wikiObs = graph.edges.find((e) => e.source === lin.id && e.target === obs.id && e.type === 'mention');
  assert.ok(wikiObs, '[[Locations/天文台#露台|观星露台]] should resolve to 天文台');
  assert.strictEqual(wikiObs.label, '观星露台');

  const wikiAliasBack = graph.edges.find((e) => e.source === shen.id && e.target === lin.id && e.type === 'mention');
  assert.ok(wikiAliasBack, '[[阿夏]] should resolve via alias to 林知夏');

  // Verify includeGhostNodes: false suppresses ghosts
  const noGhostGraph = parseMarkdownFiles(entries, { includeGhostNodes: false });
  assert.strictEqual(noGhostGraph.meta.ghostCount, 0);
  assert.strictEqual(noGhostGraph.nodes.length, 4);
});

// ============================================================================
// 3. Standard Markdown Relative Links & URL Decoding
// ============================================================================
test('parseMarkdownFiles resolves relative Markdown links (./, ../, %20, #sec) and ignores external URLs', () => {
  const entries = [
    {
      path: 'Docs/Intro.md',
      content: [
        '# 简介',
        '查看 [详细指南](./Deep%20Guide.md#part-2) 与 [项目路线](../Plan/Roadmap.md)。',
        '中文编码链接：[设计理念](../Plan/%E8%AE%BE%E8%AE%A1.md)。',
        '忽略外部链接：[官网](https://example.com/a.md)、[邮件](mailto:a@b.com)、[锚点](#简介)。',
      ].join('\n'),
    },
    {
      path: 'Docs/Deep Guide.md',
      content: '详细内容，返回 [简介](./Intro.md)。',
    },
    {
      path: 'Plan/Roadmap.md',
      content: '2026 年度计划。',
    },
    {
      path: 'Plan/设计.md',
      content: '极简审美。',
    },
  ];

  const graph = parseMarkdownFiles(entries, { vaultName: 'DocsFolder' });
  assert.strictEqual(graph.meta.source, 'markdown');
  assert.strictEqual(graph.nodes.length, 4);

  const intro = graph.nodes.find((n) => n.filePath === 'Docs/Intro.md');
  const guide = graph.nodes.find((n) => n.filePath === 'Docs/Deep Guide.md');
  const roadmap = graph.nodes.find((n) => n.filePath === 'Plan/Roadmap.md');
  const design = graph.nodes.find((n) => n.filePath === 'Plan/设计.md');

  assert.ok(intro && guide && roadmap && design);

  const eGuide = graph.edges.find((e) => e.source === intro.id && e.target === guide.id && e.type === 'mention');
  const eRoad = graph.edges.find((e) => e.source === intro.id && e.target === roadmap.id && e.type === 'mention');
  const eDesign = graph.edges.find((e) => e.source === intro.id && e.target === design.id && e.type === 'mention');
  const eBack = graph.edges.find((e) => e.source === guide.id && e.target === intro.id && e.type === 'mention');

  assert.ok(eGuide && eGuide.label === '详细指南');
  assert.ok(eRoad && eRoad.label === '项目路线');
  assert.ok(eDesign && eDesign.label === '设计理念');
  assert.ok(eBack, 'Backlink ./Intro.md should resolve');
  assert.strictEqual(graph.edges.length, 4, 'External links and anchors must not create edges');
});

// ============================================================================
// 4. Inline #tag Extraction Ignoring Code Fences, Inline Code, URLs & Hex Colors
// ============================================================================
test('parseMarkdownFiles extracts YAML & inline #tags while ignoring code fences, inline code, URLs, headings, and hex colors', () => {
  const entries = [
    {
      path: 'Notes/TagsTest.md',
      content: [
        '---',
        'tags: [方法论, "#知识管理"]',
        '---',
        '# 一级标题不算标签',
        '## 二级标题也不算',
        '正文包含 #卡片盒 与嵌套标签 #效率/工作流 以及英文 #pkm-2026。',
        '相关线索：#江湖往事、#秘闻/旧事；「#核心设定」以及 #标签A：#标签B。',
        '配色 #7C9CFF 和纯数字 #12345 不算标签。',
        'URL 锚点不算：https://example.com/docs#not-a-tag 还有 [链接](https://a.com#fake2)。',
        '行内代码不算：`#inline-code-tag` 和 ``#double-tick``。',
        '```js',
        '// 代码块中的注释 #code-fence-tag 不应该被提取',
        'const color = "#abcdef";',
        '```',
        '~~~python',
        '# python-comment-not-tag',
        '~~~',
        '代码块后的真实标签 #复盘/周报。',
      ].join('\n'),
    },
  ];

  const graph = parseMarkdownFiles(entries);
  assert.strictEqual(graph.nodes.length, 1);
  const tags = graph.nodes[0].tags;

  assert.ok(tags.includes('方法论'));
  assert.ok(tags.includes('知识管理'));
  assert.ok(tags.includes('卡片盒'));
  assert.ok(tags.includes('效率/工作流'));
  assert.ok(tags.includes('pkm-2026'));
  assert.ok(tags.includes('江湖往事'));
  assert.ok(tags.includes('秘闻/旧事'));
  assert.ok(tags.includes('核心设定'));
  assert.ok(tags.includes('标签A'));
  assert.ok(tags.includes('标签B'));
  assert.ok(tags.includes('复盘/周报'));

  assert.ok(!tags.includes('not-a-tag'), 'URL hash must be ignored');
  assert.ok(!tags.includes('fake2'), 'Markdown URL hash must be ignored');
  assert.ok(!tags.includes('inline-code-tag'), 'Inline code tag must be ignored');
  assert.ok(!tags.includes('double-tick'), 'Double backtick inline code tag must be ignored');
  assert.ok(!tags.includes('code-fence-tag'), 'Backtick fenced code tag must be ignored');
  assert.ok(!tags.includes('python-comment-not-tag'), 'Tilde fenced code tag must be ignored');
  assert.ok(!tags.includes('7C9CFF'), 'Hex color must be ignored');
  assert.ok(!tags.includes('12345'), 'Pure numeric hash must be ignored');
});

// ============================================================================
// 5. Folder Hierarchy Hub Nodes (`includeFolderNodes: true`)
// ============================================================================
test('parseMarkdownFiles creates folder hub nodes and hierarchy edges when includeFolderNodes is true', () => {
  const entries = [
    { path: 'RootNote.md', content: '根目录说明' },
    { path: 'Story/Arc1/Chapter1.md', content: '第一章' },
    { path: 'Story/Arc1/Chapter2.md', content: '第二章' },
  ];

  const graph = parseMarkdownFiles(entries, { includeFolderNodes: true });
  const folderNodes = graph.nodes.filter((n) => n.kind === 'database');
  assert.ok(folderNodes.length >= 3, 'Should create 根目录, Story, and Arc1 folder hub nodes');
  assert.ok(folderNodes.every((f) => f.emoji === '📁'));

  const hierarchyEdges = graph.edges.filter((e) => e.type === 'hierarchy' && e.label === '目录');
  assert.ok(hierarchyEdges.length >= 4, 'Should link parent folders to subfolders and notes');
});

// ============================================================================
// 6. Local Disk Scanning (`scanMarkdownDirectory`) & Error Handling
// ============================================================================
test('scanMarkdownDirectory detects .obsidian vs standard markdown, skips ignored dirs, and loads local images', () => {
  const tmpVault = makeTempDir('obsidian-vault-');
  const tmpPlain = makeTempDir('plain-md-');
  try {
    // Build mini Obsidian vault
    fs.mkdirSync(path.join(tmpVault, '.obsidian'), { recursive: true });
    fs.mkdirSync(path.join(tmpVault, '.git'), { recursive: true });
    fs.mkdirSync(path.join(tmpVault, 'node_modules', 'pkg'), { recursive: true });
    fs.mkdirSync(path.join(tmpVault, '.trash'), { recursive: true });
    fs.mkdirSync(path.join(tmpVault, '角色'), { recursive: true });
    fs.mkdirSync(path.join(tmpVault, 'assets'), { recursive: true });

    // Ignored files
    fs.writeFileSync(path.join(tmpVault, '.obsidian', 'workspace.md'), '# ignore me');
    fs.writeFileSync(path.join(tmpVault, '.git', 'notes.md'), '# ignore git');
    fs.writeFileSync(path.join(tmpVault, 'node_modules', 'pkg', 'README.md'), '# ignore nm');
    fs.writeFileSync(path.join(tmpVault, '.trash', 'deleted.md'), '# ignore trash');

    // Tiny 1x1 PNG file for local avatar test
    const tinyPng = Buffer.from(
      '89504e470d0a1a0a0000000d49484452000000010000000108060000001f15c4890000000a49444154789c63000100000500010d0a2db40000000049454e44ae426082',
      'hex'
    );
    fs.writeFileSync(path.join(tmpVault, 'assets', 'hero.png'), tinyPng);

    fs.writeFileSync(
      path.join(tmpVault, '角色', '主角.md'),
      '---\ntitle: 主角\navatar: hero.png\n搭档: "[[配角]]"\n---\n这是主角的正文，链接到 [[不存在的线索]]。\n'
    );
    fs.writeFileSync(path.join(tmpVault, '角色', '配角.md'), '# 配角\n和 [[主角]] 一起冒险 #伙伴\n');

    const obGraph = scanMarkdownDirectory(tmpVault);
    assert.strictEqual(obGraph.meta.source, 'obsidian');
    assert.strictEqual(obGraph.meta.hasObsidianConfig, true);
    assert.strictEqual(obGraph.meta.fileCount, 2, 'Must skip .obsidian, .git, node_modules, .trash');
    assert.strictEqual(obGraph.meta.ghostCount, 1);

    const hero = obGraph.nodes.find((n) => n.label === '主角');
    assert.ok(hero);
    assert.ok(hero.avatar.startsWith('data:image/png;base64,'), 'Local hero.png must resolve to base64 data URL');

    // Plain markdown folder (no .obsidian/)
    fs.writeFileSync(path.join(tmpPlain, 'a.md'), '# Note A\nSee [B](./b.md).\n');
    fs.writeFileSync(path.join(tmpPlain, 'b.md'), '# Note B\nHello world.\n');
    const plainGraph = scanMarkdownDirectory(`"${tmpPlain}"`); // also test quoted path handling
    assert.strictEqual(plainGraph.meta.source, 'markdown');
    assert.strictEqual(plainGraph.meta.hasObsidianConfig, false);
    assert.strictEqual(plainGraph.nodes.length, 2);
    assert.strictEqual(plainGraph.edges.length, 1);

    // Friendly Chinese errors
    assert.throws(() => scanMarkdownDirectory(''), (err) => err.status === 400 && /路径/.test(err.message));
    assert.throws(
      () => scanMarkdownDirectory(path.join(tmpPlain, 'does-not-exist-xyz')),
      (err) => err.status === 404 && /找不到/.test(err.message)
    );
    assert.throws(
      () => scanMarkdownDirectory(path.join(tmpPlain, 'a.md')),
      (err) => err.status === 400 && /不是文件夹/.test(err.message)
    );
  } finally {
    cleanupDir(tmpVault);
    cleanupDir(tmpPlain);
  }
});

// ============================================================================
// 7. Browser `readBrowserFileList` Simulation
// ============================================================================
test('readBrowserFileList strips shared root vault prefix and bundles entries cleanly for parseMarkdownFiles', async () => {
  const mockFiles = [
    {
      name: 'workspace.json',
      webkitRelativePath: 'MyDreamVault/.obsidian/workspace.json',
      size: 20,
      text: async () => '{}',
    },
    {
      name: 'Index.md',
      webkitRelativePath: 'MyDreamVault/Index.md',
      size: 50,
      lastModified: Date.now(),
      text: async () => '# 欢迎\n前往 [[角色/小红]]。',
    },
    {
      name: '小红.md',
      webkitRelativePath: 'MyDreamVault/角色/小红.md',
      size: 40,
      lastModified: Date.now(),
      text: async () => '你好，世界！#灵感',
    },
  ];

  const bundle = await browserEngine.readBrowserFileList(mockFiles);
  assert.strictEqual(bundle.vaultName, 'MyDreamVault');
  assert.strictEqual(bundle.hasObsidianConfig, true);
  assert.strictEqual(bundle.fileEntries.length, 2);
  assert.strictEqual(bundle.fileEntries[0].path, 'Index.md');
  assert.strictEqual(bundle.fileEntries[1].path, '角色/小红.md');

  const graph = browserEngine.parseMarkdownFiles(bundle);
  assert.strictEqual(graph.meta.vaultName, 'MyDreamVault');
  assert.strictEqual(graph.meta.source, 'obsidian');
  assert.strictEqual(graph.nodes.length, 2);
  assert.strictEqual(graph.edges.length, 1);
  assert.strictEqual(graph.nodes.find((n) => n.label === 'Index').group, '根目录');
  assert.strictEqual(graph.nodes.find((n) => n.label === '小红').group, '角色');
});

// ============================================================================
// 8. Export Graph to Obsidian & Standard Markdown + Round-Trip Verification
// ============================================================================
test('generateMarkdownFilesFromGraph exports valid Obsidian & Standard Markdown vaults with sanitized filenames', () => {
  const sampleGraph = {
    title: '星云测试空间',
    nodes: [
      {
        id: 'n1',
        label: 'A/B:C*D? "特殊" 笔记',
        kind: 'page',
        emoji: '✨',
        group: 'Core Group',
        color: PALETTE[0],
        shape: 'hexagon',
        tags: ['核心', '测试'],
        url: 'https://www.notion.so/11111111111111111111111111111111',
        notes: '简短摘要',
        markdownBody: '## 正文段落\n\n这是从 Notion 拉取的真实 Markdown 正文！',
        properties: [{ name: '阶段', value: '已完成' }],
      },
      {
        id: 'n2',
        label: 'Target Note With Space',
        kind: 'page',
        emoji: '📘',
        group: 'Other Group',
        color: PALETTE[1],
        tags: ['参考'],
        notes: '目标笔记的说明',
      },
      {
        id: 'n3',
        label: 'CON', // Windows reserved filename
        kind: 'page',
        group: 'Other Group',
        notes: '保留字测试',
      },
      {
        id: 'n4',
        label: 'Target Note With Space', // duplicate name test -> (2)
        kind: 'page',
        group: 'Other Group',
        notes: '同名笔记测试',
      },
      {
        id: 'tag-virtual',
        label: '#虚拟标签',
        kind: 'tag',
        group: '标签',
      },
    ],
    edges: [
      { id: 'e1', source: 'n1', target: 'n2', type: 'relation', label: '依赖' },
      { id: 'e2', source: 'n2', target: 'n3', type: 'mention', label: '提及' },
      { id: 'e3', source: 'n1', target: 'tag-virtual', type: 'tag', label: '标签' },
    ],
  };

  // --- A. Obsidian format ---
  const obFiles = generateMarkdownFilesFromGraph(sampleGraph, { format: 'obsidian' });
  assert.strictEqual(obFiles.length, 5, 'Should export 4 real notes + 1 overview (skipping virtual tag node)');
  const obOverview = obFiles.find((f) => f.path === '_欢迎页·关系总览.md');
  assert.ok(obOverview, 'Obsidian export should contain _欢迎页·关系总览.md');
  assert.ok(obOverview.content.includes('```mermaid'), 'Overview should include Mermaid preview');
  assert.ok(obOverview.content.includes('[[Target Note With Space]]'));

  const obNote1 = obFiles.find((f) => f.path.startsWith('Core Group/'));
  assert.ok(obNote1, 'Note 1 should be placed under Core Group/');
  assert.ok(!/[\\:*?"<>|]/.test(obNote1.path), 'Sanitized filename must not contain illegal OS chars');
  assert.ok(obNote1.content.includes('依赖: "[[Target Note With Space]]"'), 'Relation exported to YAML frontmatter');
  assert.ok(obNote1.content.includes('这是从 Notion 拉取的真实 Markdown 正文！'), 'markdownBody should be preserved');
  assert.ok(obNote1.content.includes('## 关联关系'));
  assert.ok(obNote1.content.includes('[[Target Note With Space]]'));
  assert.ok(obNote1.content.includes('#核心 #测试'));

  const obCon = obFiles.find((f) => f.path.includes('CON_note.md'));
  assert.ok(obCon, 'Windows reserved filename CON must be safely suffixed');
  const obDup = obFiles.find((f) => f.path === 'Other Group/Target Note With Space (2).md');
  assert.ok(obDup, 'Duplicate filename must be deduplicated with (2)');

  // Round-trip Obsidian export right back into parseMarkdownFiles!
  const reimported = parseMarkdownFiles(
    obFiles.filter((f) => f.path !== '_欢迎页·关系总览.md'),
    { vaultName: '星云测试空间', includeGhostNodes: false }
  );
  assert.strictEqual(reimported.nodes.length, 4);
  const roundTrippedRel = reimported.edges.find((e) => e.type === 'relation' && e.label === '依赖');
  assert.ok(roundTrippedRel, 'Round-tripping Obsidian export must preserve frontmatter relation edges!');

  // --- B. Standard Markdown format ---
  const mdFiles = generateMarkdownFilesFromGraph(sampleGraph, { format: 'markdown' });
  assert.strictEqual(mdFiles.length, 5, 'Should export 4 real notes + README.md');
  const readme = mdFiles.find((f) => f.path === 'README.md');
  assert.ok(readme, 'Standard Markdown export should contain README.md');
  assert.ok(
    readme.content.includes('[Target Note With Space](./Other%20Group/Target%20Note%20With%20Space.md)'),
    'README should use URL-encoded relative links'
  );
  assert.ok(readme.content.includes('```mermaid'));

  const mdNote1 = mdFiles.find((f) => f.path.startsWith('Core Group/'));
  assert.ok(mdNote1);
  assert.ok(mdNote1.content.includes('| 属性 | 内容 |'), 'Standard Markdown should include metadata table');
  assert.ok(
    mdNote1.content.includes('[Target Note With Space](../Other%20Group/Target%20Note%20With%20Space.md)'),
    'Cross-folder relative link should use ../ and %20 encoding'
  );
  const mdNote2 = mdFiles.find((f) => f.path === 'Other Group/Target Note With Space.md');
  assert.ok(mdNote2);
  assert.ok(
    mdNote2.content.includes('[CON](./CON_note.md)'),
    'Same-folder relative link should use ./'
  );
});

// ============================================================================
// 9. PKZIP CRC32, UTF-8 Filenames, Signatures & Round-Trip Content Integrity
// ============================================================================
test('createZipBuffer & createZipUint8Array produce standards-compliant PKZIP with valid CRC32 & UTF-8 flag', () => {
  // Verify canonical IEEE 802.3 CRC-32 test vector
  assert.strictEqual(crc32('123456789'), 0xcbf43926, 'CRC32("123456789") must equal 0xCBF43926');

  const inputFiles = [
    { path: 'README.md', content: '# 星云关系网\n你好，Obsidian！✨\n' },
    { path: '主角团/林知夏.md', content: '---\ntitle: "林知夏"\n---\n[[沈砚青]] 是挚友。\n' },
    { path: 'Empty/空白.md', content: '' },
  ];

  const u8 = createZipUint8Array(inputFiles);
  assert.ok(u8 instanceof Uint8Array);
  const buf = createZipBuffer(inputFiles);
  assert.strictEqual(buf.length, u8.length);
  assert.strictEqual(buf.slice(0, 4).toString('binary'), 'PK\x03\x04', 'Must start with PK\\x03\\x04');
  assert.strictEqual(buf.slice(buf.length - 22, buf.length - 18).toString('binary'), 'PK\x05\x06', 'Must end with PK\\x05\\x06 EOCD');

  const parsed = inspectZipBuffer(buf);
  assert.strictEqual(parsed.entryCount, inputFiles.length);
  for (let i = 0; i < inputFiles.length; i++) {
    assert.strictEqual(parsed.files[i].path, inputFiles[i].path);
    assert.strictEqual(parsed.files[i].content, inputFiles[i].content);
  }
});

// ============================================================================
// 10. Safe Directory Export (`writeMarkdownFilesToDirectory`) & Path Traversal Guard
// ============================================================================
test('writeMarkdownFilesToDirectory writes files cleanly and blocks path traversal attacks', () => {
  const tmpOut = makeTempDir('md-export-out-');
  try {
    const files = [
      { path: 'README.md', content: '# Root' },
      { path: '主角团/林知夏.md', content: '内容' },
    ];
    const res = writeMarkdownFilesToDirectory(tmpOut, files);
    assert.strictEqual(res.fileCount, 2);
    assert.strictEqual(fs.readFileSync(path.join(tmpOut, 'README.md'), 'utf8'), '# Root');
    assert.strictEqual(fs.readFileSync(path.join(tmpOut, '主角团', '林知夏.md'), 'utf8'), '内容');

    // Path traversal attempts must throw 400 PATH_TRAVERSAL
    assert.throws(
      () => writeMarkdownFilesToDirectory(tmpOut, [{ path: '../escape.md', content: 'bad' }]),
      (err) => err.status === 400 && err.code === 'PATH_TRAVERSAL'
    );
    assert.throws(
      () => writeMarkdownFilesToDirectory(tmpOut, [{ path: 'sub/../../escape.md', content: 'bad' }]),
      (err) => err.status === 400 && err.code === 'PATH_TRAVERSAL'
    );
    assert.throws(
      () => writeMarkdownFilesToDirectory(tmpOut, [{ path: '/etc/passwd', content: 'bad' }]),
      (err) => err.status === 400 && err.code === 'PATH_TRAVERSAL'
    );
    assert.throws(
      () => writeMarkdownFilesToDirectory(tmpOut, [{ path: 'C:\\Windows\\evil.md', content: 'bad' }]),
      (err) => err.status === 400 && err.code === 'PATH_TRAVERSAL'
    );
  } finally {
    cleanupDir(tmpOut);
  }
});

// ============================================================================
// 11. Filename Sanitizer Edge Cases
// ============================================================================
test('sanitizeFilename handles forbidden OS characters, reserved names, trailing dots, and empty inputs', () => {
  assert.strictEqual(sanitizeFilename('a/b\\c:d*e?f"g<h>i|j'), 'a-b-c-d-e-f-g-h-i-j');
  assert.strictEqual(sanitizeFilename('CON'), 'CON_note');
  assert.strictEqual(sanitizeFilename('nul'), 'nul_note');
  assert.strictEqual(sanitizeFilename('trailing...   '), 'trailing');
  assert.strictEqual(sanitizeFilename('   '), '未命名笔记');
});

// ============================================================================
// Runner
// ============================================================================
(async function run() {
  let passed = 0;
  let failed = 0;

  for (const t of tests) {
    try {
      await t.fn();
      console.log(`  ✓ ${t.name}`);
      passed++;
    } catch (err) {
      console.error(`  ✗ ${t.name}`);
      console.error(err.stack || err.message);
      failed++;
    }
  }

  console.log(`\nMarkdown service tests: ${passed} passed, ${failed} failed.`);
  if (failed > 0) {
    process.exit(1);
  }
})();
