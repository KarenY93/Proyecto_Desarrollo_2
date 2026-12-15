import { Component, inject, input, output } from '@angular/core';
import { I18nService } from '../../core/i18n/i18n.service';
import { RoomImageComponent } from '../../shared/room-image.component';
import { RoomTypeItem, formatCop } from './catalog.models';

@Component({
  selector: 'app-room-card',
  imports: [RoomImageComponent],
  template: `
    <button
      type="button"
      class="card-btn"
      [class.selected]="selected()"
      [attr.aria-pressed]="selected()"
      (click)="picked.emit(room())"
    >
      <span class="photo">
        <app-room-image [src]="room().imageUrls[0]" [label]="room().name" />
      </span>
      <span class="row">
        <strong class="name">{{ room().name }}</strong>
        <strong class="price">{{ cop(room().baseRate) }}</strong>
      </span>
      <span class="desc">{{ i18n.translateText(room().description) }}</span>
      <span class="meta">
        {{ i18n.tx('Hasta', 'Up to') }} {{ room().capacity }} {{ i18n.tx('personas', 'guests') }}
        @if (room().availableRooms !== undefined) {
          · {{ room().availableRooms }} {{ i18n.tx('disponible', 'available') }}{{ i18n.lang() === 'es' && room().availableRooms !== 1 ? 's' : '' }}
        }
      </span>
    </button>
  `,
  styles: `
    :host {
      display: block;
      height: 100%;
    }
    .card-btn {
      display: flex;
      height: 100%;
      flex-direction: column;
      gap: 0.3rem;
      width: 100%;
      padding: 0.6rem;
      border: 2px solid var(--border);
      border-radius: 1rem;
      background: var(--surface);
      color: var(--text);
      font: inherit;
      text-align: left;
      cursor: pointer;
    }
    .card-btn:hover {
      border-color: var(--primary);
    }
    .card-btn.selected {
      border-color: var(--accent);
      box-shadow: 0 0 0 2px var(--accent);
    }
    .photo {
      display: block;
      aspect-ratio: 4 / 3;
      overflow: hidden;
      border-radius: 0.7rem;
    }
    .row {
      display: flex;
      justify-content: space-between;
      gap: 0.5rem;
      margin-top: 0.3rem;
    }
    .name {
      font-family: var(--fuente-titulos);
      color: var(--heading);
    }
    .price {
      white-space: nowrap;
    }
    .desc {
      font-size: 0.85rem;
      color: var(--text-muted);
    }
    .meta {
      font-size: 0.8rem;
      color: var(--primary);
      font-weight: 700;
    }
  `,
})
export class RoomCardComponent {
  protected readonly i18n = inject(I18nService);
  readonly room = input.required<RoomTypeItem>();
  readonly selected = input(false);
  readonly picked = output<RoomTypeItem>();
  protected readonly cop = formatCop;
}
