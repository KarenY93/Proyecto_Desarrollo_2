import { Component, OnInit, computed, inject, signal } from '@angular/core';
import { RouterLink } from '@angular/router';
import { I18nService } from '../../core/i18n/i18n.service';
import { CatalogApiService } from '../catalog/catalog-api.service';
import { RoomTypeItem, formatCop } from '../catalog/catalog.models';
import {
  HOTEL_OFFERS,
  HotelOffer,
  OFFER_CATEGORY_LABELS,
  OfferCategory,
  discountedRate,
} from './offers.data';

export type OfferFilter = 'TODAS' | OfferCategory;

@Component({
  selector: 'app-offers-page',
  imports: [RouterLink],
  templateUrl: './offers-page.component.html',
  styleUrl: './offers-page.component.css',
})
export class OffersPageComponent implements OnInit {
  private readonly catalogApi = inject(CatalogApiService);
  protected readonly i18n = inject(I18nService);

  protected readonly cop = formatCop;
  protected readonly categoryLabels = OFFER_CATEGORY_LABELS;
  protected readonly categories: readonly OfferCategory[] = [
    'TEMPORADA',
    'PAQUETE',
    'LARGA_ESTADIA',
  ];

  protected readonly filter = signal<OfferFilter>('TODAS');
  protected readonly copiedCode = signal<string | null>(null);
  private readonly typesById = signal<Record<string, RoomTypeItem>>({});

  protected readonly visibleOffers = computed(() => {
    const active = this.filter();
    if (active === 'TODAS') {
      return HOTEL_OFFERS;
    }
    return HOTEL_OFFERS.filter((o) => o.category === active);
  });

  ngOnInit(): void {
    this.catalogApi.list().subscribe({
      next: (types) => {
        const map: Record<string, RoomTypeItem> = {};
        for (const t of types) {
          map[t.id] = t;
        }
        this.typesById.set(map);
      },
      error: () => {
        // Si la API no responde, se usan las tarifas de referencia de las ofertas.
      },
    });
  }

  protected setFilter(next: OfferFilter): void {
    this.filter.set(next);
  }

  protected roomTypeName(offer: HotelOffer): string {
    return this.typesById()[offer.roomTypeId]?.name ?? offer.fallbackRoomTypeName;
  }

  protected originalRate(offer: HotelOffer): number {
    return this.typesById()[offer.roomTypeId]?.baseRate ?? offer.fallbackBaseRate;
  }

  protected promoRate(offer: HotelOffer): number {
    return discountedRate(this.originalRate(offer), offer.discountPercent);
  }

  protected copyPromoCode(code: string): void {
    this.copiedCode.set(code);
    try {
      void navigator.clipboard?.writeText(code);
    } catch {
      // Sin permisos de portapapeles igualmente mostramos el código seleccionado.
    }
  }
}
