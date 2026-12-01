import { Injectable, InjectionToken, NgZone, inject } from '@angular/core';
import { createClient, SupabaseClient } from '@supabase/supabase-js';
import { supabaseConfig } from '../../environments/supabase-config';

export const WEB_AUTH_STORAGE_KEY = 'lagun-auth-token';

export const LAGUN_BROWSER_PLATFORM = new InjectionToken<'web' | 'tv'>(
  'LAGUN_BROWSER_PLATFORM',
  { factory: () => 'web' },
);

@Injectable({ providedIn: 'root' })
export class SupabaseService {
  private client: SupabaseClient;
  private publicClient?: SupabaseClient;
  private ngZone = inject(NgZone);
  readonly platform = inject(LAGUN_BROWSER_PLATFORM);

  constructor() {
    const { url, anonKey } = supabaseConfig();
    this.client = createClient(
      url,
      anonKey,
      {
        auth: {
          persistSession: true,
          autoRefreshToken: true,
          detectSessionInUrl: (url) =>
            (url.pathname === '/tv' || url.pathname.startsWith('/tv/')) ===
            (this.platform === 'tv'),
          storageKey: this.platform === 'tv' ? 'lagun-tv-auth-token' : WEB_AUTH_STORAGE_KEY,
          lock: async (name, acquireTimeout, fn) => await fn()
        },
        realtime: {
          params: {
            eventsPerSecond: 10,
          }
        }
      }
    );
  }

  get supabase(): SupabaseClient {
    return this.client;
  }

  get publicSupabase(): SupabaseClient {
    const { url, anonKey } = supabaseConfig();
    return this.publicClient ??= createClient(url, anonKey, {
      accessToken: async () => null,
    });
  }

  run<T>(fn: () => T): T {
    return this.ngZone.run(fn);
  }
}
