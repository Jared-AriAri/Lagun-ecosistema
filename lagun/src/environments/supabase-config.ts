import { environment } from './environment';

declare const LAGUN_SUPABASE_URL: string | undefined;
declare const LAGUN_SUPABASE_ANON_KEY: string | undefined;

export function supabaseConfig() {
  return {
    url: typeof LAGUN_SUPABASE_URL === 'string' ? LAGUN_SUPABASE_URL : environment.supabaseUrl,
    anonKey: typeof LAGUN_SUPABASE_ANON_KEY === 'string'
      ? LAGUN_SUPABASE_ANON_KEY
      : environment.supabaseAnonKey,
  };
}
