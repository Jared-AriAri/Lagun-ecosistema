import { spawnSync } from 'node:child_process';
import { existsSync } from 'node:fs';
import { loadEnvFile } from 'node:process';
import { fileURLToPath } from 'node:url';

for (const filename of ['.env.search.local', '.env']) {
  const file = new URL('../' + filename, import.meta.url);
  if (existsSync(file)) loadEnvFile(fileURLToPath(file));
}

const [command, ...options] = process.argv.slice(2);
const url = process.env.SUPABASE_URL?.trim();
const key = process.env.SUPABASE_ANON_KEY?.trim();
const defines = [];

function isPublicKey(value) {
  if (value.startsWith('sb_publishable_')) return true;
  try {
    return JSON.parse(Buffer.from(value.split('.')[1], 'base64url')).role === 'anon';
  } catch {
    return false;
  }
}

if (url || key || process.env.VERCEL_ENV === 'production') {
  const endpoint = URL.canParse(url) ? new URL(url) : null;
  const local = endpoint && ['localhost', '127.0.0.1', '[::1]'].includes(endpoint.hostname);
  if (!endpoint || endpoint.username || endpoint.password || (!local && endpoint.protocol !== 'https:') ||
      !['https:', 'http:'].includes(endpoint.protocol) || !key || !isPublicKey(key)) {
    console.error('Configura SUPABASE_URL y una clave pública de Supabase en SUPABASE_ANON_KEY.');
    process.exit(1);
  }
  defines.push('--define', 'LAGUN_SUPABASE_URL=' + JSON.stringify(url));
  defines.push('--define', 'LAGUN_SUPABASE_ANON_KEY=' + JSON.stringify(key));
}

const cli = fileURLToPath(new URL('../node_modules/@angular/cli/bin/ng.js', import.meta.url));
const args = command === 'pwa' ? ['build', '--configuration=production'] : [command];
const result = spawnSync(process.execPath, [cli, ...args, ...defines, ...options], { stdio: 'inherit' });
if (result.error) {
  console.error(result.error.message);
  process.exit(1);
}
if (result.status !== 0) process.exit(result.status ?? 1);
if (command === 'pwa') await import('./serve-pwa.mjs');
