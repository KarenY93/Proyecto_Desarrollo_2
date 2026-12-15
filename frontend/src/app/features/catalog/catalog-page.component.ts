import { HttpErrorResponse } from '@angular/common/http';
import { Component, OnInit, computed, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { ActivatedRoute } from '@angular/router';
import { I18nService } from '../../core/i18n/i18n.service';
import { todayIso } from '../../shared/date-utils';
import { CatalogApiService } from './catalog-api.service';
import {
  CatalogFilters,
  EMPTY_FILTERS,
  RoomTypeItem,
  validateFilters,
} from './catalog.models';
import { RoomCardComponent } from './room-card.component';
import { RoomDetailComponent } from './room-detail.component';

@Component({
  selector: 'app-catalog-page',
  imports: [FormsModule, RoomCardComponent, RoomDetailComponent],
  templateUrl: './catalog-page.component.html',
  styleUrl: './catalog-page.component.css',
})
export class CatalogPageComponent implements OnInit {
  private readonly api = inject(CatalogApiService);
  private readonly route = inject(ActivatedRoute);
  protected readonly i18n = inject(I18nService);

  filters: CatalogFilters = { ...EMPTY_FILTERS };
  protected readonly searchText = signal('');

  protected readonly guestOptions = [1, 2, 3, 4, 5, 6];
  protected readonly today = todayIso();

  protected readonly items = signal<RoomTypeItem[]>([]);
  /** Todos los tipos (sin filtrar), para llenar el selector de tipo. */
  protected readonly allTypes = signal<RoomTypeItem[]>([]);
  protected readonly selectedId = signal<string | null>(null);
  protected readonly loading = signal(false);
  protected readonly error = signal('');
  protected readonly formError = signal('');
  protected readonly showAdvanced = signal(false);

  protected readonly visible = computed(() => {
    const text = this.searchText().trim().toLowerCase();
    return text
      ? this.items().filter((r) =>
          [r.name, r.description, ...r.amenities].some((s) =>
            s.toLowerCase().includes(text),
          ),
        )
      : this.items();
  });
  protected readonly selected = computed(
    () => this.visible().find((r) => r.id === this.selectedId()) ?? null,
  );

  ngOnInit(): void {
    const preselected = this.route.snapshot.queryParamMap.get('type');
    if (preselected) {
      this.selectedId.set(preselected);
    }
    this.api.list().subscribe({
      next: (all) => this.allTypes.set(all),
      // Si falla, el selector de tipo queda vacío; el error principal lo muestra load().
      error: () => this.allTypes.set([]),
    });
    this.load();
  }

  protected search(): void {
    const problem = validateFilters(this.filters);
    this.formError.set(problem ?? '');
    if (!problem) {
      this.load();
    }
  }

  protected clear(): void {
    this.filters = { ...EMPTY_FILTERS };
    this.searchText.set('');
    this.formError.set('');
    this.load();
  }

  protected select(room: RoomTypeItem): void {
    this.selectedId.set(room.id);
    // En pantallas angostas el detalle queda debajo de la lista: se acerca a la vista.
    if (typeof matchMedia === 'function' && matchMedia('(max-width: 860px)').matches) {
      setTimeout(() =>
        document
          .querySelector('.aside')
          ?.scrollIntoView({ behavior: 'smooth', block: 'start' }),
      );
    }
  }

  protected load(): void {
    this.loading.set(true);
    this.error.set('');
    this.api.list(this.filters).subscribe({
      next: (items) => {
        this.items.set(items);
        this.loading.set(false);
        if (!items.some((r) => r.id === this.selectedId())) {
          this.selectedId.set(items[0]?.id ?? null);
        }
      },
      error: (err: unknown) => {
        this.loading.set(false);
        this.items.set([]);
        this.error.set(this.messageFor(err));
      },
    });
  }

  private messageFor(err: unknown): string {
    if (err instanceof HttpErrorResponse && err.status === 400) {
      const msg = (err.error as { message?: string | string[] } | null)
        ?.message;
      return Array.isArray(msg) ? msg.join(' ') : (msg ?? 'Consulta no válida.');
    }
    return 'No se pudo cargar el catálogo. Revisa tu conexión e intenta de nuevo.';
  }
}
