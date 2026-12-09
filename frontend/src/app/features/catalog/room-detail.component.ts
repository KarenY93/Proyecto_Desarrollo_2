import { Component, computed, input } from '@angular/core';
import { RouterLink } from '@angular/router';
import { ImageCarouselComponent } from '../../shared/image-carousel.component';
import { RoomTypeItem, formatCop } from './catalog.models';

@Component({
  selector: 'app-room-detail',
  imports: [ImageCarouselComponent, RouterLink],
  template: `
    <section class="detail" aria-live="polite">
      <h2 class="title">Detalles de la habitación</h2>
      <div class="gallery">
        <app-image-carousel [slides]="slides()" />
      </div>
      <div class="head">
        <h3>{{ room().name }}</h3>
        <strong>{{ cop(room().baseRate) }} <small>/ noche</small></strong>
      </div>
      <p>{{ room().description }}</p>
      <p class="capacity">Capacidad: hasta {{ room().capacity }} personas</p>
      @if (room().availableRooms !== undefined) {
        <p class="capacity">
          {{ room().availableRooms }} habitación(es) disponible(s) en tus fechas
        </p>
      }
      @if (room().amenities.length) {
        <ul class="amenities">
          @for (a of room().amenities; track a) {
            <li>{{ a }}</li>
          }
        </ul>
      }
      <div class="detail-actions">
        <a class="btn reserve-btn" [routerLink]="['/booking']" [queryParams]="bookingQuery()">
          Reservar
        </a>
      </div>
    </section>
  `,
  styles: `
    .detail {
      padding: 1.2rem;
      border-radius: 1rem;
      background: var(--surface-alt);
    }
    .title {
      margin: 0 0 0.8rem;
      font-size: 1.2rem;
    }
    .gallery {
      aspect-ratio: 16 / 10;
    }
    .head {
      display: flex;
      justify-content: space-between;
      align-items: baseline;
      gap: 1rem;
      margin-top: 0.9rem;
    }
    h3 {
      margin: 0;
      font-size: 1.4rem;
    }
    small {
      font-weight: 400;
      color: var(--text-muted);
    }
    .capacity {
      margin: 0.2rem 0;
      font-weight: 700;
      color: var(--primary);
    }
    .amenities {
      display: flex;
      flex-wrap: wrap;
      gap: 0.4rem;
      margin: 0.8rem 0 0;
      padding: 0;
      list-style: none;
    }
    .amenities li {
      padding: 0.25rem 0.7rem;
      border: 1px solid var(--accent);
      border-radius: 999px;
      font-size: 0.82rem;
    }
    .detail-actions {
      margin-top: 1.1rem;
    }
    .reserve-btn {
      width: 100%;
    }
  `,
})
export class RoomDetailComponent {
  readonly room = input.required<RoomTypeItem>();
  readonly checkIn = input('');
  readonly checkOut = input('');
  readonly guests = input<number | null>(null);
  protected readonly cop = formatCop;
  protected readonly slides = computed(() => {
    const room = this.room();
    return room.imageUrls.length
      ? room.imageUrls.map((src) => ({ src, label: room.name }))
      : [{ label: room.name }];
  });
  protected readonly bookingQuery = computed(() => {
    const params: Record<string, string | number> = {
      roomTypeId: this.room().id,
    };
    const checkIn = this.checkIn();
    const checkOut = this.checkOut();
    if (checkIn && checkOut && checkOut > checkIn) {
      params['checkIn'] = checkIn;
      params['checkOut'] = checkOut;
    }
    const guests = this.guests();
    if (guests && guests > 0) {
      params['guests'] = guests;
    }
    return params;
  });
}
