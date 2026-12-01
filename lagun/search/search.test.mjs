import assert from 'node:assert/strict';
import test, { mock } from 'node:test';
import { spawnSync } from 'node:child_process';
import { mkdtempSync, rmSync, symlinkSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import handler from '../api/search.mjs';
import { reindex } from './reindex.mjs';

const alpha = '11111111-1111-4111-8111-111111111111';
const beta = '22222222-2222-4222-8222-222222222222';
const gamma = '33333333-3333-4333-8333-333333333333';
const updatedAt = '2026-11-30T12:00:00+00:00';
process.env.ELASTICSEARCH_URL = 'https://elastic.example';
process.env.ELASTICSEARCH_SEARCH_KEY = 'read-test';
process.env.ELASTICSEARCH_INDEX_KEY = 'index-test';
process.env.SUPABASE_URL = 'https://supabase.example';
process.env.SUPABASE_ANON_KEY = 'public-test';

test('rechaza parámetros o métodos inválidos sin consultar servicios', async () => {
  const fetch = mock.method(globalThis, 'fetch', () => { throw new Error('Solicitud inesperada.'); });
  try {
    const invalid = await handler.fetch(new Request('https://lagun.example/api/search?type=profiles&q=editor'));
    const post = await handler.fetch(new Request('https://lagun.example/api/search', { method: 'POST' }));
    assert.equal(invalid.status, 400);
    assert.equal(post.status, 405);
    assert.equal(fetch.mock.callCount(), 0);
  } finally {
    fetch.mock.restore();
  }
});

test('busca con tolerancia a errores y descarta publicaciones retiradas o desactualizadas', async () => {
  const fetch = mock.method(globalThis, 'fetch', async (url, options) => {
    if (url.hostname === 'elastic.example') {
      assert.equal(options.headers.Authorization, 'ApiKey read-test');
      assert.equal(url.pathname, '/lagun-publications/_search');
      const query = JSON.parse(options.body).query.bool;
      assert.deepEqual(query.filter, [{ term: { type: 'reviews' } }, { term: { group: 'ACCIÓN' } }]);
      assert.equal(query.must[0].multi_match.fuzziness, 'AUTO');
      return Response.json({ hits: { hits: [beta, alpha, gamma].map((id) => ({
        _source: { id, updated_at: updatedAt },
      })) } });
    }
    assert.equal(url.pathname, '/rest/v1/reviews');
    assert.equal(url.searchParams.get('status'), 'eq.published');
    assert.equal(url.searchParams.get('select'), 'id,updated_at');
    return Response.json([
      { id: alpha, updated_at: updatedAt },
      { id: gamma, updated_at: '2026-11-30T13:00:00+00:00' },
    ]);
  });
  try {
    const response = await handler.fetch(new Request('https://lagun.example/api/search?type=reviews&q=Gers&group=Acci%C3%B3n'));
    assert.equal(response.status, 200);
    assert.deepEqual(await response.json(), { ids: [alpha] });
    assert.equal(response.headers.get('cache-control'), 'no-store');
  } finally {
    fetch.mock.restore();
  }
});

test('indica indisponibilidad para que la PWA pueda buscar localmente', async () => {
  const fetch = mock.method(globalThis, 'fetch', async () => Response.json({}, { status: 502 }));
  try {
    const response = await handler.fetch(new Request('https://lagun.example/api/search?type=news&q=Gers'));
    assert.equal(response.status, 503);
    assert.equal(await response.text(), '{"error":"Búsqueda temporalmente no disponible."}');
  } finally {
    fetch.mock.restore();
  }
});

for (const bulkFails of [false, true]) {
  test(bulkFails ? 'conserva el índice activo ante un fallo de carga'
    : 'carga solo publicaciones públicas y actualiza el alias al terminar', async () => {
    const previous = 'lagun-publications-' + 'a'.repeat(24) + '-1';
    const requests = [];
    const fetch = mock.method(globalThis, 'fetch', async (url, options) => {
      if (url.hostname === 'supabase.example') {
        assert.equal(url.searchParams.get('status'), 'eq.published');
        if (url.pathname.endsWith('/reviews') || url.searchParams.has('id')) return Response.json([]);
        return Response.json([{ id: alpha, title: 'Gears', updated_at: updatedAt }]);
      }
      assert.equal(options.headers.Authorization, 'ApiKey index-test');
      const path = url.pathname;
      requests.push({ path, method: options.method });
      if (path === '/_alias/lagun-publications') return Response.json({ [previous]: {} });
      if (path.endsWith('/_bulk')) {
        const [, document] = options.body.trim().split('\n').map(JSON.parse);
        assert.equal(document.id, alpha);
        assert.equal(document.type, 'news');
        return Response.json({ errors: bulkFails });
      }
      if (path === '/_aliases') {
        const { actions } = JSON.parse(options.body);
        assert.deepEqual(actions[0], { remove_index: { index: previous } });
        assert.equal(actions[1].add.alias, 'lagun-publications');
      }
      return Response.json({ acknowledged: true });
    });
    try {
      if (bulkFails) {
        await assert.rejects(reindex(), /El índice activo se conserva/);
        assert.equal(requests.some((entry) => entry.path === '/_aliases'), false);
        assert.equal(requests.at(-1).method, 'DELETE');
      } else {
        await reindex();
        assert.equal(requests.at(-1).path, '/_aliases');
      }
    } finally {
      fetch.mock.restore();
    }
  });
}

test('ejecuta el indexador desde una ruta enlazada', () => {
  const directory = mkdtempSync(join(tmpdir(), 'lagun-search-cli-'));
  try {
    const launcher = join(directory, 'reindex.mjs');
    symlinkSync(fileURLToPath(new URL('./reindex.mjs', import.meta.url)), launcher);
    const result = spawnSync(process.execPath, [launcher], {
      encoding: 'utf8',
      env: { ...process.env, ELASTICSEARCH_URL: '' },
    });
    assert.equal(result.status, 1);
    assert.match(result.stderr, /Faltan las variables de Elasticsearch/);
  } finally {
    rmSync(directory, { recursive: true, force: true });
  }
});
