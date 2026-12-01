export const indexAlias = 'lagun-publications';
export const sources = {
  news: {
    table: 'news_articles',
    columns: 'id,title,excerpt,content,updated_at,created_at,published_at,news_categories!news_articles_category_id_fkey(name)',
    group: 'news_categories',
  },
  reviews: {
    table: 'reviews',
    columns: 'id,title,excerpt,content,updated_at,created_at,rating,game_genres!reviews_genre_id_fkey(name)',
    group: 'game_genres',
  },
};
export const isPublicationId = (value) => typeof value === 'string' &&
  /^[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i.test(value);

export async function readJson(baseUrl, path, options) {
  const response = await fetch(new URL(path, baseUrl), {
    signal: AbortSignal.timeout(8_000),
    ...options,
  });
  if (!response.ok) {
    throw Object.assign(new Error('Respuesta HTTP ' + response.status), { status: response.status });
  }
  return response.json();
}

export function supabaseQuery(table, filters) {
  const params = new URLSearchParams({ ...filters, status: 'eq.published' });
  if (!process.env.SUPABASE_URL || !process.env.SUPABASE_ANON_KEY) {
    throw new Error('Faltan las variables públicas de Supabase.');
  }
  return readJson(process.env.SUPABASE_URL, '/rest/v1/' + table + '?' + params, {
    headers: { apikey: process.env.SUPABASE_ANON_KEY },
  });
}

export function elasticClient(key) {
  if (!process.env.ELASTICSEARCH_URL || !key) {
    throw new Error('Faltan las variables de Elasticsearch.');
  }
  return (path, method = 'GET', body, contentType = 'application/json') =>
    readJson(process.env.ELASTICSEARCH_URL, path, {
      method,
      headers: { Authorization: 'ApiKey ' + key, 'Content-Type': contentType },
      body: body === undefined || contentType === 'application/x-ndjson' ? body : JSON.stringify(body),
    });
}
