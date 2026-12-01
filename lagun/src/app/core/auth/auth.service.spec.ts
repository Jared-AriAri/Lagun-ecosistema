import type { Session } from '@supabase/supabase-js';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { type SupabaseService, WEB_AUTH_STORAGE_KEY } from '../../services/supabase.service';
import { AuthService, PlatformSessionOccupied } from './auth.service';

function createAuth(platform: 'web' | 'tv', admitted: boolean) {
  const session = {
    access_token: 'test-token',
    user: { id: 'test-user', email_confirmed_at: '2026-11-30' },
  } as Session;
  let storedSession: Session | null = null;
  const signInWithPassword = vi.fn(async () => {
    storedSession = session;
    return { data: { user: session.user, session }, error: null };
  });
  const signOut = vi.fn(async () => {
    storedSession = null;
    return { error: null };
  });
  const rpc = vi.fn(async () => ({
    data: admitted,
    error: null,
  }));
  const query = {
    select: () => query,
    eq: () => query,
    maybeSingle: async () => ({ data: { id: session.user.id, full_name: 'Perfil de prueba', role: 'reader' }, error: null }),
  };
  const service = new AuthService({
    platform,
    supabase: {
      rpc,
      from: () => query,
      auth: {
        getSession: async () => ({ data: { session: storedSession }, error: null }),
        onAuthStateChange: () => {},
        signInWithPassword,
        signOut,
      },
    },
  } as unknown as SupabaseService);
  return { service, session, rpc, signInWithPassword, signOut };
}

describe('Cupos de sesión de LAGUN', () => {
  it('rechaza un segundo ingreso en TV y revoca solo el intento local', async () => {
    const { service, rpc, signOut } = createAuth('tv', false);

    await expect(service.signIn('demo@example.test', 'clave-de-pruebas'))
      .rejects.toBeInstanceOf(PlatformSessionOccupied);

    expect(service.sessionSnapshot()).toBeNull();
    expect(rpc).toHaveBeenCalledWith('lagun_claim_platform_session', { p_platform: 'tv' });
    expect(signOut).toHaveBeenCalledWith({ scope: 'local' });
  });

  it('mantiene la sesión web admitida y libera solo esa sesión al salir', async () => {
    const { service, session, rpc, signInWithPassword, signOut } = createAuth('web', true);

    await service.signIn('demo@example.test', 'clave-de-pruebas');
    expect(service.sessionSnapshot()).toBe(session);
    expect(rpc).toHaveBeenCalledWith('lagun_claim_platform_session', { p_platform: 'web' });
    await expect(service.signIn('demo@example.test', 'clave-de-pruebas'))
      .rejects.toThrow('Ya tienes una sesión');
    expect(signInWithPassword).toHaveBeenCalledTimes(1);

    expect(await service.signOut()).toBe(true);
    expect(signOut).toHaveBeenCalledWith({ scope: 'local' });
    expect(service.sessionSnapshot()).toBeNull();
  });
});

describe('Perfil de la PWA sin conexión', () => {
  afterEach(() => {
    vi.restoreAllMocks();
    localStorage.removeItem(WEB_AUTH_STORAGE_KEY);
    localStorage.removeItem('lagun-offline-profile');
  });

  it('recupera el nombre al recargar sin conceder una sesión autenticada', async () => {
    const { service, session } = createAuth('web', true);
    await service.signIn('demo@example.test', 'clave-de-pruebas');
    localStorage.setItem(WEB_AUTH_STORAGE_KEY, JSON.stringify(session));
    vi.spyOn(navigator, 'onLine', 'get').mockReturnValue(false);

    const reloaded = createAuth('web', true);
    await reloaded.service.init();
    expect(reloaded.service.offlineProfileSnapshot()).toEqual({
      id: session.user.id,
      full_name: 'Perfil de prueba',
    });
    expect(reloaded.service.isLoggedInSnapshot()).toBe(false);
    expect(reloaded.service.editorIdentity()).toBeNull();
    expect(reloaded.rpc).not.toHaveBeenCalled();

    localStorage.setItem(WEB_AUTH_STORAGE_KEY, JSON.stringify({ user: { id: 'another-user' } }));
    expect(reloaded.service.offlineProfileSnapshot()).toBeNull();
  });

  it('retira el perfil guardado al cerrar sesión', async () => {
    const { service, session } = createAuth('web', true);
    await service.signIn('demo@example.test', 'clave-de-pruebas');
    expect(await service.signOut()).toBe(true);
    localStorage.setItem(WEB_AUTH_STORAGE_KEY, JSON.stringify(session));
    vi.spyOn(navigator, 'onLine', 'get').mockReturnValue(false);
    expect(service.offlineProfileSnapshot()).toBeNull();
  });
});
