# LAGUN

Proyecto de la escuela.

This project was generated using [Angular CLI](https://github.com/angular/angular-cli) version 21.1.2.

## Development server

To start a local development server, run:

```bash
npm start
```

## PWA en localhost

Ejecuta `npm run start:pwa` desde esta carpeta y abre
[localhost:4201](http://localhost:4201). Este comando activa el service worker
con la configuración de producción en un puerto separado del servidor de
desarrollo. Espera a que aparezca `ngsw-worker.js` en **DevTools → Application
→ Service workers**. Para probar sin Internet, visita **Noticias**, marca
**Offline** en ese panel y recarga.

## Buscador editorial en producción

El endpoint público `GET /api/search` usa Elasticsearch para buscar en títulos,
resúmenes y contenido. Ordena por relevancia y admite errores de escritura y
variaciones de acentos. Supabase confirma que cada resultado siga publicado y
que su versión siga vigente. La PWA usa el filtro local cuando el endpoint no
responde o el dispositivo está sin Internet.

### Prueba local del buscador

Con una instancia de Elasticsearch disponible, guarda sus variables
(`ELASTICSEARCH_URL`, `ELASTICSEARCH_SEARCH_KEY`, `ELASTICSEARCH_INDEX_KEY`,
`SUPABASE_URL` y `SUPABASE_ANON_KEY`) en `.env.search.local`. El repositorio
ignora ese archivo. Desde `lagun`, ejecuta:

```bash
node --env-file=.env.search.local search/reindex.mjs
npm run start:pwa
```

Abre [Noticias en la PWA local](http://localhost:4201/news). El servidor de
vista previa ejecuta la misma API de búsqueda que Vercel. Si ya usas el
puerto 4201, puedes indicar otro con `PWA_PORT=4202`.

### Configuración en Vercel y GitHub

1. Crea un proyecto o despliegue de Elasticsearch accesible por HTTPS. Usa la
   URL del endpoint de Elasticsearch.
2. Crea dos API keys con permisos limitados al buscador. La clave de búsqueda
   requiere `read` sobre el alias `lagun-publications`. La clave de
   indexación requiere `manage`, `create_index` y `write` sobre
   `lagun-publications` y `lagun-publications-*`.
3. En Vercel, configura las variables `ELASTICSEARCH_URL`,
   `ELASTICSEARCH_SEARCH_KEY`, `SUPABASE_URL` y `SUPABASE_ANON_KEY` en el
   entorno de producción. La raíz del proyecto de Vercel es `lagun`.
4. En GitHub Actions, configura las variables `LAGUN_SEARCH_ENABLED=true`,
   `ELASTICSEARCH_URL`, `SUPABASE_URL` y `SUPABASE_ANON_KEY`. Guarda
   `ELASTICSEARCH_INDEX_KEY` como secreto. Usa la clave pública de Supabase.
5. En la rama predeterminada, ejecuta **LAGUN Search Index** manualmente para
   hacer la primera carga. La ejecución programada revisa los cambios cada
   15 minutos. El proceso solo cambia el alias público después de cargar todo
   el índice y conserva el índice activo si la carga falla.
6. Despliega en Vercel y prueba una búsqueda como visitante. Por ejemplo,
   `/api/search?type=news&q=Gers`. La API responde con hasta 100 identificadores
   de publicaciones ordenados con el criterio solicitado.

La compilación de Angular usa `SUPABASE_URL` y `SUPABASE_ANON_KEY`.
En local, los comandos de npm también leen `.env.search.local` y `.env`.
Las claves privadas de Elasticsearch se guardan en el servidor. Para
verificar el código localmente, ejecuta `node --test search/search.test.mjs`
y `npm test -- --watch=false` desde `lagun`. Para comprobar la PWA y su
service worker, sirve la salida de producción de `npm run build` en
`localhost` o por HTTPS.
