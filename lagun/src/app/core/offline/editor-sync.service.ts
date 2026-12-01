import { Injectable, inject, signal } from '@angular/core';
import { createClient, type SupabaseClient } from '@supabase/supabase-js';
import { supabaseConfig } from '../../../environments/supabase-config';
import { AuthService } from '../auth/auth.service';
import { EditorStorage, type EditorialChange } from './editor-storage';

type Failure = { status?: number };

@Injectable({ providedIn: 'root' })
export class EditorSyncService {
    private auth = inject(AuthService);
    private storage = inject(EditorStorage);
    private running?: Promise<void>;
    private started = false;

    readonly pending = signal<EditorialChange[]>([]);
    readonly syncing = signal(false);
    readonly synced = signal(0);
    readonly online = signal(navigator.onLine);

    start(): void {
        if (this.started) return;
        this.started = true;
        window.addEventListener('offline', () => this.online.set(false));
        window.addEventListener('online', () => {
            this.online.set(true);
            void this.sync();
        });
        document.addEventListener('visibilitychange', () => {
            if (document.visibilityState === 'visible') void this.sync();
        });
        this.auth.profileChanges().subscribe(() => {
            this.pending.set([]);
            void this.refresh().then(() => {
                if (this.pending().some((change) => !change.problem)) void this.sync();
            });
        });
        window.setInterval(() => {
            if (document.visibilityState === 'visible' && this.pending().some((change) => !change.problem)) {
                void this.sync();
            }
        }, 30_000);
        void this.sync();
    }

    async enqueue(change: EditorialChange): Promise<void> {
        await this.storage.add(change);
        await this.refresh();
        void this.sync();
    }

    async discard(change: EditorialChange): Promise<void> {
        if (change.owner !== this.auth.editorIdentity()?.id || !change.problem) return;
        await this.storage.remove(change.key);
        await this.refresh();
    }

    private async refresh(): Promise<void> {
        const owner = this.auth.editorIdentity()?.id;
        const changes = owner ? await this.storage.pending(owner).catch(() => []) : [];
        if (owner === this.auth.editorIdentity()?.id) this.pending.set(changes);
    }

    sync(): Promise<void> {
        if (!this.online()) return Promise.resolve();
        return this.running ??= this.drain().catch(() => {
            // Transport and local storage failures leave the original changes in the queue.
        }).finally(() => {
            this.running = undefined;
            this.syncing.set(false);
            void this.refresh();
        });
    }

    private async drain(): Promise<void> {
        const session = await this.auth.sessionForSync();
        const owner = session?.user.id;
        if (!session || !owner || this.auth.editorIdentity()?.id !== owner) return;

        // Pin these operations to the verified account even if a tab signs in as someone else.
        const { url, anonKey } = supabaseConfig();
        const client = createClient(url, anonKey, {
            accessToken: async () => session.access_token,
        });
        const send = async () => {
            for (const change of await this.storage.pending(owner)) {
                if (!this.online() || this.auth.sessionSnapshot()?.user.id !== owner) break;
                if (change.problem) continue;

                this.syncing.set(true);
                const outcome = await this.sendChange(client, change);
                if (outcome === 'retry') break;
                if (outcome) {
                    await this.storage.mark(change, outcome);
                } else {
                    await this.storage.remove(change.key);
                    this.synced.update((count) => count + 1);
                }
            }
        };
        if (navigator.locks) {
            await navigator.locks.request('lagun-editor-sync:' + owner, send);
        } else {
            await send();
        }
    }

    private async sendChange(client: SupabaseClient, change: EditorialChange): Promise<string | null> {
        const values = { ...change.values };
        if (change.cover) {
            const extension = change.cover.name.match(/\.[a-z0-9]{1,8}$/i)?.[0]?.toLowerCase() ?? '';
            const folder = change.table === 'reviews' ? 'reviews' : 'news';
            // A stable upload path makes a retry safe after losing the response.
            const path = folder + '/' + change.operationId + extension;
            const bucket = client.storage.from('media');
            const { error } = await bucket.upload(path, change.cover);
            if (error && !['409', 'Duplicate', 'ResourceAlreadyExists', 'KeyAlreadyExists']
                .includes(String(error.statusCode)) && error.status !== 409) {
                return this.failure({ status: error.status });
            }
            values['cover_image_url'] = bucket.getPublicUrl(path).data.publicUrl;
        }

        if (change.baseVersion === null) {
            const result = await client.from(change.table).upsert(
                { ...values, id: change.id, author_id: change.owner },
                { onConflict: 'id', ignoreDuplicates: true },
            );
            return result.error ? this.failure({ ...result.error, status: result.status }) : null;
        }

        const result = await client.from(change.table).update(values)
            .eq('id', change.id).eq('updated_at', change.baseVersion).select('id').maybeSingle();
        if (result.error) return this.failure({ ...result.error, status: result.status });
        if (result.data) return null;

        // A previous attempt may have reached Supabase even if its response was lost.
        const existing = await client.from(change.table)
            .select(Object.keys(values).join(',')).eq('id', change.id).maybeSingle();
        if (existing.error) return this.failure({ ...existing.error, status: existing.status });
        const stored = existing.data as unknown as Record<string, unknown> | null;
        if (stored && Object.entries(values).every(([field, value]) => {
            const actual = stored[field];
            if (field === 'published_at' && typeof actual === 'string' && typeof value === 'string') {
                return Date.parse(actual) === Date.parse(value);
            }
            return actual === value;
        })) return null;

        return 'La publicación cambió en el servidor. Revisa la versión actual antes de guardar de nuevo.';
    }

    private failure(error: Failure): string {
        const status = error.status ?? 0;
        if (!status || status === 401 || status === 408 || status === 429 || status >= 500) return 'retry';
        return 'Supabase rechazó el cambio. Revisa tus permisos o los datos de la publicación.';
    }
}
