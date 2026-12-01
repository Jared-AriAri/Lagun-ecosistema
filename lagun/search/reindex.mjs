import { createHash } from 'node:crypto';
import { existsSync, realpathSync } from 'node:fs';
import { pathToFileURL } from 'node:url';
import { elasticClient, indexAlias, isPublicationId, sources, supabaseQuery } from './backend.mjs';

const textField = { type: 'text', analyzer: 'lagun_text' };
const configuration = {
  settings: {
    analysis: {
      analyzer: {
        lagun_text: {
          type: 'custom', tokenizer: 'standard',
          char_filter: ['html_strip'], filter: ['lowercase', 'asciifolding'],
        },
      },
    },
  },
  mappings: {
    dynamic: 'strict',
    properties: {
      id: { type: 'keyword' }, type: { type: 'keyword' }, group: { type: 'keyword' },
      title: textField, excerpt: textField, content: textField,
      date: { type: 'date' }, updated_at: { type: 'date' }, rating: { type: 'float' },
    },
  },
};

async function readPublished(type, source) {
  const documents = [];
  let lastId;
  while (true) {
    const rows = await supabaseQuery(source.table, {
      select: source.columns,
      order: 'id.asc',
      limit: '100',
      ...(lastId ? { id: 'gt.' + lastId } : {}),
    });
    if (!Array.isArray(rows)) throw new Error('Respuesta inesperada de Supabase.');
    if (!rows.length) return documents;
    for (const row of rows) {
      if (!isPublicationId(row.id)) throw new Error('Identificador de publicación inválido.');
      const relation = row[source.group];
      const label = Array.isArray(relation) ? relation[0]?.name : relation?.name;
      documents.push({
        id: row.id, type, group: (label || 'General').trim().toUpperCase(),
        title: row.title, excerpt: row.excerpt, content: row.content,
        date: type === 'news' ? row.published_at || row.created_at : row.updated_at || row.created_at,
        updated_at: row.updated_at ?? null, rating: row.rating ?? null,
      });
    }
    const nextId = rows.at(-1).id;
    if (nextId === lastId) throw new Error('La paginación de Supabase no avanzó.');
    lastId = nextId;
  }
}

export async function reindex() {
  const elastic = elasticClient(process.env.ELASTICSEARCH_INDEX_KEY);
  const documents = (await Promise.all(Object.entries(sources).map(([type, source]) =>
    readPublished(type, source)))).flat();
  const digest = createHash('sha256').update(JSON.stringify({ configuration, documents })).digest('hex').slice(0, 24);
  const current = Object.keys(await elastic('/_alias/' + indexAlias).catch((error) => {
    if (error.status === 404) return {};
    throw error;
  }));
  if (current.length === 1 && current[0].startsWith(indexAlias + '-' + digest + '-')) {
    console.log('El índice ya refleja las ' + documents.length + ' publicaciones.');
    return;
  }

  const next = indexAlias + '-' + digest + '-' + Date.now();
  await elastic('/' + next, 'PUT', configuration);
  try {
    for (let offset = 0; offset < documents.length; offset += 100) {
      const batch = documents.slice(offset, offset + 100);
      const body = batch.flatMap((document) => [
        JSON.stringify({ index: { _id: document.type + ':' + document.id } }),
        JSON.stringify(document),
      ]).join('\n') + '\n';
      const result = await elastic('/' + next + '/_bulk?refresh=wait_for', 'POST', body, 'application/x-ndjson');
      if (result.errors) throw new Error('Algunas publicaciones no se pudieron indexar. El índice activo se conserva.');
    }
  } catch (error) {
    await elastic('/' + next, 'DELETE').catch(() => {});
    throw error;
  }

  const managedIndex = new RegExp('^' + indexAlias + '-[a-f0-9]{24}-[0-9]+$');
  const actions = current.map((index) => managedIndex.test(index)
    ? { remove_index: { index } }
    : { remove: { index, alias: indexAlias, must_exist: true } });
  actions.push({ add: { index: next, alias: indexAlias } });
  const result = await elastic('/_aliases', 'POST', { actions });
  if (!result.acknowledged || result.errors) throw new Error('Elasticsearch no confirmó el cambio de índice.');
  console.log('Índice actualizado con ' + documents.length + ' publicaciones.');
}

const entry = process.argv[1];
if (entry && existsSync(entry) && import.meta.url === pathToFileURL(realpathSync(entry)).href) {
  reindex().catch((error) => {
    console.error(error.message);
    process.exitCode = 1;
  });
}
