import { HttpErrorResponse } from '@angular/common/http';
import { Component, OnInit, computed, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { AuthService } from '../../core/auth/auth.service';
import { PushNotificationsService } from '../../core/notifications/push-notifications.service';
import { I18nService } from '../../core/i18n/i18n.service';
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
import type {
  AvailableRoom,
  MonthlyOccupancyCalendarResponse,
} from '../availability/availability-api.service';
import { CatalogApiService } from '../catalog/catalog-api.service';
import { RoomTypeItem, formatCop } from '../catalog/catalog.models';
import { BookingApiService, fullDaysFor } from './booking-api.service';
import {
  PriceQuote,
  Reservation,
  loadGuestMemory,
  saveGuestBooking,
} from './booking.models';

type BookingStage = 'dates' | 'guest' | 'confirm' | 'success';

interface Step {
  label: string;
  done: boolean;
  current: boolean;
}

const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const monthKey = (year: number, month: number): string =>
  `${year}-${String(month).padStart(2, '0')}`;

@Component({
  selector: 'app-booking-page',
  imports: [FormsModule, MonthCalendarComponent, RouterLink],
  templateUrl: './booking-page.component.html',
  styleUrl: './booking-page.component.css',
})
export class BookingPageComponent implements OnInit {
  private readonly catalog = inject(CatalogApiService);
  private readonly api = inject(BookingApiService);
  private readonly router = inject(Router);
  private readonly route = inject(ActivatedRoute);
  private readonly auth = inject(AuthService);
  private readonly push = inject(PushNotificationsService);
  protected readonly i18n = inject(I18nService);

  protected readonly today = todayIso();
  protected readonly maxGuests = 6;
  protected readonly counts = [1, 2, 3, 4, 5, 6];
  protected readonly cop = formatCop;

  protected readonly isGuest = computed(() => this.auth.role() === 'HUESPED');
  protected readonly stage = signal<BookingStage>('dates');

  protected readonly types = signal<RoomTypeItem[]>([]);
  protected readonly selectedTypeId = signal('');
  protected readonly searchText = signal('');
  protected readonly checkIn = signal('');
  protected readonly checkOut = signal('');
  protected readonly adults = signal(1);
  protected readonly children = signal(0);

  protected readonly assignedRoom = signal<AvailableRoom | null>(null);
  protected readonly quote = signal<PriceQuote | null>(null);
  protected readonly guestName = signal('');
  protected readonly guestEmail = signal('');
  protected readonly guestFormError = signal('');
  protected readonly submitting = signal(false);
  protected readonly submitError = signal('');
  protected readonly createdReservation = signal<Reservation | null>(null);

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
    const stage = this.stage();
    const done = [
      !!this.selectedType(),
      this.validRange() && !this.blockedNight(),
      stage === 'confirm' || stage === 'success',
      stage === 'success',
    ];
    const currentIndex = done.indexOf(false);
    const stepLabels = this.i18n.lang() === 'en'
      ? ['Room', 'Dates', 'Guest', 'Confirm']
      : ['Habitación', 'Fechas', 'Huésped', 'Confirmar'];
    return stepLabels.map((label, i) => ({
      label,
      done: done[i],
      current: i === currentIndex,
    }));
  });

  ngOnInit(): void {
    const query = this.route.snapshot.queryParamMap;
    const roomTypeId = query.get('roomTypeId');
    const qCheckIn = query.get('checkIn');
    const qCheckOut = query.get('checkOut');
    const qGuests = Number(query.get('guests'));

    if (roomTypeId) {
      this.selectedTypeId.set(roomTypeId);
    }
    if (qCheckIn && qCheckOut && qCheckIn >= this.today && qCheckOut > qCheckIn) {
      this.checkIn.set(qCheckIn);
      this.checkOut.set(qCheckOut);
      this.showMonthOf(qCheckIn);
    }
    if (Number.isInteger(qGuests) && qGuests >= 1) {
      const adults = Math.min(6, qGuests);
      const children = Math.min(6, Math.max(0, qGuests - adults));
      this.adults.set(adults);
      this.children.set(children);
    }

    const username = this.auth.session()?.username;
    if (this.isGuest() && username) {
      const memory = loadGuestMemory(username);
      if (memory.guestName) {
        this.guestName.set(memory.guestName);
      }
      if (memory.guestEmail) {
        this.guestEmail.set(memory.guestEmail);
      }
    }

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
    this.stage.set('dates');
    this.selectedTypeId.set('');
    this.searchText.set('');
    this.checkIn.set('');
    this.checkOut.set('');
    this.adults.set(1);
    this.children.set(0);
    this.assignedRoom.set(null);
    this.quote.set(null);
    this.guestFormError.set('');
    this.submitError.set('');
    this.createdReservation.set(null);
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
          const room = result.rooms[0];
          if (!room) {
            this.continuing.set(false);
            this.notice.set('Ya no quedan habitaciones de este tipo para esas fechas.');
            this.loadVisibleMonths(true);
            return;
          }
          if (!this.isGuest()) {
            this.continuing.set(false);
            void this.router.navigate(['/reservations'], {
              queryParams: {
                checkIn: this.checkIn(),
                checkOut: this.checkOut(),
                guests: this.guests(),
                roomId: room.id,
              },
            });
            return;
          }

          this.assignedRoom.set(room);
          this.api.quote(room.id, this.checkIn(), this.checkOut()).subscribe({
            next: (q) => {
              this.continuing.set(false);
              this.quote.set(q);
              this.guestFormError.set('');
              this.submitError.set('');
              this.stage.set('guest');
            },
            error: () => {
              this.continuing.set(false);
              this.notice.set('No se pudo calcular la tarifa. Intenta de nuevo.');
            },
          });
        },
        error: () => {
          this.continuing.set(false);
          this.notice.set('No se pudo verificar la disponibilidad. Intenta de nuevo.');
        },
      });
  }

  protected backToDates(): void {
    this.guestFormError.set('');
    this.submitError.set('');
    this.stage.set('dates');
  }

  protected proceedToConfirm(): void {
    const name = this.guestName().trim();
    const email = this.guestEmail().trim();
    if (name.length < 2) {
      this.guestFormError.set('Ingresa tu nombre completo (mínimo 2 caracteres).');
      return;
    }
    if (!EMAIL_REGEX.test(email)) {
      this.guestFormError.set('Ingresa un correo electrónico válido.');
      return;
    }
    this.guestFormError.set('');
    this.submitError.set('');
    this.stage.set('confirm');
  }

  protected backToGuest(): void {
    this.submitError.set('');
    this.stage.set('guest');
  }

  protected confirmBooking(): void {
    const room = this.assignedRoom();
    if (!room || this.submitting()) {
      return;
    }
    this.submitting.set(true);
    this.submitError.set('');
    this.api
      .createReservation({
        roomId: room.id,
        guestName: this.guestName().trim(),
        guestEmail: this.guestEmail().trim(),
        guests: this.guests(),
        checkIn: this.checkIn(),
        checkOut: this.checkOut(),
      })
      .subscribe({
        next: (created) => {
          this.submitting.set(false);
          this.createdReservation.set(created);
          const username = this.auth.session()?.username;
          if (username) {
            saveGuestBooking(username, created.guestName, created.guestEmail, created.code);
          }
          void this.push.notify(
            'Reserva confirmada',
            `Código ${created.code} · Check-in ${created.checkIn} al ${created.checkOut}.`,
            'success',
            `booking-${created.code}`,
          );
          this.stage.set('success');
        },
        error: (err: unknown) => {
          this.submitting.set(false);
          this.submitError.set(this.messageForBookingError(err));
        },
      });
  }

  private messageForBookingError(err: unknown): string {
    if (err instanceof HttpErrorResponse) {
      if (err.status === 409) {
        return 'La habitación acaba de ser reservada para esas fechas. Vuelve a elegir fechas o tipo.';
      }
      const msg = (err.error as { message?: string | string[] } | null)?.message;
      if (msg) {
        return Array.isArray(msg) ? msg.join(' ') : msg;
      }
    }
    return 'No se pudo completar la reserva. Intenta de nuevo.';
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
