import { Injectable, inject } from '@angular/core';
import { AuthService } from '../core/auth/auth.service';
import { SupabaseService } from './supabase.service';
import { publicContent, readPublicContent } from '../core/offline/public-content-cache';

export interface ReviewArticle {
    id: string;
    slug: string;
    title: string;
    content: string;
    excerpt: string | null;
    cover_image_url: string | null;
    status: 'draft' | 'published' | 'archived';
    author_id: string;
    last_edited_by: string | null;
    created_at: string;
    updated_at: string;
    buy_link: string | null;
    rating: number | null;
    genre_id: string | null;
    game_genres?: { name: string } | null;
    profiles?: { id: string; full_name: string | null; avatar_url: string | null } | null;
}

@Injectable({ providedIn: 'root' })
export class ReviewService {
    private supa = inject(SupabaseService);

    private auth = inject(AuthService);

    private publishedQuery() {
        return this.supa.publicSupabase.from('reviews')
            .select('*, game_genres!reviews_genre_id_fkey ( name )')
            .eq('status', 'published');
    }

    async getPublishedReviews(recent = false): Promise<ReviewArticle[]> {
        const key = recent ? 'reviews-recent' : 'reviews-published';
        const data = await publicContent(key, () => {
            const query = this.publishedQuery().order('created_at', { ascending: false });
            return recent ? query.limit(6) : query;
        }, () => readPublicContent<ReviewArticle[]>(recent ? 'reviews-published' : 'reviews-recent'));

        const articles = (data ?? []).map((article) => this.formatArticle(article));
        return recent ? articles.slice(0, 6) : articles;
    }

    async getGenres(): Promise<{ id: string; name: string }[]> {
        return await publicContent('game_genres', () => this.supa.publicSupabase
            .from('game_genres')
            .select('id, name')
            .order('name', { ascending: true })) ?? [];
    }

    async getReviewBySlug(slug: string): Promise<ReviewArticle> {
        const cleanSlug = (slug || '').trim();
        const data = await publicContent('reviews-detail:' + cleanSlug,
            () => this.publishedQuery().eq('slug', cleanSlug).maybeSingle(),
            async () => {
                const recent = await readPublicContent<ReviewArticle[]>('reviews-recent');
                const published = await readPublicContent<ReviewArticle[]>('reviews-published');
                return recent?.find((article) => article.slug === cleanSlug)
                    ?? published?.find((article) => article.slug === cleanSlug);
            });

        if (!data) {
            throw new Error(`No se encontró una reseña publicada con slug: ${cleanSlug}`);
        }
        const review = this.formatArticle(data);
        if (!navigator.onLine || !review.author_id || !this.auth.isLoggedInSnapshot()) return review;

        const { data: author } = await this.supa.supabase.from('profiles')
            .select('id, full_name, avatar_url').eq('id', review.author_id).maybeSingle();
        return author ? { ...review, profiles: author } : review;
    }

    private formatArticle(article: any): ReviewArticle {
        return {
            ...article,
            game_genres: Array.isArray(article.game_genres)
                ? article.game_genres[0] ?? null : article.game_genres ?? null,
            profiles: Array.isArray(article.profiles)
                ? article.profiles[0] ?? null : article.profiles ?? null,
        };
    }
}
