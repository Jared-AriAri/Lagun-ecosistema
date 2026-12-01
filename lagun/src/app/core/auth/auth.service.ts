import { Injectable } from '@angular/core';
import { BehaviorSubject } from 'rxjs';
import type {
  Session,
  User,
} from '@supabase/supabase-js';
import { SupabaseService, WEB_AUTH_STORAGE_KEY } from '../../services/supabase.service';

export type AppRole = 'reader' | 'writer' | 'admin' | 'superadmin';

const OFFLINE_EDITOR = 'lagun-offline-editor';
const OFFLINE_PROFILE = 'lagun-offline-profile';
export type EditorIdentity = { id: string; isAdmin: boolean };

export class PlatformSessionOccupied extends Error {}

export type Profile = {
  id: string;
  full_name: string | null;
  avatar_url: string | null;
  bio: string | null;
  is_active: boolean;
  role: AppRole;
};

@Injectable({ providedIn: 'root' })
export class AuthService {
  private session$ = new BehaviorSubject<Session | null>(null);
  private role$ = new BehaviorSubject<AppRole>('reader');
  private profile$ = new BehaviorSubject<Profile | null>(null);
  private ready$ = new BehaviorSubject<boolean>(false);
  private initialization?: Promise<void>;
  private signingIn = false;

  constructor(private supa: SupabaseService) { }

  init(): Promise<void> {
    return this.initialization ??= this.initializeSession();
  }

  private async initializeSession(): Promise<void> {
    this.ready$.next(false);
    const client = this.supa.supabase;

    try {
      await this.restoreSession();
    } finally {
      this.ready$.next(true);
    }

    client.auth.onAuthStateChange((event, session) => {
      if (event === 'SIGNED_OUT') {
        this.clearOfflineIdentity();
        this.clearSession();
      } else if (event === 'TOKEN_REFRESHED' &&
                 session && this.session$.value?.user.id === session.user.id) {
        this.session$.next(session);
      } else if (event === 'SIGNED_IN' && !this.signingIn &&
                 session?.access_token !== this.session$.value?.access_token) {
        // Run the RPC outside the Supabase auth callback.
        setTimeout(() => {
          if (!this.signingIn) void this.restoreSession();
        }, 0);
      }
    });
  }

  private clearSession(): void {
    this.session$.next(null);
    this.role$.next('reader');
    this.profile$.next(null);
  }

  private async restoreSession(): Promise<void> {
    if (this.supa.platform === 'web' && navigator.onLine === false) return;

    try {
      const { data, error } = await this.supa.supabase.auth.getSession();
      if (error || !data.session) {
        if (!data.session && !error) this.clearOfflineIdentity();
        this.clearSession();
        return;
      }
      await this.acceptSession(data.session, false);
    } catch {
      // Keep the cached Auth session for a later attempt on network failure.
      this.clearSession();
    }
  }

  private async acceptSession(session: Session, newAttempt: boolean): Promise<void> {
    const client = this.supa.supabase;
    try {
      const { data, error } = await client.rpc('lagun_claim_platform_session', {
        p_platform: this.supa.platform,
      });
      // Clients and the migration can be deployed independently.
      if (error && error.code !== 'PGRST202') throw error;
      if (!error && data !== true) {
        const label = this.supa.platform === 'tv' ? 'en Smart TV' : 'web';
        throw new PlatformSessionOccupied(
          `Ya hay una sesión ${label} activa. Ciérrala en el otro dispositivo e inténtalo de nuevo.`,
        );
      }
    } catch (error) {
      if (newAttempt || error instanceof PlatformSessionOccupied) {
        const { data } = await client.auth.getSession();
        if (data.session?.access_token === session.access_token) {
          await client.auth.signOut({ scope: 'local' });
        }
      }
      if (error instanceof PlatformSessionOccupied) {
        this.clearOfflineIdentity();
        throw error;
      }
      throw new Error('No se pudo verificar la sesión. Inténtalo de nuevo.');
    }

    const { data } = await client.auth.getSession();
    if (data.session?.access_token !== session.access_token) {
      throw new Error('La sesión cambió. Inténtalo de nuevo.');
    }
    this.session$.next(session);
    await this.refreshFromSession(session);
  }

  private async authenticate<T>(action: () => Promise<T>): Promise<T> {
    if (this.signingIn) throw new Error('Ya hay un inicio de sesión en curso.');
    this.signingIn = true;
    try {
      const { data } = await this.supa.supabase.auth.getSession();
      if (data.session) {
        await this.acceptSession(data.session, false);
        throw new Error('Ya tienes una sesión en este navegador. Ciérrala para cambiar de cuenta.');
      }
      return await action();
    } finally {
      this.signingIn = false;
    }
  }

  editorIdentity(): EditorIdentity | null {
    const profile = this.profileSnapshot();
    if (profile && ['writer', 'admin', 'superadmin'].includes(profile.role) && profile.is_active !== false) {
      return { id: profile.id, isAdmin: profile.role === 'admin' || profile.role === 'superadmin' };
    }
    if (this.supa.platform !== 'web' || navigator.onLine !== false) return null;

    // Local access to the editor does not authorize synchronization.
    return this.readOfflineIdentity<EditorIdentity>(OFFLINE_EDITOR);
  }

  offlineProfileSnapshot(): Pick<Profile, 'id' | 'full_name'> | null {
    return this.readOfflineIdentity<Pick<Profile, 'id' | 'full_name'>>(OFFLINE_PROFILE);
  }

  private readOfflineIdentity<T extends { id: string }>(key: string): T | null {
    if (this.supa.platform !== 'web' || navigator.onLine !== false) return null;
    try {
      const saved = JSON.parse(localStorage.getItem(key) ?? 'null') as T | null;
      const session = JSON.parse(localStorage.getItem(WEB_AUTH_STORAGE_KEY) ?? 'null');
      return saved && session?.user?.id === saved.id ? saved : null;
    } catch {
      return null;
    }
  }

  async sessionForSync(): Promise<Session | null> {
    await this.init();
    const { data, error } = await this.supa.supabase.auth.getSession();
    if (error || !data.session) return null;
    if (this.session$.value?.access_token !== data.session.access_token) {
      await this.acceptSession(data.session, false);
    }
    return this.session$.value;
  }

  private clearOfflineIdentity(): void {
    if (this.supa.platform !== 'web') return;
    try {
      localStorage.removeItem(OFFLINE_EDITOR);
      localStorage.removeItem(OFFLINE_PROFILE);
    } catch {}
  }

  sessionSnapshot(): Session | null {
    return this.session$.value;
  }

  isLoggedInSnapshot(): boolean {
    return !!this.session$.value?.user?.id;
  }

  async isLoggedIn(): Promise<boolean> {
    await this.init();
    return this.isLoggedInSnapshot();
  }

  roleSnapshot(): AppRole {
    return this.role$.value;
  }

  profileSnapshot(): Profile | null {
    return this.profile$.value;
  }

  isReadySnapshot(): boolean {
    return this.ready$.value;
  }

  sessionChanges() {
    return this.session$.asObservable();
  }

  roleChanges() {
    return this.role$.asObservable();
  }

  profileChanges() {
    return this.profile$.asObservable();
  }

  readyChanges() {
    return this.ready$.asObservable();
  }

  async currentUser(): Promise<User | null> {
    if (!await this.isLoggedIn()) return null;
    const { data, error } = await this.supa.supabase.auth.getUser();
    if (error) return null;
    return data.user;
  }

  async signIn(email: string, password: string) {
    return this.authenticate(async () => {
      const client = this.supa.supabase;
      const { data, error } = await client.auth.signInWithPassword({ email, password });
      if (error) throw new Error(this.mapAuthError(error.message));
      if (!data.session || !data.user) {
        await client.auth.signOut({ scope: 'local' });
        throw new Error('No se pudo validar la sesión.');
      }
      if (!data.user.email_confirmed_at) {
        await client.auth.signOut({ scope: 'local' });
        throw new Error('Debes confirmar tu correo antes de iniciar sesión.');
      }
      await this.acceptSession(data.session, true);
      return data;
    });
  }

  async signInWithPasskey() {
    return this.authenticate(async () => {
      const { data, error } = await (this.supa.supabase.auth as any).signInWithPasskey();
      if (error) throw new Error(this.mapAuthError(error.message));
      if (!data.session) throw new Error('No se pudo validar la sesión.');
      await this.acceptSession(data.session, true);
      return data;
    });
  }

  async notifyLogin(email: string) {
    try {
      await this.supa.supabase.functions.invoke('send-login-notification', {
        body: { email }
      });
    } catch (e) {
      console.warn('Error enviando notificación de login:', e);
    }
  }

  async signUp(email: string, password: string, fullName: string) {
    return this.authenticate(async () => {
      const { data, error } = await this.supa.supabase.auth.signUp({
        email,
        password,
        options: {
          emailRedirectTo: this.supa.platform === 'tv'
            ? 'https://lagun.vercel.app/tv/login'
            : 'https://lagun.vercel.app/login',
          data: { full_name: fullName },
        },
      });
      if (error) throw new Error(this.mapAuthError(error.message));
      if (data.session) await this.acceptSession(data.session, true);
      return data;
    });
  }

  async signOut(): Promise<boolean> {
    try {
      const { error } = await this.supa.supabase.auth.signOut({ scope: 'local' });
      if (error) return false;
      this.clearOfflineIdentity();
      this.clearSession();
      return true;
    } catch {
      return false;
    }
  }

  async refreshRole(): Promise<Profile | null> {
    // Simplificado: usamos la sesión que ya tenemos en memoria
    return await this.refreshFromSession(this.session$.value);
  }

  async resendConfirmationEmail(email: string) {
    const { error } = await this.supa.supabase.auth.resend({
      type: 'signup',
      email,
    });

    if (error) {
      throw new Error(error.message || 'Error al reenviar el correo.');
    }
  }

  public async refreshFromSession(session: Session | null): Promise<Profile | null> {
    const uid = session?.user?.id ?? null;
    if (!uid) {
      this.role$.next('reader');
      this.profile$.next(null);
      return null;
    }

    const { data, error } = await this.supa.supabase
      .from('profiles')
      .select('id, full_name, avatar_url, bio, is_active, role')
      .eq('id', uid)
      .maybeSingle();

    if (this.session$.value?.user.id !== uid) return null;
    if (error || !data) {
      this.role$.next('reader');
      this.profile$.next(null);
      return null;
    }

    const profile = (data as unknown) as Profile;

    if (this.supa.platform === 'web') {
      this.clearOfflineIdentity();
      try {
        localStorage.setItem(OFFLINE_PROFILE, JSON.stringify({
          id: profile.id,
          full_name: profile.full_name ?? null,
        }));
        if (profile.is_active !== false && ['writer', 'admin', 'superadmin'].includes(profile.role)) {
          localStorage.setItem(OFFLINE_EDITOR, JSON.stringify({
            id: profile.id,
            isAdmin: profile.role === 'admin' || profile.role === 'superadmin',
          }));
        }
      } catch {}
    }

    this.profile$.next(profile);
    this.role$.next(profile.role ?? 'reader');

    return profile;
  }

  private mapAuthError(message: string): string {
    const msg = (message || '').toLowerCase();
    if (msg.includes('email not confirmed')) return 'Confirma tu correo.';
    if (msg.includes('invalid login credentials') || msg.includes('invalid credentials')) return 'Correo o contraseña incorrectos.';
    if (msg.includes('user already registered') || msg.includes('already registered')) return 'Ese correo ya está registrado.';
    return message || 'Ocurrió un error de autenticación.';
  }
}
