// Local stand-in for the API gateway, used by `just dev` and the e2e tests. NEVER deployed.
// - /bff/*                 BFF session endpoints (cookie session; the browser never sees tokens)
// - /api/example-items     same contract as the dotnet-api template (its docs/api/openapi.json)
// Set API_URL to use a real gateway/BFF instead (see proxy.conf.mjs).
import { randomUUID } from 'node:crypto';
import { createServer } from 'node:http';
import { parseArgs } from 'node:util';

const { values } = parseArgs({ options: { port: { type: 'string' } } });
const port = Number(values.port ?? process.env.MOCK_API_PORT ?? '5200');
const ITEMS = '/api/example-items';

/** @type {{ id: string; name: string; status: 'new' | 'done'; createdAt: string; completedAt: string | null }[]} */
const items = [
  item('Pierwszy element', 'new', '2026-01-02T10:00:00Z'),
  item('Drugi element', 'done', '2026-01-01T10:00:00Z'),
];

/** @param {string} name @param {'new' | 'done'} status @param {string} createdAt */
function item(name, status, createdAt) {
  return {
    id: randomUUID(),
    name,
    status,
    createdAt,
    completedAt: status === 'done' ? createdAt : null,
  };
}

/** @param {import('node:http').ServerResponse} res @param {number} status @param {unknown} [body] */
function send(res, status, body, type = 'application/json') {
  res.writeHead(status, body === undefined ? {} : { 'content-type': type });
  res.end(body === undefined ? undefined : JSON.stringify(body));
}

/** @param {import('node:http').ServerResponse} res @param {number} status @param {string} title */
function problem(res, status, title, extra = {}) {
  send(res, status, { status, title, ...extra }, 'application/problem+json');
}

/** @param {import('node:http').IncomingMessage} req @returns {Promise<Record<string, unknown>>} */
async function readJson(req) {
  let raw = '';
  for await (const chunk of req) raw += chunk;
  try {
    const parsed = JSON.parse(raw || '{}');
    return typeof parsed === 'object' && parsed !== null ? parsed : {};
  } catch {
    return {};
  }
}

/** @param {import('node:http').IncomingMessage} req @param {import('node:http').ServerResponse} res */
async function handle(req, res) {
  const url = new URL(req.url ?? '/', 'http://localhost');
  const path = url.pathname.replace(/\/$/, '');
  const method = req.method ?? 'GET';

  if (path === '/healthz') return send(res, 200, { status: 'ok' });
  if (path === '/bff/user') {
    return send(res, 200, [
      { type: 'sub', value: 'dev-user' },
      { type: 'name', value: 'Jan Developer' },
    ]);
  }
  if (path === '/bff/login' || path === '/bff/logout') {
    const returnUrl = url.searchParams.get('returnUrl') ?? '/';
    res.writeHead(302, {
      location: returnUrl.startsWith('/') && !returnUrl.startsWith('//') ? returnUrl : '/',
    });
    return res.end();
  }

  if (path === ITEMS && method === 'GET') {
    return send(
      res,
      200,
      [...items].sort((a, b) => b.createdAt.localeCompare(a.createdAt)),
    );
  }
  if (path === ITEMS && method === 'POST') {
    const body = await readJson(req);
    return create(res, typeof body['name'] === 'string' ? body['name'] : '');
  }

  const match = new RegExp(`^${ITEMS}/([^/]+)(/complete)?$`).exec(path);
  const found = match ? items.find((i) => i.id === match[1]) : undefined;
  if (match && !found) return problem(res, 404, 'Not found', { code: 'example_item.not_found' });
  if (found && !match?.[2] && method === 'GET') return send(res, 200, found);
  if (found && match?.[2] && method === 'POST') {
    if (found.status === 'done') {
      return problem(res, 409, 'The item is already done.', { code: 'example_item.already_done' });
    }
    found.status = 'done';
    found.completedAt = new Date().toISOString();
    return send(res, 204);
  }
  return problem(res, 404, 'Not found');
}

/** @param {import('node:http').ServerResponse} res @param {string} name */
function create(res, name) {
  const trimmed = name.trim();
  if (trimmed === '') {
    return problem(res, 400, 'One or more validation errors occurred.', {
      errors: { Name: ['The Name field is required.'] },
    });
  }
  const created = item(trimmed, 'new', new Date().toISOString());
  items.push(created);
  res.setHeader('location', `${ITEMS}/${created.id}`);
  return send(res, 201, created);
}

createServer((req, res) => {
  handle(req, res).catch((error) => problem(res, 500, String(error)));
}).listen(port, '127.0.0.1', () => {
  console.log(`[dev-api-mock] http://localhost:${String(port)} (BFF + example API)`);
});
