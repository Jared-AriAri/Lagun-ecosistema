import { Component, EventEmitter, Input, Output, OnInit, OnDestroy, inject, ChangeDetectorRef } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { NewsService } from '../../../../services/news.service';

@Component({
    selector: 'app-news-modal',
    standalone: true,
    imports: [CommonModule, FormsModule],
    templateUrl: './news-modal.component.html'
})
export class NewsModalComponent implements OnInit, OnDestroy {
    @Input() item: any = null;
    @Output() close = new EventEmitter<void>();
    @Output() save = new EventEmitter<any>();

    private content = inject(NewsService);
    private cd = inject(ChangeDetectorRef);

    @Input() saving = false;
    @Input() saveMessage = '';
    cover: File | null = null;
    coverPreview = '';
    coverError = '';
    categories: any[] = [];

    formData: any = {
        id: null,
        title: '',
        excerpt: '',
        content: '',
        cover_image_url: '',
        status: 'draft',
        category_id: null,
        buy_link: ''
    };

    async ngOnInit() {

        if (this.item) {
            this.formData = {
                id: this.item.id ?? null,
                title: this.item.title ?? '',
                excerpt: this.item.excerpt ?? '',
                content: this.item.content ?? '',
                cover_image_url: this.item.cover_image_url ?? '',
                status: this.item.status ?? 'draft',
                category_id: this.item.category_id ?? null,
                buy_link: this.item.buy_link ?? ''
            };
        }

        this.cd.detectChanges();
        this.categories = await this.content.getCategories().catch(() => []);
        this.cd.markForCheck();
    }

    closeModal(event?: Event) {
        if (event) {
            event.preventDefault();
            event.stopPropagation();
        }
        this.close.emit();
    }

    selectImage(event: Event) {
        const file = (event.target as HTMLInputElement).files?.[0];
        if (!file) return;
        this.coverError = '';
        if (!file.type.startsWith('image/') || file.size > 10 * 1024 * 1024) {
            this.coverError = 'Selecciona una imagen de hasta 10 MB.';
            return;
        }

        this.resetPreview();
        this.cover = file;
        this.coverPreview = URL.createObjectURL(file);
    }

    private resetPreview() {
        if (this.coverPreview) URL.revokeObjectURL(this.coverPreview);
        this.coverPreview = '';
        this.cover = null;
    }

    ngOnDestroy() {
        this.resetPreview();
    }

    removeImage(event?: Event) {
        if (event) {
            event.preventDefault();
            event.stopPropagation();
        }

        this.resetPreview();
        this.coverError = '';
        this.formData.cover_image_url = '';
        this.cd.detectChanges();
    }

    onSubmit() {
        const payload = {
            cover: this.cover,
            id: this.formData.id ?? undefined,
            title: (this.formData.title ?? '').trim(),
            excerpt: (this.formData.excerpt ?? '').trim(),
            content: (this.formData.content ?? '').trim(),
            cover_image_url: this.formData.cover_image_url ?? '',
            status: this.formData.status ?? 'draft',
            category_id: this.formData.category_id || null,
            buy_link: (this.formData.buy_link ?? '').trim()
        };

        this.save.emit(payload);
    }
}