import { DestroyRef, Injectable, inject, signal } from '@angular/core';

export type PublicationSort = 'relevancia' | 'recientes' | 'antiguos' | 'mejor-score';

@Injectable()
export class PublicationSearchService {
    private destroy = inject(DestroyRef);
    private online = signal(navigator.onLine);
    private response = signal<{ key: string; ids: string[] } | null>(null);

    constructor() {
        const update = () => this.online.set(navigator.onLine);
        window.addEventListener('online', update);
        window.addEventListener('offline', update);
        this.destroy.onDestroy(() => {
            window.removeEventListener('online', update);
            window.removeEventListener('offline', update);
        });
    }

    results(type: 'news' | 'reviews', text: string, group: string, sort: PublicationSort) {
        const response = this.response();
        return this.online() && response?.key === this.params(type, text, group, sort).toString()
            ? response.ids
            : null;
    }

    schedule(
        type: 'news' | 'reviews',
        text: string,
        group: string,
        sort: PublicationSort,
        onCleanup: (clean: () => void) => void,
    ) {
        if (!this.online() || text.trim().length < 2 || text.trim().length > 120) return;

        const controller = new AbortController();
        const key = this.params(type, text, group, sort).toString();
        this.response.set(null);
        const timer = window.setTimeout(async () => {
            try {
                const response = await fetch('/api/search?' + key, {
                    signal: AbortSignal.any([controller.signal, AbortSignal.timeout(5_000)]),
                });
                if (!response.ok) return;

                const result = await response.json();
                if (!controller.signal.aborted && Array.isArray(result.ids) &&
                    result.ids.every((id: unknown) => typeof id === 'string')) {
                    this.response.set({ key, ids: result.ids });
                }
            } catch {
                // The existing local filter remains available when the search service fails.
            }
        }, 250);
        onCleanup(() => {
            window.clearTimeout(timer);
            controller.abort();
        });
    }

    private params(type: 'news' | 'reviews', text: string, group: string, sort: PublicationSort) {
        const params = new URLSearchParams({ type, q: text.trim(), sort });
        if (group) params.set('group', group);
        return params;
    }
}
