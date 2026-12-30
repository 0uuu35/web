const { fetchNotionGraph } = require('../lib/notion-service');

function parseOptionalJson(raw) {
  if (!raw || typeof raw !== 'string') return undefined;
  try {
    return JSON.parse(raw);
  } catch {
    return undefined;
  }
}

module.exports = async function handler(req, res) {
  res.setHeader('Access-Control-Allow-Origin', '*');
  res.setHeader('Access-Control-Allow-Methods', 'GET, POST, OPTIONS');
  res.setHeader('Access-Control-Allow-Headers', 'Content-Type, Authorization, X-Notion-Token');

  if (req.method === 'OPTIONS') {
    return res.status(204).end();
  }

  if (req.method === 'GET' && req.query?.health === '1') {
    return res.status(200).json({
      ok: true,
      mode: 'vercel',
      supportsDiyProfile: false,
      supportsLocalMarkdown: false,
      hasEnvToken: Boolean(process.env.NOTION_TOKEN),
      hasEnvDatabaseId: Boolean(process.env.NOTION_DATABASE_ID),
    });
  }

  try {
    let body = {};
    if (typeof req.body === 'string') {
      try {
        body = JSON.parse(req.body || '{}');
      } catch {
        const err = new Error('请求数据格式错误（需要 JSON）');
        err.status = 400;
        err.code = 'INVALID_JSON';
        throw err;
      }
    } else if (req.body && typeof req.body === 'object') {
      body = req.body;
    }
    const queryDbId = req.query?.databaseId;
    const queryDbIds = req.query?.databaseIds;
    const hasExplicitDb =
      body.databaseIds !== undefined ||
      body.databaseId !== undefined ||
      queryDbIds !== undefined ||
      queryDbId !== undefined;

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
        : req.query?.mentions === '1';
    const mapping =
      body.mapping !== undefined
        ? body.mapping
        : parseOptionalJson(req.query?.mapping);

    const graph = await fetchNotionGraph({
      token,
      databaseId,
      databaseIds,
      includeMentions,
      mapping,
    });

    return res.status(200).json(graph);
  } catch (err) {
    return res.status(err.status || 500).json({
      error: err.message || '同步 Notion 数据时发生未知错误',
      code: err.code || 'INTERNAL_ERROR',
    });
  }
};
