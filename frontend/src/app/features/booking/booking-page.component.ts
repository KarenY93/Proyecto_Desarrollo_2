import { Component, OnInit, computed, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { Router } from '@angular/router';
import { CatalogApiService } from '../catalog/catalog-api.service';
import { RoomTypeItem } from '../catalog/catalog.models';
import {
  MONTH_NAMES,
  addDaysIso,
  addMonths,
  eachNight,
  formatLongDate,
  parseIso,
  todayIso,
} from '../../shared/date-utils';
import { MonthCalendarComponent } from '../../shared/month-calendar.component';
import { BookingApiService, fullDaysFor } from './booking-api.service';
import type { MonthlyOccupancyCalendarResponse } from '../availability/availability-api.service';

interface Step {
  label: string;
  done: boolean;
  current: boolean;
}

const monthKey = (year: number, month: number): string =>
  `${year}-${String(month).padStart(2, '0')}`;

@Component({
  selector: 'app-booking-page',
  imports: [FormsModule, MonthCalendarComponent],
  templateUrl: './booking-page.component.html',
  styleUrl: './booking-page.component.css',
})
export class BookingPageComponent implements OnInit {
  private readonly catalog = inject(CatalogApiService);
  private readonly api = inject(BookingApiService);
  private readonly router = inject(Router);

  protected readonly today = todayIso();
  protected readonly maxGuests = 6;
  protected readonly counts = [1, 2, 3, 4, 5, 6];

  protected readonly types = signal<RoomTypeItem[]>([]);
  protected readonly selectedTypeId = signal('');
  protected readonly searchText = signal('');
  protected readonly checkIn = signal('');
  protected readonly checkOut = signal('');
  protected readonly adults = signal(1);
  protected readonly children = signal(0);

  protected readonly view = signal({
    year: parseIso(this.today).year,
    month: parseIso(this.today).month,
  });
  private readonly calendars = signal<Record<string, MonthlyOccupancyCalendarResponse>>({});
  protected readonly loadError = signal('');
  protected readonly notice = signal('');
  protected readonly continuing = signal(false);

  protected readonly selectedType = computed(
    () => this.types().find((t) => t.id === this.selectedTypeId()) ?? null,
  );
  protected readonly filteredTypes = computed(() => {
    const text = this.searchText().trim().toLowerCase();
    return text
      ? this.types().filter((t) => t.name.toLowerCase().includes(text))
      : this.types();
  });

  protected readonly months = computed(() => {
    const { year, month } = this.view();
    const next = addMonths(year, month, 1);
    return [
      { year, month },
      { year: next.year, month: next.month },
    ];
  });
  protected readonly rangeLabel = computed(() => {
    const [a, b] = this.months();
    return `${MONTH_NAMES[a.month - 1]} ${a.year} – ${MONTH_NAMES[b.month - 1]} ${b.year}`;
  });
  protected readonly canGoBack = computed(() => {
    const { year, month } = this.view();
    const current = parseIso(this.today);
    return year * 12 + month > current.year * 12 + current.month;
  });

  /** Días sin habitaciones libres del tipo elegido, por mes visible. */
  protected readonly markedByMonth = computed(() => {
    const type = this.selectedType();
    const result: Record<string, Set<string>> = {};
    for (const [key, calendar] of Object.entries(this.calendars())) {
      result[key] = type ? fullDaysFor(calendar, type.name) : new Set<string>();
    }
    return result;
  });

  protected readonly guests = computed(() => this.adults() + this.children());
  protected readonly validRange = computed(
    () => !!this.checkIn() && !!this.checkOut() && this.checkOut() > this.checkIn(),
  );
  protected readonly blockedNight = computed(() => {
    if (!this.validRange()) {
      return '';
    }
    const all = new Set<string>();
    Object.values(this.markedByMonth()).forEach((s) => s.forEach((d) => all.add(d)));
    return eachNight(this.checkIn(), this.checkOut()).find((d) => all.has(d)) ?? '';
  });
  protected readonly overCapacity = computed(() => {
    const type = this.selectedType();
    return !!type && this.guests() > type.capacity;
  });
  protected readonly canContinue = computed(
    () =>
      !!this.selectedType() &&
      this.validRange() &&
      !this.blockedNight() &&
      !this.overCapacity() &&
      !this.continuing(),
  );
  protected readonly message = computed(() => {
    if (this.blockedNight()) {
      return `El ${formatLongDate(this.blockedNight())} no hay habitaciones libres de este tipo.`;
    }
    const type = this.selectedType();
    if (this.overCapacity() && type) {
      return `${type.name} admite hasta ${type.capacity} personas.`;
    }
    return this.notice();
  });

  protected readonly steps = computed<Step[]>(() => {
    const done = [
      !!this.selectedType(),
      this.validRange() && !this.blockedNight(),
      false,
      false,
    ];
    const currentIndex = done.indexOf(false);
    return ['Habitación', 'Fechas', 'Huésped', 'Confirmar'].map((label, i) => ({
      label,
      done: done[i],
      current: i === currentIndex,
    }));
  });

  ngOnInit(): void {
    this.catalog.list().subscribe({
      next: (types) => this.types.set(types),
      error: () => this.loadError.set('No se pudieron cargar los tipos de habitación.'),
    });
    this.loadVisibleMonths();
  }

  protected markedFor(year: number, month: number): ReadonlySet<string> {
    return this.markedByMonth()[monthKey(year, month)] ?? new Set<string>();
  }

  protected search(): void {
    const matches = this.filteredTypes();
    if (matches.length === 1) {
      this.selectType(matches[0]);
    }
  }

  protected selectType(type: RoomTypeItem): void {
    this.selectedTypeId.set(type.id);
    this.notice.set('');
  }

  protected shiftMonths(delta: number): void {
    const { year, month } = this.view();
    this.view.set(addMonths(year, month, delta));
    this.loadVisibleMonths();
  }

  protected onPick(iso: string): void {
    this.notice.set('');
    const marked = Object.values(this.markedByMonth()).some((s) => s.has(iso));
    const starting = !this.checkIn() || !!this.checkOut() || iso <= this.checkIn();
    if (starting) {
      if (marked) {
        this.notice.set('Ese día no tiene habitaciones libres de este tipo.');
        return;
      }
      this.checkIn.set(iso);
      this.checkOut.set('');
    } else {
      this.checkOut.set(iso);
    }
  }

  protected onCheckInInput(value: string): void {
    this.checkIn.set(value);
    if (this.checkOut() && this.checkOut() <= value) {
      this.checkOut.set('');
    }
    this.showMonthOf(value);
  }

  protected onCheckOutInput(value: string): void {
    this.checkOut.set(value);
    this.showMonthOf(value);
  }

  protected reset(): void {
    this.selectedTypeId.set('');
    this.searchText.set('');
    this.checkIn.set('');
    this.checkOut.set('');
    this.adults.set(1);
    this.children.set(0);
    this.notice.set('');
  }

  protected next(): void {
    const type = this.selectedType();
    if (!type || !this.canContinue()) {
      return;
    }
    this.continuing.set(true);
    this.notice.set('');
    this.api
      .availableRooms({
        checkIn: this.checkIn(),
        checkOut: this.checkOut(),
        guests: this.guests(),
        roomTypeId: type.id,
      })
      .subscribe({
        next: (result) => {
          this.continuing.set(false);
          const room = result.rooms[0];
          if (!room) {
            this.notice.set('Ya no quedan habitaciones de este tipo para esas fechas.');
            this.loadVisibleMonths(true);
            return;
          }
          void this.router.navigate(['/reservations'], {
            queryParams: {
              checkIn: this.checkIn(),
              checkOut: this.checkOut(),
              guests: this.guests(),
              roomId: room.id,
            },
          });
        },
        error: () => {
          this.continuing.set(false);
          this.notice.set('No se pudo verificar la disponibilidad. Intenta de nuevo.');
        },
      });
  }

  private showMonthOf(iso: string): void {
    if (!iso) {
      return;
    }
    const { year, month } = parseIso(iso);
    const shown = this.months().some((m) => m.year === year && m.month === month);
    if (!shown) {
      this.view.set({ year, month });
      this.loadVisibleMonths();
    }
  }

  private loadVisibleMonths(force = false): void {
    this.loadError.set('');
    for (const { year, month } of this.months()) {
      const key = monthKey(year, month);
      if (!force && this.calendars()[key]) {
        continue;
      }
      this.api.monthlyCalendar(year, month).subscribe({
        next: (calendar) => this.calendars.update((c) => ({ ...c, [key]: calendar })),
        error: () =>
          this.loadError.set('No se pudo cargar la ocupación. Los puntos pueden estar incompletos.'),
      });
    }
  }

  /** Utilidad de plantilla: día siguiente a una fecha. */
  protected readonly nextDay = addDaysIso;
}
