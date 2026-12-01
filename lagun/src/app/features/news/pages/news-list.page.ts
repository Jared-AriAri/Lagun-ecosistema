import { Component, OnInit, inject, signal, computed, effect } from '@angular/core';
import { CommonModule } from '@angular/common';
import { ActivatedRoute, Router, RouterModule } from '@angular/router';
import { toSignal } from '@angular/core/rxjs-interop';
import { map } from 'rxjs';
import { PublicationSearchService, type PublicationSort } from '../../../services/publication-search.service';
import { NewsService, NewsArticle } from '../../../services/news.service';

@Component({
  standalone: true,
  imports: [CommonModule, RouterModule],
  providers: [PublicationSearchService],
  templateUrl: './news-list.page.html'
})
export class NewsListPage implements OnInit {
  private newsService = inject(NewsService);
  private route = inject(ActivatedRoute);
  private router = inject(Router);

  private search = inject(PublicationSearchService);

  constructor() {
    effect((onCleanup) => this.search.schedule('news', this.searchQuery(), this.searchGroup(), this.sortOrder(), onCleanup));
  }

  private searchGroup() {
    const group = this.selectedCategory();
    return group === 'TODAS' ? '' : group;
  }

  allNews = signal<NewsArticle[]>([]);
  categoriesList = signal<string[]>([]);
  loading = signal(true);
  errorMessage = signal('');

  searchQuery = signal('');
  selectedCategory = toSignal(
    this.route.queryParamMap.pipe(map((params) => params.get('categoria')?.trim().toUpperCase() || 'TODAS')),
    { initialValue: 'TODAS' },
  );
  sortOrder = signal<PublicationSort>('recientes');

  filteredNews = computed(() => {
    let results = [...this.allNews()];
    const searchText = this.searchQuery().trim();
    const query = searchText.toLowerCase();
    const cat = this.selectedCategory();
    const order = this.sortOrder();

    const ids = this.search.results('news', searchText, this.searchGroup(), order);
    if (ids !== null) {
      const byId = new Map(results.map((entry) => [entry.id, entry]));
      return ids.flatMap((id) => {
        const entry = byId.get(id);
        return entry ? [entry] : [];
      });
    }

    if (query) {
      results = results.filter((n) =>
        (n.title || '').toLowerCase().includes(query) ||
        (n.excerpt || '').toLowerCase().includes(query) ||
        (n.content || '').toLowerCase().includes(query)
      );
    }

    if (cat !== 'TODAS') {
      results = results.filter((n) =>
        ((n.news_categories?.name || 'GENERAL').toUpperCase()) === cat
      );
    }

    results.sort((a, b) => {
      const dateA = new Date(a.published_at || a.created_at || 0).getTime();
      const dateB = new Date(b.published_at || b.created_at || 0).getTime();
      return order === 'antiguos' ? dateA - dateB : dateB - dateA;
    });

    return results;
  });

  async ngOnInit() {
    try {
      const [news, cats] = await Promise.all([
        this.newsService.getPublishedNews(),
        this.newsService.getCategories()
      ]);

      this.allNews.set(news);
      this.categoriesList.set([
        'TODAS',
        ...[...new Set((cats || []).map((c: any) => String(c.name || '').toUpperCase()).filter(Boolean))]
      ]);
      this.errorMessage.set('');
    } catch (error: any) {
      console.error('Error cargando noticias:', JSON.stringify(error, null, 2), error);
      this.allNews.set([]);
      this.categoriesList.set(['TODAS']);
      this.errorMessage.set(error?.message || 'No se pudieron cargar las noticias.');
    } finally {
      this.loading.set(false);
    }
  }

  onSearch(event: Event) {
    const value = (event.target as HTMLInputElement).value ?? '';
    const wasSearching = this.searchQuery().trim().length > 0;
    this.searchQuery.set(value);
    if (!value.trim()) this.sortOrder.set('recientes');
    else if (!wasSearching) this.sortOrder.set('relevancia');
  }

  filterByCategory(name: string) {
    void this.router.navigate([], {
      relativeTo: this.route,
      queryParams: { categoria: name === 'TODAS' ? null : name },
      queryParamsHandling: 'merge',
    });
  }

  toggleSort() {
    this.sortOrder.update((order) => order === 'antiguos' ? 'recientes'
      : order === 'relevancia' ? 'recientes' : 'antiguos');
  }

  clearFilters() {
    this.searchQuery.set('');
    this.filterByCategory('TODAS');
    this.sortOrder.set('recientes');
  }

  trackByNewsId(index: number, item: NewsArticle) {
    return item.id;
  }
}