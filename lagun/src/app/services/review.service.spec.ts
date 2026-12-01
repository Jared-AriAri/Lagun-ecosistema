import { TestBed } from '@angular/core/testing';
import { AuthService } from '../core/auth/auth.service';
import { ReviewService } from './review.service';
import { SupabaseService } from './supabase.service';

describe('ReviewService para el catálogo público', () => {
  const review = { title: 'Reseña pública', slug: 'resena-publica', status: 'published' };
  let service: ReviewService;
  let filters: Array<[string, string]>;
  let loggedIn: boolean;

  beforeEach(() => {
    filters = [];
    loggedIn = false;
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
        { provide: AuthService, useValue: { isLoggedInSnapshot: () => loggedIn } },
        { provide: SupabaseService, useValue: {
          publicSupabase: { from: () => query },
          supabase: { from: () => { throw new Error('El listado debe usar el catálogo público.'); } },
        } },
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

  it('mantiene el catálogo público al iniciar sesión', async () => {
    loggedIn = true;
    await expect(service.getPublishedReviews()).resolves.toMatchObject([review]);
    expect(filters).toEqual([['status', 'published']]);
  });
});
