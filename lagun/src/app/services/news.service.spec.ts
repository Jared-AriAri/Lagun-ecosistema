import { TestBed } from '@angular/core/testing';
import { AuthService } from '../core/auth/auth.service';
import { NewsService } from './news.service';
import { SupabaseService } from './supabase.service';

const article = (overrides: Record<string, unknown> = {}) => ({
  id: 'test-1', slug: 'noticia-ejemplo', title: 'Noticia de prueba',
  content: 'Contenido sintético', excerpt: null, cover_image_url: null,
  status: 'published', author_id: 'author-test', last_edited_by: null,
  published_at: '2026-01-01T00:00:00Z', created_at: '2026-01-01T00:00:00Z',
  updated_at: '2026-01-01T00:00:00Z', buy_link: null, category_id: null,
  news_categories: [{ name: 'Ciencia' }], profiles: [], ...overrides
});

describe('NewsService - unitarias (repositorio aislado)', () => {
  let service: NewsService;
  let response: { data: unknown; error: unknown };
  let eqCalls: Array<[string, string]>;
  let selections: string[];
  let loggedIn: boolean;
  let authorDenied: boolean;

  beforeEach(() => {
    response = { data: null, error: null };
    eqCalls = [];
    selections = [];
    loggedIn = false;
    authorDenied = false;
    const answer = () => authorDenied && selections.at(-1)?.includes('profiles:')
      ? { data: null, error: { code: '42501' }, status: 403 }
      : response;
    const query: any = {
      select: (columns: string) => { selections.push(columns); return query; },
      eq: (field: string, value: string) => { eqCalls.push([field, value]); return query; },
      order: async () => answer(),
      maybeSingle: async () => answer()
    };
    TestBed.configureTestingModule({
      providers: [NewsService, {
        provide: AuthService, useValue: { isLoggedInSnapshot: () => loggedIn },
      }, { provide: SupabaseService, useValue: {
        supabase: { from: () => query }
      }}]
    });
    service = TestBed.inject(NewsService);
  });

  it('caso válido: devuelve solo noticias publicadas y normaliza relaciones', async () => {
    response = { data: [article()], error: null };
    const result = await service.getPublishedNews();
    expect(result).toHaveLength(1);
    expect(result[0].news_categories).toEqual({ name: 'Ciencia' });
    expect(result[0].profiles).toBeNull();
    expect(eqCalls).toContainEqual(['status', 'published']);
    expect(selections).toHaveLength(1);
    expect(selections[0]).not.toContain('profiles:');
  });

  it('permite abrir una noticia aunque la sesión no tenga acceso a perfiles', async () => {
    loggedIn = true;
    authorDenied = true;
    response = { data: article(), error: null };

    await expect(service.getNewsBySlug('noticia-ejemplo')).resolves.toMatchObject({
      title: 'Noticia de prueba', profiles: null,
    });
    expect(selections).toHaveLength(2);
    expect(selections[0]).toContain('profiles:');
    expect(selections[1]).not.toContain('profiles:');
  });

  it('caso límite: una consulta vacía devuelve una lista vacía', async () => {
    response = { data: null, error: null };
    await expect(service.getPublishedNews()).resolves.toEqual([]);
  });

  it('caso inválido: un slug inexistente produce error explícito', async () => {
    response = { data: null, error: null };
    await expect(service.getNewsBySlug(' inexistente ')).rejects.toThrow('No se encontró una noticia publicada');
    expect(eqCalls).toContainEqual(['slug', 'inexistente']);
    expect(eqCalls).toContainEqual(['status', 'published']);
  });
});
