import { TestBed } from '@angular/core/testing';
import { AuthService } from '../core/auth/auth.service';
import { ReviewService } from './review.service';
import { SupabaseService } from './supabase.service';

describe('ReviewService para visitantes', () => {
  const review = { title: 'Reseña pública', slug: 'resena-publica', status: 'published' };
  let service: ReviewService;
  let filters: Array<[string, string]>;

  beforeEach(() => {
    filters = [];
    const query = {
      select(columns: string) {
        expect(columns).not.toContain('profiles:');
        expect(columns).toContain('game_genres');
        return query;
      },
      eq(field: string, value: string) {
        filters.push([field, value]);
        return query;
      },
      order: async () => ({ data: [review], error: null, status: 200 }),
      maybeSingle: async () => ({ data: review, error: null, status: 200 }),
    };

    TestBed.configureTestingModule({
      providers: [
        { provide: AuthService, useValue: { isLoggedInSnapshot: () => false } },
        { provide: SupabaseService, useValue: { supabase: { from: () => query } } },
      ],
    });
    service = TestBed.inject(ReviewService);
  });

  it('lista reseñas publicadas sin consultar perfiles', async () => {
    await expect(service.getPublishedReviews()).resolves.toMatchObject([review]);
    expect(filters).toEqual([['status', 'published']]);
  });

  it('abre el detalle público sin consultar perfiles', async () => {
    await expect(service.getReviewBySlug(review.slug)).resolves.toMatchObject(review);
    expect(filters).toEqual([['status', 'published'], ['slug', review.slug]]);
  });
});
