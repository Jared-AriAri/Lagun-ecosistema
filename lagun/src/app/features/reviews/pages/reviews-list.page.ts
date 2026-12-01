import { Component, OnInit, inject, signal, computed, effect } from '@angular/core';
import { CommonModule } from '@angular/common';
import { ActivatedRoute, Router, RouterModule } from '@angular/router';
import { toSignal } from '@angular/core/rxjs-interop';
import { map } from 'rxjs';
import { PublicationSearchService, type PublicationSort } from '../../../services/publication-search.service';
import { ReviewService, ReviewArticle } from '../../../services/review.service';

@Component({
  standalone: true,
  imports: [CommonModule, RouterModule],
  providers: [PublicationSearchService],
  templateUrl: './reviews-list.page.html'
})
export class ReviewsListPage implements OnInit {
  private reviewService = inject(ReviewService);
  private route = inject(ActivatedRoute);
  private router = inject(Router);

  private search = inject(PublicationSearchService);

  constructor() {
    effect((onCleanup) => this.search.schedule('reviews', this.searchQuery(), this.searchGroup(), this.sortOrder(), onCleanup));
  }

  private searchGroup() {
    const group = this.selectedGenre();
    return group === 'TODOS' ? '' : group;
  }

  allReviews = signal<ReviewArticle[]>([]);
  genresList = signal<string[]>([]);
  loading = signal(true);
  errorMessage = signal('');

  searchQuery = signal('');
  selectedGenre = toSignal(
    this.route.queryParamMap.pipe(map((params) => params.get('genero')?.trim().toUpperCase() || 'TODOS')),
    { initialValue: 'TODOS' },
  );
  sortOrder = signal<PublicationSort>('recientes');

  filteredReviews = computed(() => {
    let results = [...this.allReviews()];
    const searchText = this.searchQuery().trim();
    const query = searchText.toLowerCase();
    const genre = this.selectedGenre();
    const order = this.sortOrder();

    const ids = this.search.results('reviews', searchText, this.searchGroup(), order);
    if (ids !== null) {
      const byId = new Map(results.map((entry) => [entry.id, entry]));
      return ids.flatMap((id) => {
        const entry = byId.get(id);
        return entry ? [entry] : [];
      });
    }

    if (query) {
      results = results.filter((r) =>
        (r.title || '').toLowerCase().includes(query) ||
        (r.excerpt || '').toLowerCase().includes(query) ||
        (r.content || '').toLowerCase().includes(query)
      );
    }

    if (genre !== 'TODOS') {
      results = results.filter((r) =>
        ((r.game_genres?.name || 'GENERAL').toUpperCase()) === genre
      );
    }

    results.sort((a, b) => {
      if (order === 'mejor-score') {
        return (b.rating || 0) - (a.rating || 0);
      }

      const dateA = new Date(a.updated_at || a.created_at || 0).getTime();
      const dateB = new Date(b.updated_at || b.created_at || 0).getTime();
      return order === 'antiguos' ? dateA - dateB : dateB - dateA;
    });

    return results;
  });

  async ngOnInit() {
    try {
      const [reviews, genres] = await Promise.all([
        this.reviewService.getPublishedReviews(),
        this.reviewService.getGenres()
      ]);

      this.allReviews.set(reviews);
      this.genresList.set([
        'TODOS',
        ...[...new Set((genres || []).map((g: any) => String(g.name || '').toUpperCase()).filter(Boolean))]
      ]);
      this.errorMessage.set('');
    } catch (error: any) {
      console.error('Error cargando reseñas:', JSON.stringify(error, null, 2), error);
      this.allReviews.set([]);
      this.genresList.set(['TODOS']);
      this.errorMessage.set('No se pudieron cargar las reseñas.');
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

  filterByGenre(name: string) {
    void this.router.navigate([], {
      relativeTo: this.route,
      queryParams: { genero: name === 'TODOS' ? null : name },
      queryParamsHandling: 'merge',
    });
  }

  setSort(order: PublicationSort) {
    this.sortOrder.set(order);
  }

  clearFilters() {
    this.searchQuery.set('');
    this.filterByGenre('TODOS');
    this.sortOrder.set('recientes');
  }

  trackByReviewId(index: number, item: ReviewArticle) {
    return item.id;
  }
}
