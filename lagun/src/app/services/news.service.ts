import { Injectable, inject } from '@angular/core';
import { AuthService } from '../core/auth/auth.service';
import { SupabaseService } from './supabase.service';
import { queryWithOptionalAuthor } from './publication-author-query';
import { publicContent, readPublicContent } from '../core/offline/public-content-cache';

export interface NewsArticle {
    id: string;
    slug: string;
    title: string;
    content: string;
    excerpt: string | null;
    cover_image_url: string | null;
    status: 'draft' | 'published' | 'archived';
    author_id: string;
    last_edited_by: string | null;
    published_at: string | null;
    created_at: string;
    updated_at: string;
    buy_link: string | null;
    category_id: string | null;
    news_categories?: { name: string } | null;
    profiles?: { id: string; full_name: string | null; avatar_url: string | null } | null;
}

@Injectable({ providedIn: 'root' })
export class NewsService {
    private supa = inject(SupabaseService);
    private auth = inject(AuthService);

    private publishedQuery(includeAuthor: boolean) {
        const columns = '*, news_categories!news_articles_category_id_fkey ( name )';
        const withAuthor = `${columns}, profiles:author_id ( id, full_name, avatar_url )` as const;
        const table = this.supa.supabase.from('news_articles');
        return (includeAuthor ? table.select(withAuthor) : table.select(columns)).eq('status', 'published');
    }

    async getPublishedNews(recent = false): Promise<NewsArticle[]> {
        const key = recent ? 'news_articles-recent' : 'news_articles-published';
        const data = await publicContent(key, () => queryWithOptionalAuthor(this.auth.isLoggedInSnapshot(), (includeAuthor) => {
            const query = this.publishedQuery(includeAuthor).order('published_at', { ascending: false });
            return recent ? query.limit(6) : query;
        }), () => readPublicContent<NewsArticle[]>(recent ? 'news_articles-published' : 'news_articles-recent'));

        const articles = (data ?? []).map((article) => this.formatArticle(article));
        return recent ? articles.slice(0, 6) : articles;
    }

    async getCategories(): Promise<{ id: string; name: string }[]> {
        return await publicContent('news_categories', () => this.supa.supabase
            .from('news_categories')
            .select('id, name')
            .order('name', { ascending: true })) ?? [];
    }

    async getNewsBySlug(slug: string): Promise<NewsArticle> {
        const cleanSlug = (slug || '').trim();
        const data = await publicContent('news_articles-detail:' + cleanSlug,
            () => queryWithOptionalAuthor(this.auth.isLoggedInSnapshot(), (includeAuthor) =>
                this.publishedQuery(includeAuthor).eq('slug', cleanSlug).maybeSingle()),
            async () => {
                const recent = await readPublicContent<NewsArticle[]>('news_articles-recent');
                const published = await readPublicContent<NewsArticle[]>('news_articles-published');
                return recent?.find((article) => article.slug === cleanSlug)
                    ?? published?.find((article) => article.slug === cleanSlug);
            });

        if (!data) {
            throw new Error(`No se encontró una noticia publicada con slug: ${cleanSlug}`);
        }
        return this.formatArticle(data);
    }

    private formatArticle(article: any): NewsArticle {
        return {
            ...article,
            news_categories: Array.isArray(article.news_categories)
                ? article.news_categories[0] ?? null : article.news_categories ?? null,
            profiles: Array.isArray(article.profiles)
                ? article.profiles[0] ?? null : article.profiles ?? null,
        };
    }
}
