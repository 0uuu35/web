const assert = require('assert');
const fs = require('fs');
const os = require('os');
const path = require('path');
const http = require('http');

const {
  fetchNotionGraph,
  buildGraphFromItems,
  blocksToMarkdown,
  enrichGraphWithNotionMarkdown,
  extractNotionId,
  extractNotionIds,
  normalizeId,
  normalizeMapping,
} = require('../lib/notion-service');
const { createServer, MAX_DIY_PROFILE_BYTES } = require('../server');
const vercelHandler = require('../api/notion-graph');

const tests = [];
function test(name, fn) {
  tests.push({ name, fn });
}

// Helper to create valid 32-char hex Notion IDs
function makeId(hexChar) {
  return String(hexChar).repeat(32);
}

function makeRichText(text) {
  return text ? [{ plain_text: text }] : [];
}

function makeSampleFixtures() {
  const db1Id = makeId('1');
  const db2Id = makeId('2');
  const p1Id = makeId('a');
  const p2Id = makeId('b');
  const p3Id = makeId('c');
  const p4Id = makeId('d');
  const extId = makeId('e');

  const db1 = {
    object: 'database',
    id: db1Id,
    title: makeRichText('人物档案库'),
    icon: { type: 'emoji', emoji: '🎭' },
    properties: {
      Name: { type: 'title' },
      阵营: { type: 'select' },
      头像: { type: 'files' },
      重要度: { type: 'number' },
      人物小传: { type: 'rich_text' },
      挚友: { type: 'relation' },
      师徒: { type: 'relation' },
    },
  };

  const db2 = {
    object: 'database',
    id: db2Id,
    title: makeRichText('地点与事件'),
    properties: {
      Name: { type: 'title' },
      进度: { type: 'status' },
      标签: { type: 'multi_select' },
      封面链接: { type: 'url' },
    },
  };

  const p1 = {
    object: 'page',
    id: p1Id,
    parent: { type: 'database_id', database_id: db1Id },
    icon: { type: 'emoji', emoji: '🌸' },
    cover: { type: 'external', external: { url: 'https://img.example.com/p1-cover.png' } },
    properties: {
      Name: { type: 'title', title: makeRichText('林知夏') },
      阵营: { type: 'select', select: { name: '主角团', color: 'pink' } },
      头像: {
        type: 'files',
        files: [{ type: 'file', file: { url: 'https://files.notion.so/p1-avatar.png' } }],
      },
      重要度: { type: 'number', number: 100 },
      简介: { type: 'rich_text', rich_text: makeRichText('默认简介') },
      人物小传: { type: 'rich_text', rich_text: makeRichText('热爱天文与摄影的温柔女主') },
      挚友: { type: 'relation', relation: [{ id: p2Id }] },
      师徒: { type: 'relation', relation: [{ id: p3Id }] },
    },
  };

  const p2 = {
    object: 'page',
    id: p2Id,
    parent: { type: 'database_id', database_id: db1Id },
    icon: { type: 'external', external: { url: 'https://img.example.com/p2-icon.png' } },
    cover: { type: 'file', file: { url: 'https://files.notion.so/p2-cover.jpg' } },
    properties: {
      Name: { type: 'title', title: makeRichText('沈砚青') },
      阵营: { type: 'select', select: { name: '星海社', color: 'blue' } },
      头像: { type: 'files', files: [] },
      封面链接: { type: 'url', url: 'https://img.example.com/p2-url-avatar.jpg' },
      重要度: { type: 'number', number: 50 },
      简介: { type: 'rich_text', rich_text: makeRichText('冷静理性的建筑师') },
      人物小传: { type: 'rich_text', rich_text: [] },
      挚友: { type: 'relation', relation: [{ id: p1Id }] }, // reverse duplicate of p1->p2
      宿敌: { type: 'relation', relation: [{ id: p3Id }] },
    },
  };

  const p3 = {
    object: 'page',
    id: p3Id,
    parent: { type: 'database_id', database_id: db1Id },
    icon: { type: 'file', file: { url: 'https://files.notion.so/p3-icon.png' } },
    properties: {
      Name: { type: 'title', title: makeRichText('顾清辞') },
      阵营: { type: 'select', select: null },
      重要度: { type: 'number', number: 0 },
      人物小传: { type: 'rich_text', rich_text: makeRichText('古籍修复师') },
    },
  };

  const p4 = {
    object: 'page',
    id: p4Id,
    parent: { type: 'database_id', database_id: db2Id },
    cover: { type: 'external', external: { url: 'https://img.example.com/p4-cover.png' } },
    properties: {
      Name: { type: 'title', title: makeRichText('旧书店') },
      进度: { type: 'status', status: { name: '进行中', color: 'green' } },
      标签: {
        type: 'multi_select',
        multi_select: [
          { name: '核心场景', color: 'purple' },
          { name: '回忆', color: 'yellow' },
        ],
      },
      封面链接: { type: 'url', url: '' },
    },
  };

  const ext = {
    object: 'page',
    id: extId,
    parent: { type: 'workspace', workspace: true },
    properties: {
      Name: { type: 'title', title: makeRichText('外部参考页') },
    },
  };

  return { db1Id, db2Id, p1Id, p2Id, p3Id, p4Id, extId, db1, db2, p1, p2, p3, p4, ext };
}

// ---------------------------------------------------------------------------
// 1. Multi-database ID extraction
// ---------------------------------------------------------------------------
test('extractNotionId strips query view ID (?v=...) and hash', () => {
  const dbHex = '1234567890abcdef1234567890abcdef';
  const viewHex = 'fedcba0987654321fedcba0987654321';
  const url = `https://www.notion.so/myworkspace/Characters-${dbHex}?v=${viewHex}#section`;
  assert.strictEqual(extractNotionId(url), dbHex);

  const uuid = '12345678-90ab-cdef-1234-567890abcdef';
  assert.strictEqual(extractNotionId(uuid), dbHex);
});

test('extractNotionIds parses commas, Chinese commas, newlines, arrays, and deduplicates', () => {
  const id1 = '11111111111111111111111111111111';
  const id1Dashed = '11111111-1111-1111-1111-111111111111';
  const id2 = '22222222222222222222222222222222';
  const id3 = '33333333333333333333333333333333';
  const id4 = '44444444444444444444444444444444';

  const mixed = [
    `https://www.notion.so/ws/DB1-${id1}?v=${makeId('f')}，${id2}\n${id1Dashed}, 名称: https://notion.so/${id3}`,
    `${id4}; ${id2}`,
  ];
  assert.deepStrictEqual(extractNotionIds(mixed), [id1, id2, id3, id4]);
  assert.deepStrictEqual(extractNotionIds(''), []);
  assert.deepStrictEqual(extractNotionIds('not-a-notion-id'), []);
});

// ---------------------------------------------------------------------------
// 2. groupByProperty (select, status, multi_select, null, fallback)
// ---------------------------------------------------------------------------
test('buildGraphFromItems groups by select, status, and multi_select properties', () => {
  const f = makeSampleFixtures();

  // Group by select
  const gSelect = buildGraphFromItems([f.db1, f.db2, f.p1, f.p2, f.p3, f.p4], {
    mapping: { groupByProperty: '阵营' },
  });
  const byId = Object.fromEntries(gSelect.nodes.map((n) => [n.id, n]));
  assert.strictEqual(byId[f.p1Id].group, '主角团');
  assert.strictEqual(byId[f.p2Id].group, '星海社');
  assert.strictEqual(byId[f.p3Id].group, '未分类', 'null select falls back to 未分类');
  assert.strictEqual(byId[f.p4Id].group, '地点与事件', 'page without property falls back to DB title');
  assert.strictEqual(byId[f.db1Id].group, '人物档案库', 'database node keeps its own title group');

  // Group by status
  const gStatus = buildGraphFromItems([f.db2, f.p4], {
    mapping: { groupByProperty: '进度' },
  });
  assert.strictEqual(gStatus.nodes.find((n) => n.id === f.p4Id).group, '进行中');

  // Group by multi_select (first item)
  const gMulti = buildGraphFromItems([f.db2, f.p4], {
    mapping: { groupByProperty: '标签' },
  });
  assert.strictEqual(gMulti.nodes.find((n) => n.id === f.p4Id).group, '核心场景');
});

// ---------------------------------------------------------------------------
// 3. avatarProperty (files & url) & includePageCoverAsAvatar
// ---------------------------------------------------------------------------
test('buildGraphFromItems populates node.avatar from files, url, cover, and icon', () => {
  const f = makeSampleFixtures();

  // files property + cover fallback
  const g1 = buildGraphFromItems([f.p1, f.p2, f.p3, f.p4], {
    mapping: {
      avatarProperty: '头像',
      includePageCoverAsAvatar: true,
    },
  });
  const map1 = Object.fromEntries(g1.nodes.map((n) => [n.id, n]));
  assert.strictEqual(map1[f.p1Id].avatar, 'https://files.notion.so/p1-avatar.png', 'files property takes priority over cover');
  assert.strictEqual(map1[f.p2Id].avatar, 'https://files.notion.so/p2-cover.jpg', 'empty files falls back to file cover');
  assert.strictEqual(map1[f.p3Id].avatar, 'https://files.notion.so/p3-icon.png', 'no cover falls back to file icon');
  assert.strictEqual(map1[f.p4Id].avatar, 'https://img.example.com/p4-cover.png', 'external cover used as avatar');

  // url property without cover fallback
  const g2 = buildGraphFromItems([f.p1, f.p2, f.p4], {
    mapping: {
      avatarProperty: '封面链接',
      includePageCoverAsAvatar: false,
    },
  });
  const map2 = Object.fromEntries(g2.nodes.map((n) => [n.id, n]));
  assert.strictEqual(map2[f.p2Id].avatar, 'https://img.example.com/p2-url-avatar.jpg');
  assert.strictEqual(map2[f.p1Id].avatar, '');
  assert.strictEqual(map2[f.p4Id].avatar, '');
});

// ---------------------------------------------------------------------------
// 4. sizeProperty normalization (0.75 ~ 1.75)
// ---------------------------------------------------------------------------
test('buildGraphFromItems normalizes sizeProperty into [0.75, 1.75]', () => {
  const f = makeSampleFixtures();
  const g = buildGraphFromItems([f.p1, f.p2, f.p3, f.p4], {
    mapping: { sizeProperty: '重要度' },
  });
  const map = Object.fromEntries(g.nodes.map((n) => [n.id, n]));
  assert.strictEqual(map[f.p3Id].sizeScale, 0.75);
  assert.strictEqual(map[f.p2Id].sizeScale, 1.25);
  assert.strictEqual(map[f.p1Id].sizeScale, 1.75);
  assert.strictEqual(map[f.p4Id].sizeScale, 1, 'node without numeric property stays 1');

  // Single / identical values stay 1
  const gSingle = buildGraphFromItems([f.p1], { mapping: { sizeProperty: '重要度' } });
  assert.strictEqual(gSingle.nodes[0].sizeScale, 1);
});

// ---------------------------------------------------------------------------
// 5. notesProperty preference & fallback
// ---------------------------------------------------------------------------
test('buildGraphFromItems prefers notesProperty and falls back to excerpt', () => {
  const f = makeSampleFixtures();
  const g = buildGraphFromItems([f.p1, f.p2], {
    mapping: { notesProperty: '人物小传' },
  });
  const map = Object.fromEntries(g.nodes.map((n) => [n.id, n]));
  assert.strictEqual(map[f.p1Id].notes, '热爱天文与摄影的温柔女主');
  assert.strictEqual(map[f.p2Id].notes, '冷静理性的建筑师', 'empty notesProperty falls back to default excerpt');
});

// ---------------------------------------------------------------------------
// 6. relationWhitelist & edgeColorMap
// ---------------------------------------------------------------------------
test('buildGraphFromItems applies relationWhitelist and edgeColorMap while keeping hierarchy/mentions', () => {
  const f = makeSampleFixtures();
  const g = buildGraphFromItems([f.db1, f.p1, f.p2, f.p3], {
    mapping: {
      relationWhitelist: ['挚友', '师徒'],
      edgeColorMap: {
        挚友: '#FF6B9D',
        师徒: '#64DFDF',
      },
    },
    mentionEdges: [{ source: f.p1Id, target: f.p3Id }],
    includeMentions: true,
  });

  const relationEdges = g.edges.filter((e) => e.type === 'relation');
  const hierarchyEdges = g.edges.filter((e) => e.type === 'hierarchy');
  const mentionEdges = g.edges.filter((e) => e.type === 'mention');

  assert.strictEqual(hierarchyEdges.length, 3, 'hierarchy edges preserved');
  assert.strictEqual(mentionEdges.length, 1, 'mention edges preserved');
  assert.strictEqual(relationEdges.length, 2, 'only whitelisted relation edges kept (and reverse deduped)');

  const bestFriend = relationEdges.find((e) => e.label === '挚友');
  const mentor = relationEdges.find((e) => e.label === '师徒');
  assert.strictEqual(bestFriend.color, '#FF6B9D');
  assert.strictEqual(mentor.color, '#64DFDF');
  assert.strictEqual(relationEdges.find((e) => e.label === '宿敌'), undefined);

  // Also test comma-separated string whitelist
  const normalized = normalizeMapping({ relationWhitelist: '挚友，师徒, 挚友' });
  assert.deepStrictEqual(normalized.relationWhitelist, ['挚友', '师徒']);
});

// ---------------------------------------------------------------------------
// 7. Auto-discovery of availableProperties
// ---------------------------------------------------------------------------
test('buildGraphFromItems discovers and sorts meta.availableProperties', () => {
  const f = makeSampleFixtures();
  const g = buildGraphFromItems([f.db1, f.db2, f.p1, f.p2, f.p3, f.p4]);
  const avail = g.meta.availableProperties;

  assert.ok(avail.groupable.includes('阵营'));
  assert.ok(avail.groupable.includes('进度'));
  assert.ok(avail.groupable.includes('标签'));
  assert.strictEqual(avail.groupable.length, 3);

  assert.ok(avail.imageable.includes('头像'));
  assert.ok(avail.imageable.includes('封面链接'));
  assert.strictEqual(avail.imageable.length, 2);

  assert.deepStrictEqual(avail.numeric, ['重要度']);

  assert.ok(avail.text.includes('简介'));
  assert.ok(avail.text.includes('人物小传'));

  assert.ok(avail.relations.includes('挚友'));
  assert.ok(avail.relations.includes('师徒'));
  assert.ok(avail.relations.includes('宿敌'));
});

// ---------------------------------------------------------------------------
// 8. Error handling & mocked fetchNotionGraph multi-database sync
// ---------------------------------------------------------------------------
test('fetchNotionGraph throws 400 when token is missing', async () => {
  await assert.rejects(
    () => fetchNotionGraph({ token: '   ' }),
    (err) => err.status === 400 && err.code === 'MISSING_TOKEN'
  );
});

test('fetchNotionGraph merges multiple databases cleanly and handles partial DB warnings', async () => {
  const f = makeSampleFixtures();
  const originalFetch = global.fetch;

  const mockJsonResponse = (status, body) => ({
    ok: status >= 200 && status < 300,
    status,
    headers: { get: () => null },
    text: async () => JSON.stringify(body),
  });

  const calledUrls = [];
  global.fetch = async (url) => {
    calledUrls.push(url);
    if (url.endsWith(`/databases/11111111-1111-1111-1111-111111111111`)) {
      return mockJsonResponse(200, f.db1);
    }
    if (url.endsWith(`/databases/11111111-1111-1111-1111-111111111111/query`)) {
      return mockJsonResponse(200, { results: [f.p1, f.p2], has_more: false });
    }
    if (url.endsWith(`/databases/22222222-2222-2222-2222-222222222222`)) {
      return mockJsonResponse(200, f.db2);
    }
    if (url.endsWith(`/databases/22222222-2222-2222-2222-222222222222/query`)) {
      // Include p2 again to verify cross-DB deduplication
      return mockJsonResponse(200, { results: [f.p4, f.p2], has_more: false });
    }
    if (url.endsWith(`/databases/99999999-9999-9999-9999-999999999999`)) {
      return mockJsonResponse(404, { code: 'object_not_found', message: 'Not found' });
    }
    if (url.endsWith(`/pages/cccccccc-cccc-cccc-cccc-cccccccccccc`)) {
      return mockJsonResponse(200, f.p3);
    }
    return mockJsonResponse(404, { code: 'object_not_found' });
  };

  try {
    const graph = await fetchNotionGraph({
      token: 'ntn_test_token',
      databaseId: `${f.db1Id}，https://www.notion.so/ws/${f.db2Id}?v=${makeId('f')}\n${makeId('9')}`,
      mapping: {
        groupByProperty: '阵营',
        sizeProperty: '重要度',
        relationWhitelist: ['挚友', '师徒'],
        edgeColorMap: { 挚友: '#F48FB1' },
      },
    });

    assert.deepStrictEqual(graph.meta.databaseIds, [f.db1Id, f.db2Id, makeId('9')]);
    assert.strictEqual(graph.meta.warnings.length, 1, 'records warning for inaccessible 3rd DB');
    // Nodes: db1, p1, p2, db2, p4, plus external relation target p3 (via 师徒)
    assert.strictEqual(graph.nodes.length, 6);
    assert.strictEqual(graph.nodes.filter((n) => n.id === f.p2Id).length, 1, 'deduplicates shared page across DBs');
    assert.strictEqual(
      graph.edges.find((e) => e.type === 'relation' && e.label === '挚友').color,
      '#F48FB1'
    );
  } finally {
    global.fetch = originalFetch;
  }
});

test('fetchNotionGraph uses /v1/search when databaseId is empty', async () => {
  const f = makeSampleFixtures();
  const originalFetch = global.fetch;
  let searchCalled = false;

  global.fetch = async (url) => {
    if (url.endsWith('/search')) {
      searchCalled = true;
      return {
        ok: true,
        status: 200,
        headers: { get: () => null },
        text: async () => JSON.stringify({ results: [f.db2, f.p4], has_more: false }),
      };
    }
    throw new Error(`Unexpected URL: ${url}`);
  };

  try {
    const graph = await fetchNotionGraph({ token: 'ntn_test_token', databaseId: '' });
    assert.strictEqual(searchCalled, true);
    assert.strictEqual(graph.nodes.length, 2);
  } finally {
    global.fetch = originalFetch;
  }
});

// ---------------------------------------------------------------------------
// 9. Local server /api/diy-profile & Vercel api/notion-graph.js
// ---------------------------------------------------------------------------
function httpRequest(port, method, reqPath, body) {
  return new Promise((resolve, reject) => {
    const payload = body !== undefined ? (typeof body === 'string' ? body : JSON.stringify(body)) : null;
    const req = http.request(
      {
        hostname: '127.0.0.1',
        port,
        path: reqPath,
        method,
        headers: payload
          ? {
              'Content-Type': 'application/json',
              'Content-Length': Buffer.byteLength(payload),
            }
          : {},
      },
      (res) => {
        const chunks = [];
        res.on('data', (c) => chunks.push(c));
        res.on('end', () => {
          const text = Buffer.concat(chunks).toString('utf8');
          let json = null;
          try {
            json = JSON.parse(text);
          } catch {
            json = text;
          }
          resolve({ status: res.statusCode, body: json });
        });
      }
    );
    req.on('error', reject);
    if (payload) req.write(payload);
    req.end();
  });
}

test('server.js GET/POST /api/diy-profile persists profile and enforces validation & 5MB cap', async () => {
  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'notion-graph-test-'));
  const profilePath = path.join(tmpDir, 'nested', 'diy-profile.json');
  const srv = createServer({ profilePath });

  await new Promise((resolve) => srv.listen(0, '127.0.0.1', resolve));
  const { port } = srv.address();

  try {
    // Health endpoint
    const health = await httpRequest(port, 'GET', '/api/health');
    assert.strictEqual(health.status, 200);
    assert.strictEqual(health.body.supportsDiyProfile, true);
    assert.strictEqual(health.body.supportsLocalMarkdown, true);

    // Initial GET (not yet created)
    const get1 = await httpRequest(port, 'GET', '/api/diy-profile');
    assert.strictEqual(get1.status, 200);
    assert.strictEqual(get1.body.exists, false);
    assert.strictEqual(get1.body.profile, null);

    // Save DIY profile
    const sampleProfile = {
      skin: 'sakura',
      watermark: '林知夏的星图',
      mapping: { groupByProperty: '阵营', includePageCoverAsAvatar: true },
    };
    const post1 = await httpRequest(port, 'POST', '/api/diy-profile', sampleProfile);
    assert.strictEqual(post1.status, 200);
    assert.strictEqual(post1.body.ok, true);
    assert.deepStrictEqual(post1.body.profile, sampleProfile);
    assert.strictEqual(fs.existsSync(profilePath), true, 'auto-creates directory & writes file');

    // Read back persisted profile
    const get2 = await httpRequest(port, 'GET', '/api/diy-profile');
    assert.strictEqual(get2.status, 200);
    assert.strictEqual(get2.body.exists, true);
    assert.deepStrictEqual(get2.body.profile, sampleProfile);

    // Invalid JSON returns 400
    const badJson = await httpRequest(port, 'POST', '/api/diy-profile', '{broken json');
    assert.strictEqual(badJson.status, 400);

    // Oversized (> 5MB) returns 413
    const hugePayload = JSON.stringify({ data: 'x'.repeat(MAX_DIY_PROFILE_BYTES + 1024) });
    const tooBig = await httpRequest(port, 'POST', '/api/diy-profile', hugePayload);
    assert.strictEqual(tooBig.status, 413);
    assert.strictEqual(tooBig.body.code, 'PAYLOAD_TOO_LARGE');
  } finally {
    await new Promise((resolve) => srv.close(resolve));
    fs.rmSync(tmpDir, { recursive: true, force: true });
  }
});

test('api/notion-graph.js passes databaseIds and mapping identically to fetchNotionGraph', async () => {
  const f = makeSampleFixtures();
  const originalFetch = global.fetch;

  global.fetch = async (url) => {
    if (url.endsWith(`/databases/22222222-2222-2222-2222-222222222222`)) {
      return { ok: true, status: 200, headers: { get: () => null }, text: async () => JSON.stringify(f.db2) };
    }
    if (url.endsWith(`/databases/22222222-2222-2222-2222-222222222222/query`)) {
      return { ok: true, status: 200, headers: { get: () => null }, text: async () => JSON.stringify({ results: [f.p4], has_more: false }) };
    }
    throw new Error(`Unexpected URL: ${url}`);
  };

  const mockRes = {
    headers: {},
    statusCode: 200,
    payload: null,
    setHeader(k, v) {
      this.headers[k] = v;
    },
    status(code) {
      this.statusCode = code;
      return this;
    },
    json(data) {
      this.payload = data;
      return this;
    },
    end() {
      return this;
    },
  };

  try {
    await vercelHandler(
      {
        method: 'POST',
        headers: {},
        query: {},
        body: {
          token: 'ntn_vercel_test',
          databaseIds: [f.db2Id],
          mapping: { groupByProperty: '进度', includePageCoverAsAvatar: true },
        },
      },
      mockRes
    );

    assert.strictEqual(mockRes.statusCode, 200);
    assert.deepStrictEqual(mockRes.payload.meta.databaseIds, [f.db2Id]);
    const p4Node = mockRes.payload.nodes.find((n) => n.id === f.p4Id);
    assert.strictEqual(p4Node.group, '进行中');
    assert.strictEqual(p4Node.avatar, 'https://img.example.com/p4-cover.png');

    // Also verify Vercel health endpoint reports supportsLocalMarkdown: false
    const healthRes = {
      headers: {},
      statusCode: 200,
      payload: null,
      setHeader(k, v) {
        this.headers[k] = v;
      },
      status(code) {
        this.statusCode = code;
        return this;
      },
      json(data) {
        this.payload = data;
        return this;
      },
      end() {
        return this;
      },
    };
    await vercelHandler(
      { method: 'GET', headers: {}, query: { health: '1' }, body: {} },
      healthRes
    );
    assert.strictEqual(healthRes.statusCode, 200);
    assert.strictEqual(healthRes.payload.supportsLocalMarkdown, false);
    assert.strictEqual(healthRes.payload.supportsDiyProfile, false);
  } finally {
    global.fetch = originalFetch;
  }
});

// ---------------------------------------------------------------------------
// 10. Notion blocksToMarkdown & enrichGraphWithNotionMarkdown
// ---------------------------------------------------------------------------
test('blocksToMarkdown converts headings, lists, todos, toggle, quote, divider, image, bookmark, code, and rich_text', () => {
  const targetId = makeId('a');
  const nodeTitleById = new Map([[targetId, '林知夏']]);

  const blocks = [
    {
      type: 'heading_1',
      heading_1: { rich_text: [{ plain_text: '第一章 · 相遇' }] },
    },
    {
      type: 'heading_2',
      heading_2: { rich_text: [{ plain_text: '背景设定' }] },
    },
    {
      type: 'heading_3',
      heading_3: { rich_text: [{ plain_text: '细节补充' }] },
    },
    {
      type: 'paragraph',
      paragraph: {
        rich_text: [
          { plain_text: '这是 ' },
          { plain_text: '加粗', annotations: { bold: true } },
          { plain_text: '、' },
          { plain_text: '斜体', annotations: { italic: true } },
          { plain_text: '、' },
          { plain_text: '粗斜体', annotations: { bold: true, italic: true } },
          { plain_text: '、' },
          { plain_text: '删除线', annotations: { strikethrough: true } },
          { plain_text: '、' },
          { plain_text: 'const x = 1', annotations: { code: true } },
          { plain_text: '、' },
          { plain_text: '官网', href: 'https://example.com', annotations: { bold: true } },
          { plain_text: ' 以及提及 ' },
          {
            type: 'mention',
            plain_text: 'Untitled',
            mention: { type: 'page', page: { id: 'aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa' } },
          },
        ],
      },
    },
    {
      type: 'bulleted_list_item',
      bulleted_list_item: { rich_text: [{ plain_text: '天文社' }] },
      children: [
        {
          type: 'bulleted_list_item',
          bulleted_list_item: { rich_text: [{ plain_text: '观星活动' }] },
        },
      ],
    },
    {
      type: 'bulleted_list_item',
      bulleted_list_item: { rich_text: [{ plain_text: '摄影社' }] },
    },
    {
      type: 'numbered_list_item',
      numbered_list_item: { rich_text: [{ plain_text: '第一步' }] },
    },
    {
      type: 'numbered_list_item',
      numbered_list_item: { rich_text: [{ plain_text: '第二步' }] },
    },
    {
      type: 'to_do',
      to_do: { checked: true, rich_text: [{ plain_text: '完成大纲' }] },
    },
    {
      type: 'to_do',
      to_do: { checked: false, rich_text: [{ plain_text: '绘制星图' }] },
    },
    {
      type: 'toggle',
      toggle: { rich_text: [{ plain_text: '隐藏伏笔' }] },
      children: [
        {
          type: 'paragraph',
          paragraph: { rich_text: [{ plain_text: '十年前的旧怀表' }] },
        },
      ],
    },
    {
      type: 'quote',
      quote: { rich_text: [{ plain_text: '第一行引用\n第二行引用' }] },
    },
    {
      type: 'code',
      code: {
        language: 'javascript',
        rich_text: [{ plain_text: 'function greet(name) {\n  return `Hi ${name}`;\n}' }],
      },
    },
    {
      type: 'divider',
      divider: {},
    },
    {
      type: 'image',
      image: {
        type: 'external',
        external: { url: 'https://img.example.com/star.png' },
        caption: [],
      },
    },
    {
      type: 'bookmark',
      bookmark: {
        url: 'https://obsidian.md',
        caption: [{ plain_text: 'Obsidian 官网' }],
      },
    },
    {
      type: 'link_to_page',
      link_to_page: { type: 'page_id', page_id: targetId },
    },
  ];

  const obsidianMd = blocksToMarkdown(blocks, { format: 'obsidian', nodeTitleById });
  assert.ok(obsidianMd.includes('# 第一章 · 相遇'));
  assert.ok(obsidianMd.includes('## 背景设定'));
  assert.ok(obsidianMd.includes('### 细节补充'));
  assert.ok(
    obsidianMd.includes(
      '这是 **加粗**、*斜体*、***粗斜体***、~~删除线~~、`const x = 1`、[**官网**](https://example.com) 以及提及 [[林知夏]]'
    )
  );
  assert.ok(obsidianMd.includes('- 天文社\n  - 观星活动\n- 摄影社'));
  assert.ok(obsidianMd.includes('1. 第一步\n2. 第二步'));
  assert.ok(obsidianMd.includes('- [x] 完成大纲\n- [ ] 绘制星图'));
  assert.ok(obsidianMd.includes('<details>\n<summary>隐藏伏笔</summary>\n\n十年前的旧怀表\n</details>'));
  assert.ok(obsidianMd.includes('> 第一行引用\n> 第二行引用'));
  assert.ok(
    obsidianMd.includes('```javascript\nfunction greet(name) {\n  return `Hi ${name}`;\n}\n```')
  );
  assert.ok(obsidianMd.includes('\n---\n'));
  assert.ok(obsidianMd.includes('![](https://img.example.com/star.png)'));
  assert.ok(obsidianMd.includes('[Obsidian 官网](https://obsidian.md)'));
  assert.ok(obsidianMd.endsWith('[[林知夏]]'));

  // Standard markdown mode turns @mention and link_to_page into standard markdown links
  const standardMd = blocksToMarkdown(blocks, { format: 'markdown', nodeTitleById });
  assert.ok(standardMd.includes(`[林知夏](https://www.notion.so/${targetId})`));
  assert.strictEqual(standardMd.includes('[[林知夏]]'), false);
});

test('blocksToMarkdown renders callout as Obsidian > [!note] vs standard Markdown blockquote', () => {
  const calloutBlocks = [
    {
      type: 'callout',
      callout: {
        icon: { type: 'emoji', emoji: '💡' },
        rich_text: [{ plain_text: '重要提示：记得备份你的仓库' }],
      },
    },
  ];

  const obs = blocksToMarkdown(calloutBlocks, { format: 'obsidian' });
  assert.strictEqual(obs, '> [!note]\n> 💡 重要提示：记得备份你的仓库');

  const md = blocksToMarkdown(calloutBlocks, { format: 'markdown' });
  assert.strictEqual(md, '> 💡 重要提示：记得备份你的仓库');
  assert.strictEqual(md.includes('[!note]'), false);
});

test('enrichGraphWithNotionMarkdown fetches page blocks with concurrency and attaches node.markdownBody', async () => {
  const p1Id = makeId('a');
  const p2Id = makeId('b');
  const dbId = makeId('1');

  const graph = {
    meta: { source: 'notion', nodeCount: 4 },
    nodes: [
      { id: dbId, rawId: dbId, label: '角色库', kind: 'database' },
      { id: p1Id, rawId: p1Id, label: '林知夏', kind: 'page' },
      { id: p2Id, rawId: p2Id, label: '沈砚青', kind: 'page' },
      { id: 'custom-node-1', label: '手动新增节点', kind: 'page' },
    ],
    edges: [],
  };

  const originalFetch = global.fetch;
  const fetchedUrls = [];
  global.fetch = async (url) => {
    fetchedUrls.push(url);
    if (url.includes('aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa/children')) {
      return {
        ok: true,
        status: 200,
        headers: { get: () => null },
        text: async () =>
          JSON.stringify({
            results: [
              { type: 'heading_2', heading_2: { rich_text: [{ plain_text: '角色经历' }] } },
              {
                type: 'paragraph',
                paragraph: {
                  rich_text: [
                    { plain_text: '搭档是 ' },
                    { type: 'mention', plain_text: '沈砚青', mention: { type: 'page', page: { id: p2Id } } },
                  ],
                },
              },
            ],
            has_more: false,
          }),
      };
    }
    if (url.includes('bbbbbbbb-bbbb-bbbb-bbbb-bbbbbbbbbbbb/children')) {
      // Simulate inaccessible page (should not crash enrichment)
      return {
        ok: false,
        status: 403,
        headers: { get: () => null },
        text: async () => JSON.stringify({ code: 'restricted_resource', message: 'Forbidden' }),
      };
    }
    throw new Error(`Unexpected URL: ${url}`);
  };

  try {
    const result = await enrichGraphWithNotionMarkdown(graph, {
      token: 'ntn_test_enrich',
      format: 'obsidian',
      maxPages: 10,
    });

    assert.strictEqual(result, graph);
    // Database and non-UUID custom node must NOT be fetched
    assert.strictEqual(fetchedUrls.length, 2);
    const p1Node = graph.nodes.find((n) => n.id === p1Id);
    const p2Node = graph.nodes.find((n) => n.id === p2Id);
    assert.strictEqual(p1Node.markdownBody, '## 角色经历\n\n搭档是 [[沈砚青]]');
    assert.strictEqual(p2Node.markdownBody, undefined);
    assert.strictEqual(graph.meta.markdownEnrichedCount, 1);
  } finally {
    global.fetch = originalFetch;
  }
});

// ---------------------------------------------------------------------------
// 11. Local server /api/markdown-graph & /api/export-markdown
// ---------------------------------------------------------------------------
function httpRawRequest(port, method, reqPath, body) {
  return new Promise((resolve, reject) => {
    const payload = body !== undefined ? (typeof body === 'string' ? body : JSON.stringify(body)) : null;
    const req = http.request(
      {
        hostname: '127.0.0.1',
        port,
        path: reqPath,
        method,
        headers: payload
          ? {
              'Content-Type': 'application/json',
              'Content-Length': Buffer.byteLength(payload),
            }
          : {},
      },
      (res) => {
        const chunks = [];
        res.on('data', (c) => chunks.push(c));
        res.on('end', () => {
          const buffer = Buffer.concat(chunks);
          resolve({ status: res.statusCode, headers: res.headers, buffer });
        });
      }
    );
    req.on('error', reject);
    if (payload) req.write(payload);
    req.end();
  });
}

test('server.js POST /api/markdown-graph scans local Obsidian vault and returns friendly errors', async () => {
  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'notion-graph-md-'));
  const vaultDir = path.join(tmpDir, 'MyVault');
  fs.mkdirSync(path.join(vaultDir, '.obsidian'), { recursive: true });
  fs.mkdirSync(path.join(vaultDir, '角色'), { recursive: true });

  fs.writeFileSync(
    path.join(vaultDir, '角色', '林知夏.md'),
    `---\ntitle: 林知夏\n搭档: "[[沈砚青]]"\ntags:\n  - 主角\n---\n热爱天文的女孩，常常想起 [[未创建回忆]]。\n`,
    'utf8'
  );
  fs.writeFileSync(
    path.join(vaultDir, '角色', '沈砚青.md'),
    `---\ntitle: 沈砚青\n---\n冷静理性的建筑师。\n`,
    'utf8'
  );

  const srv = createServer({ profilePath: path.join(tmpDir, 'diy-profile.json') });
  await new Promise((resolve) => srv.listen(0, '127.0.0.1', resolve));
  const { port } = srv.address();

  try {
    // Missing dirPath -> 400
    const missingRes = await httpRequest(port, 'POST', '/api/markdown-graph', { dirPath: '  ' });
    assert.strictEqual(missingRes.status, 400);
    assert.ok(missingRes.body.error.includes('路径'));

    // Non-existent dirPath -> 404
    const notFoundRes = await httpRequest(port, 'POST', '/api/markdown-graph', {
      dirPath: path.join(tmpDir, 'does-not-exist-vault'),
    });
    assert.strictEqual(notFoundRes.status, 404);
    assert.ok(notFoundRes.body.error.includes('找不到'));

    // Valid Obsidian vault -> 200
    const okRes = await httpRequest(port, 'POST', '/api/markdown-graph', {
      dirPath: vaultDir,
      includeGhostNodes: true,
      parseFrontmatterRelations: true,
    });
    assert.strictEqual(okRes.status, 200);
    assert.strictEqual(okRes.body.meta.source, 'obsidian');
    assert.ok(okRes.body.nodes.some((n) => n.label === '林知夏' && n.obsidianUrl.startsWith('obsidian://open')));
    assert.ok(okRes.body.nodes.some((n) => n.kind === 'ghost' && n.label === '未创建回忆'));
    assert.ok(okRes.body.edges.some((e) => e.type === 'relation' && e.label === '搭档'));
  } finally {
    await new Promise((resolve) => srv.close(resolve));
    fs.rmSync(tmpDir, { recursive: true, force: true });
  }
});

test('server.js POST /api/export-markdown exports ZIP (with optional Notion body enrichment) and local directory', async () => {
  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'notion-graph-export-'));
  const exportDir = path.join(tmpDir, 'exported-vault');
  const srv = createServer({ profilePath: path.join(tmpDir, 'diy-profile.json') });
  await new Promise((resolve) => srv.listen(0, '127.0.0.1', resolve));
  const { port } = srv.address();

  const p1Id = makeId('a');
  const p2Id = makeId('b');
  const sampleGraph = {
    title: '星海关系网',
    meta: { source: 'notion' },
    nodes: [
      { id: p1Id, rawId: p1Id, label: '林知夏', kind: 'page', group: '主角团', tags: ['天文'], notes: '简介' },
      { id: p2Id, rawId: p2Id, label: '沈砚青', kind: 'page', group: '星海社', notes: '建筑师' },
    ],
    edges: [{ id: 'e1', source: p1Id, target: p2Id, type: 'relation', label: '挚友' }],
  };

  const originalFetch = global.fetch;
  global.fetch = async (url) => {
    if (url.includes('aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa/children')) {
      return {
        ok: true,
        status: 200,
        headers: { get: () => null },
        text: async () =>
          JSON.stringify({
            results: [
              {
                type: 'callout',
                callout: {
                  icon: { type: 'emoji', emoji: '✨' },
                  rich_text: [{ plain_text: '来自 Notion 正文的星辰笔记' }],
                },
              },
            ],
            has_more: false,
          }),
      };
    }
    return {
      ok: true,
      status: 200,
      headers: { get: () => null },
      text: async () => JSON.stringify({ results: [], has_more: false }),
    };
  };

  try {
    // 1. Obsidian ZIP with Notion body enrichment
    const zipObs = await httpRawRequest(port, 'POST', '/api/export-markdown', {
      graph: JSON.parse(JSON.stringify(sampleGraph)),
      format: 'obsidian',
      includeNotionBody: true,
      notionToken: 'ntn_export_test',
    });
    assert.strictEqual(zipObs.status, 200);
    assert.strictEqual(zipObs.headers['content-type'], 'application/zip');
    assert.ok(zipObs.headers['content-disposition'].includes("filename*=UTF-8''"));
    assert.ok(zipObs.headers['content-disposition'].includes('.zip'));
    // PKZIP local file header magic bytes PK\x03\x04
    assert.strictEqual(zipObs.buffer[0], 0x50);
    assert.strictEqual(zipObs.buffer[1], 0x4b);
    assert.strictEqual(zipObs.buffer[2], 0x03);
    assert.strictEqual(zipObs.buffer[3], 0x04);
    // Store-method zip contains uncompressed UTF-8 callout from Notion enrichment
    const zipObsStr = zipObs.buffer.toString('utf8');
    assert.ok(zipObsStr.includes('> [!note]'));
    assert.ok(zipObsStr.includes('来自 Notion 正文的星辰笔记'));
    assert.ok(zipObsStr.includes('[[沈砚青]]'));

    // 2. Standard Markdown ZIP
    const zipMd = await httpRawRequest(port, 'POST', '/api/export-markdown', {
      graph: JSON.parse(JSON.stringify(sampleGraph)),
      format: 'markdown',
    });
    assert.strictEqual(zipMd.status, 200);
    assert.strictEqual(zipMd.headers['content-type'], 'application/zip');
    assert.strictEqual(zipMd.buffer[0], 0x50);
    assert.strictEqual(zipMd.buffer[1], 0x4b);
    assert.ok(zipMd.buffer.toString('utf8').includes('README.md'));

    // 3. Direct write to local targetDir
    const dirRes = await httpRequest(port, 'POST', '/api/export-markdown', {
      graph: JSON.parse(JSON.stringify(sampleGraph)),
      format: 'obsidian',
      targetDir: exportDir,
      includeNotionBody: true,
      notionToken: 'ntn_export_test',
    });
    assert.strictEqual(dirRes.status, 200);
    assert.strictEqual(dirRes.body.ok, true);
    assert.strictEqual(dirRes.body.mode, 'directory');
    assert.ok(dirRes.body.fileCount >= 3);
    assert.strictEqual(dirRes.body.targetDir, path.resolve(exportDir));
    const exportedNote = fs.readFileSync(path.join(exportDir, '主角团', '林知夏.md'), 'utf8');
    assert.ok(exportedNote.includes('> [!note]'));
    assert.ok(exportedNote.includes('来自 Notion 正文的星辰笔记'));
  } finally {
    global.fetch = originalFetch;
    await new Promise((resolve) => srv.close(resolve));
    fs.rmSync(tmpDir, { recursive: true, force: true });
  }
});

// ---------------------------------------------------------------------------
// Runner
// ---------------------------------------------------------------------------
(async () => {
  let passed = 0;
  let failed = 0;
  for (const { name, fn } of tests) {
    try {
      await fn();
      console.log(`  ✓ ${name}`);
      passed++;
    } catch (err) {
      console.error(`  ✗ ${name}`);
      console.error(`    ${err.stack || err.message}`);
      failed++;
    }
  }
  console.log(`\nResults: ${passed} passed, ${failed} failed (total ${tests.length})`);
  if (failed > 0) process.exit(1);
})();
