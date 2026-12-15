import { Component, OnInit, computed, inject, signal } from '@angular/core';
import { Router } from '@angular/router';
import { TranslatePipe } from '../../core/i18n/t.pipe';
import { ImageCarouselComponent } from '../../shared/image-carousel.component';
import { CatalogApiService } from '../catalog/catalog-api.service';
import { RoomTypeItem } from '../catalog/catalog.models';
import { RoomCardComponent } from '../catalog/room-card.component';
import { DestinationPanelComponent } from './destination-panel.component';

@Component({
  selector: 'app-home-page',
  imports: [ImageCarouselComponent, RoomCardComponent, TranslatePipe, DestinationPanelComponent],
  templateUrl: './home-page.component.html',
  styleUrl: './home-page.component.css',
})
export class HomePageComponent implements OnInit {
  private readonly api = inject(CatalogApiService);
  private readonly router = inject(Router);

  protected readonly rooms = signal<RoomTypeItem[]>([]);
  protected readonly featured = computed(() => this.rooms().slice(0, 3));
  /** Una imagen por tipo de habitación hasta tener las fotos del hotel. */
  protected readonly slides = computed(() => {
    const rooms = this.rooms();
    return rooms.length
      ? rooms.map((r) => ({ src: r.imageUrls[0], label: r.name }))
      : [{ label: 'Hotel Bahía' }];
  });

  ngOnInit(): void {
    this.api.list().subscribe({
      next: (r) => this.rooms.set(r),
      // Sin API, el inicio se muestra igual, solo sin habitaciones destacadas.
      error: () => this.rooms.set([]),
    });
  }

  protected openInCatalog(room: RoomTypeItem): void {
    void this.router.navigate(['/catalog'], { queryParams: { type: room.id } });
  }
}
