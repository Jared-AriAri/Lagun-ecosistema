import { Component, OnInit, OnDestroy, inject, ChangeDetectorRef, NgZone, effect } from '@angular/core';
import { CommonModule } from '@angular/common';
import { SupabaseService } from '../../../services/supabase.service';
import { NewsModalComponent } from '../components/news-modal/news-modal.component';
import { ReviewModalComponent } from '../components/review-modal/review-modal.component';
import { AuthService } from '../../../core/auth/auth.service';
import { EditorStorage, type EditorialChange, type EditorialTable } from '../../../core/offline/editor-storage';
import { EditorSyncService } from '../../../core/offline/editor-sync.service';
import { NewsService } from '../../../services/news.service';
import { ReviewService } from '../../../services/review.service';
import { RealtimeChannel } from '@supabase/supabase-js';

@Component({
    selector: 'app-writer',
    standalone: true,
    imports: [
        CommonModule,
        NewsModalComponent,
        ReviewModalComponent
    ],
    templateUrl: './writer.page.html'
})
export class WriterPage implements OnInit, OnDestroy {
    private supa = inject(SupabaseService);
    private cd = inject(ChangeDetectorRef);
    private zone = inject(NgZone);
    private auth = inject(AuthService);
    private storage = inject(EditorStorage);
    private news = inject(NewsService);
    private reviews = inject(ReviewService);
    readonly sync = inject(EditorSyncService);

    saving = false;
    saveMessage = '';
    private loadGeneration = 0;

    constructor() {
        effect(() => {
            if (this.sync.synced() > 0 && this.currentUserId) void this.loadData();
        });
    }

    activeTab: 'news' | 'reviews' = 'news';
    items: any[] = [];
    loading = false;
    currentUserId: string | null = null;
    isAdmin = false;

    showNewsModal = false;
    showReviewModal = false;
    selectedItem: any = null;

    private channel?: RealtimeChannel;
    private newsCategoriesMap: Record<string, string> = {};
    private gameGenresMap: Record<string, string> = {};

    async ngOnInit() {
        const editor = this.auth.editorIdentity();
        this.currentUserId = editor?.id ?? null;
        this.isAdmin = editor?.isAdmin ?? false;

        await this.loadReferenceData();
        await this.loadData(true);
        this.setupRealtime();
        this.cd.detectChanges();
    }

    ngOnDestroy() {
        ++this.loadGeneration;
        if (this.channel) {
            this.supa.supabase.removeChannel(this.channel);
        }
    }

    async setTab(tab: 'news' | 'reviews') {
        if (this.activeTab === tab) return;
        this.activeTab = tab;
        await this.loadData(true);
    }

    async loadReferenceData() {
        const [categories, genres] = await Promise.all([
            this.news.getCategories().catch(() => []),
            this.reviews.getGenres().catch(() => []),
        ]);

        this.newsCategoriesMap = (categories || []).reduce((acc: Record<string, string>, item: any) => {
            acc[item.id] = item.name;
            return acc;
        }, {});

        this.gameGenresMap = (genres || []).reduce((acc: Record<string, string>, item: any) => {
            acc[item.id] = item.name;
            return acc;
        }, {});
    }

    async loadData(showSpinner = false) {
        if (showSpinner) {
            this.loading = true;
            this.cd.detectChanges();
        }

        const generation = ++this.loadGeneration;
        const table = this.table();
        const owner = this.currentUserId;
        if (!owner) return;

        let rows: any[] = [];
        let readLocal = !this.sync.online();
        if (!readLocal) {
            const result = await this.supa.supabase.from(table).select('*')
                .order('created_at', { ascending: false });
            if (!result.error && result.data) {
                rows = result.data;
                if (this.auth.editorIdentity()?.id === owner) {
                    await this.storage.saveSnapshot(owner, table, rows.filter((row) => row.author_id === owner))
                        .catch(() => {});
                }
            }
            readLocal = !!result.error && (result.status === 0 || result.status >= 500);
        }
        if (readLocal) {
            rows = await this.storage.readSnapshot(owner, table).catch(() => []) ?? [];
        }
        if (generation !== this.loadGeneration || this.auth.editorIdentity()?.id !== owner) return;

        this.zone.run(() => {
            this.items = rows.map((item) => ({
                ...item,
                category_name: this.newsCategoriesMap[item.category_id] ?? 'Sin categoría',
                genre_name: this.gameGenresMap[item.genre_id] ?? 'Sin género',
            }));
            this.loading = false;
            this.cd.markForCheck();
        });
    }

    private table(): EditorialTable {
        return this.activeTab === 'news' ? 'news_articles' : 'reviews';
    }

    private setupRealtime() {
        this.channel = this.supa.supabase
            .channel('writer-realtime')
            .on(
                'postgres_changes',
                { event: '*', schema: 'public', table: 'news_articles' },
                async () => {
                    await this.loadReferenceData();
                    await this.loadData();
                }
            )
            .on(
                'postgres_changes',
                { event: '*', schema: 'public', table: 'reviews' },
                async () => {
                    await this.loadReferenceData();
                    await this.loadData();
                }
            )
            .on(
                'postgres_changes',
                { event: '*', schema: 'public', table: 'news_categories' },
                async () => {
                    await this.loadReferenceData();
                    await this.loadData();
                }
            )
            .on(
                'postgres_changes',
                { event: '*', schema: 'public', table: 'game_genres' },
                async () => {
                    await this.loadReferenceData();
                    await this.loadData();
                }
            )
            .subscribe();
    }

    canEdit(item: any) {
        if (!this.currentUserId) return false;
        return (this.isAdmin || item.author_id === this.currentUserId) &&
            !this.sync.pending().some((change) => change.table === this.table() && change.id === item.id);
    }

    getStatusLabel(status: string | null | undefined) {
        switch (status) {
            case 'published':
                return 'Publicado';
            case 'archived':
                return 'Archivado';
            case 'draft':
            default:
                return 'Borrador';
        }
    }

    getStatusClass(status: string | null | undefined) {
        switch (status) {
            case 'published':
                return 'bg-emerald-500/15 text-emerald-300 border border-emerald-400/20';
            case 'archived':
                return 'bg-amber-500/15 text-amber-300 border border-amber-400/20';
            case 'draft':
            default:
                return 'bg-white/10 text-white/70 border border-white/10';
        }
    }

    formatDate(date: string | null | undefined) {
        if (!date) return 'Sin fecha';

        return new Intl.DateTimeFormat('es-MX', {
            day: '2-digit',
            month: 'long',
            year: 'numeric',
            hour: '2-digit',
            minute: '2-digit'
        }).format(new Date(date));
    }

    getDisplayDate(item: any) {
        if (this.activeTab === 'news') {
            return item.published_at || item.updated_at || item.created_at || null;
        }

        return item.updated_at || item.created_at || null;
    }

    openModal(item?: any) {
        this.saveMessage = '';
        if (item) {
            if (!this.canEdit(item)) return;
            this.selectedItem = JSON.parse(JSON.stringify(item));
        } else {
            this.selectedItem =
                this.activeTab === 'news'
                    ? {
                        title: '',
                        excerpt: '',
                        content: '',
                        cover_image_url: '',
                        status: 'draft',
                        category_id: null,
                        buy_link: ''
                    }
                    : {
                        title: '',
                        excerpt: '',
                        content: '',
                        cover_image_url: '',
                        status: 'draft',
                        rating: 10,
                        buy_link: '',
                        genre_id: ''
                    };
        }

        if (this.activeTab === 'news') {
            this.showNewsModal = true;
            this.showReviewModal = false;
        } else {
            this.showReviewModal = true;
            this.showNewsModal = false;
        }

        this.cd.detectChanges();
    }

    closeModals() {
        this.showNewsModal = false;
        this.showReviewModal = false;
        this.selectedItem = null;
        this.cd.detectChanges();
    }

    async handleSave(payload: any) {
        const owner = this.auth.editorIdentity()?.id;
        if (this.saving || !owner || owner !== this.currentUserId) return;
        const title = String(payload.title ?? '').trim();
        const content = String(payload.content ?? '').trim();
        if (!title || !content) return;

        const existing = payload.id ? this.items.find((item) => item.id === payload.id) : undefined;
        if (payload.id && (!existing?.updated_at || !this.canEdit(existing))) {
            this.saveMessage = 'Vuelve a cargar la publicación antes de editarla.';
            return;
        }

        const table = this.table();
        const id = existing?.id ?? crypto.randomUUID();
        const queuedAt = new Date().toISOString();
        const change: EditorialChange = {
            key: owner + ':' + table + ':' + id,
            operationId: crypto.randomUUID(),
            owner,
            table,
            id,
            queuedAt,
            baseVersion: existing?.updated_at ?? null,
            cover: payload.cover ?? null,
            values: {
                title,
                content,
                excerpt: String(payload.excerpt ?? '').trim(),
                cover_image_url: payload.cover_image_url ?? '',
                status: payload.status ?? 'draft',
                buy_link: String(payload.buy_link ?? '').trim(),
                last_edited_by: owner,
            },
        };

        if (table === 'news_articles') {
            change.values['category_id'] = payload.category_id || null;
            if (change.values['status'] === 'published') {
                change.values['published_at'] = existing?.published_at || queuedAt;
            }
        } else {
            change.values['genre_id'] = payload.genre_id || null;
            change.values['rating'] = payload.rating ?? null;
        }

        this.saving = true;
        this.saveMessage = '';
        try {
            await this.sync.enqueue(change);
            this.closeModals();
        } catch {
            this.saveMessage = 'No se pudo guardar en este dispositivo. Mantén el editor abierto e inténtalo de nuevo.';
        } finally {
            this.saving = false;
            this.cd.markForCheck();
        }
    }

    async discardPending(change: EditorialChange) {
        if (confirm('¿Descartar el cambio que quedó pendiente en este dispositivo?')) {
            await this.sync.discard(change);
        }
    }

    async deleteItem(item: any) {
        if (!this.sync.online()) {
            this.saveMessage = 'Conéctate a Internet para eliminar una publicación.';
            return;
        }
        if (!this.canEdit(item)) {
            alert('No puedes borrar contenido que no es tuyo.');
            return;
        }

        const confirmed = confirm(
            this.activeTab === 'news'
                ? '¿Seguro que quieres borrar esta noticia?'
                : '¿Seguro que quieres borrar esta reseña?'
        );

        if (!confirmed) return;

        const table = this.activeTab === 'news' ? 'news_articles' : 'reviews';

        const { error } = await this.supa.supabase
            .from(table)
            .delete()
            .eq('id', item.id);

        if (error) {
            console.error('Error borrando contenido:', error);
            alert('No se pudo borrar el contenido.');
            return;
        }

        await this.loadReferenceData();
        await this.loadData();
    }
}