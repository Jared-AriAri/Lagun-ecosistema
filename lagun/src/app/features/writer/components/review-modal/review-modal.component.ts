import { Component, EventEmitter, Input, Output, OnInit, OnDestroy, inject, ChangeDetectorRef } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { ReviewService } from '../../../../services/review.service';

@Component({
    selector: 'app-review-modal',
    standalone: true,
    imports: [CommonModule, FormsModule],
    templateUrl: './review-modal.component.html'
})
export class ReviewModalComponent implements OnInit, OnDestroy {
    @Input() item: any = null;
    @Output() close = new EventEmitter<void>();
    @Output() save = new EventEmitter<any>();

    private content = inject(ReviewService);
    private cd = inject(ChangeDetectorRef);

    @Input() saving = false;
    @Input() saveMessage = '';
    cover: File | null = null;
    coverPreview = '';
    coverError = '';
    genres: any[] = [];

    formData: any = {
        title: '',
        slug: '',
        excerpt: '',
        content: '',
        cover_image_url: '',
        status: 'draft',
        rating: 10,
        buy_link: '',
        genre_id: ''
    };

    async ngOnInit() {
        if (this.item) {
            this.formData = { ...this.item };
        }
        this.genres = await this.content.getGenres().catch(() => []);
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

    async removeImage() {
        this.resetPreview();
        this.coverError = '';
        this.formData.cover_image_url = '';
        this.cd.detectChanges();
    }

    generateSlug() {
        if (this.formData.title && !this.item?.id) {
            this.formData.slug = this.formData.title
                .toLowerCase()
                .normalize("NFD").replace(/[\u0300-\u036f]/g, "")
                .replace(/[^a-z0-9]+/g, '-')
                .replace(/(^-|-$)+/g, '');
        }
    }

    onSubmit() {
        if (!this.formData.slug) this.generateSlug();
        this.save.emit({ ...this.formData, cover: this.cover });
    }
}