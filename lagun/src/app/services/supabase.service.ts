import { Injectable, InjectionToken, NgZone, inject } from '@angular/core';
import { createClient, SupabaseClient } from '@supabase/supabase-js';
import { environment } from '../../environments/environment';

export const WEB_AUTH_STORAGE_KEY = 'lagun-auth-token';

export const LAGUN_BROWSER_PLATFORM = new InjectionToken<'web' | 'tv'>(
  'LAGUN_BROWSER_PLATFORM',
  { factory: () => 'web' },
);

@Injectable({ providedIn: 'root' })
export class SupabaseService {
  private client: SupabaseClient;
  private ngZone = inject(NgZone);
  readonly platform = inject(LAGUN_BROWSER_PLATFORM);

  constructor() {
    this.client = createClient(
      environment.supabaseUrl,
      environment.supabaseAnonKey,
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

  run<T>(fn: () => T): T {
    return this.ngZone.run(fn);
  }
}
