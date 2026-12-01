import { elasticClient, indexAlias, isPublicationId, sources, supabaseQuery } from '../search/backend.mjs';

const headers = { 'Cache-Control': 'no-store' };

export default {
  async fetch(request) {
    if (request.method !== 'GET') {
      return Response.json({ error: 'Método no permitido.' }, { status: 405, headers: { ...headers, Allow: 'GET' } });
    }
    const params = new URL(request.url).searchParams;
    const query = params.get('q')?.trim();
    const type = params.get('type');
    const group = params.get('group')?.trim().toUpperCase();
    const sort = params.get('sort') ?? 'relevancia';
    if (!query || query.length < 2 || query.length > 120 || !Object.hasOwn(sources, type) ||
        (group && group.length > 120) || !['relevancia', 'recientes', 'antiguos', 'mejor-score'].includes(sort)) {
      return Response.json({ error: 'Búsqueda inválida.' }, { status: 400, headers });
    }

    const filters = [{ term: { type } }];
    if (group) filters.push({ term: { group } });
    const ordering = {
      relevancia: [{ _score: 'desc' }, { date: 'desc' }],
      recientes: [{ date: 'desc' }],
      antiguos: [{ date: 'asc' }],
      'mejor-score': [{ rating: { order: 'desc', missing: '_last' } }, { date: 'desc' }],
    };

    try {
      const elastic = elasticClient(process.env.ELASTICSEARCH_SEARCH_KEY);
      const result = await elastic('/' + indexAlias + '/_search', 'POST', {
        size: 100,
        track_total_hits: false,
        _source: ['id', 'updated_at'],
        query: {
          bool: {
            filter: filters,
            must: [{ multi_match: {
              query,
              fields: ['title^5', 'excerpt^2', 'content'],
              fuzziness: 'AUTO',
              prefix_length: 1,
            } }],
            should: [{ match_phrase: { title: { query, boost: 8 } } }],
          },
        },
        sort: [...ordering[sort], { id: 'asc' }],
      });
      const matches = result.hits.hits.map((hit) => hit._source)
        .filter((item) => isPublicationId(item?.id));
      if (!matches.length) return Response.json({ ids: [] }, { headers });

      // Supabase decides current visibility even when Elasticsearch still holds an older copy.
      const ids = [...new Set(matches.map((item) => item.id))];
      const rows = await supabaseQuery(sources[type].table, {
        select: 'id,updated_at',
        id: 'in.(' + ids.join(',') + ')',
      });
      const published = new Map(rows.map((row) => [row.id, row.updated_at]));
      const current = matches.filter((item) =>
        published.has(item.id) && published.get(item.id) === item.updated_at);
      return Response.json({ ids: [...new Set(current.map((item) => item.id))] }, { headers });
    } catch {
      return Response.json({ error: 'Búsqueda temporalmente no disponible.' }, { status: 503, headers });
    }
  },
};
