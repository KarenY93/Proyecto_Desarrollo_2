import { HttpErrorResponse } from '@angular/common/http';
import { Component, OnInit, computed, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { catchError, forkJoin, of } from 'rxjs';
import { RouterLink } from '@angular/router';
import { AuthService } from '../../core/auth/auth.service';
import { PushNotificationsService } from '../../core/notifications/push-notifications.service';
import { I18nService } from '../../core/i18n/i18n.service';
import {
  BookingApiService,
} from '../booking/booking-api.service';
import {
  RESERVATION_STATUS_LABELS,
  Reservation,
  ReservationStatus,
  RoomSummary,
  loadGuestMemory,
} from '../booking/booking.models';
import { CatalogApiService } from '../catalog/catalog-api.service';
import { RoomTypeItem, formatCop } from '../catalog/catalog.models';

const FREE_CANCELLATION_HOURS = 48;
const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const NOT_FOUND =
  'No encontramos una reserva con ese código y correo. Revisa que estén bien escritos.';

@Component({
  selector: 'app-my-reservations-page',
  imports: [FormsModule, RouterLink],
  templateUrl: './my-reservations-page.component.html',
  styleUrl: './my-reservations-page.component.css',
})
export class MyReservationsPageComponent implements OnInit {
  private readonly api = inject(BookingApiService);
  private readonly catalog = inject(CatalogApiService);
  private readonly auth = inject(AuthService);
  private readonly push = inject(PushNotificationsService);
  protected readonly i18n = inject(I18nService);

  protected readonly cop = formatCop;
  protected readonly statusLabels = RESERVATION_STATUS_LABELS;

  protected readonly emailFilter = signal('');
  protected readonly codeFilter = signal('');
  protected readonly statusFilter = signal<ReservationStatus | ''>('');
  protected readonly rememberedCodes = signal<string[]>([]);

  protected readonly reservations = signal<Reservation[]>([]);
  private readonly roomsById = signal<Record<string, RoomSummary>>({});
  private readonly typesById = signal<Record<string, RoomTypeItem>>({});

  protected readonly loading = signal(false);
  protected readonly searched = signal(false);
  protected readonly error = signal('');
  protected readonly banner = signal<{ text: string; warn: boolean } | null>(null);
  protected readonly confirmCancelId = signal<string | null>(null);
  protected readonly cancellingId = signal<string | null>(null);

  /** Hay algo que consultar: un código escrito o reservas guardadas en este dispositivo. */
  protected readonly hasCriteria = computed(
    () => !!this.codeFilter().trim() || this.rememberedCodes().length > 0,
  );

  ngOnInit(): void {
    const username = this.auth.session()?.username ?? '';
    if (username) {
      const memory = loadGuestMemory(username);
      if (memory.guestEmail) {
        this.emailFilter.set(memory.guestEmail);
      }
      this.rememberedCodes.set(memory.codes);
    }

    this.loadCatalogMetadata();
    if (this.hasCriteria()) {
      this.load();
    }
  }

  protected search(): void {
    this.banner.set(null);
    this.confirmCancelId.set(null);
    this.load();
  }

  protected onStatusChange(status: ReservationStatus | ''): void {
    this.statusFilter.set(status);
    if (this.hasCriteria()) {
      this.load();
    }
  }

  protected clearFilters(): void {
    this.emailFilter.set('');
    this.codeFilter.set('');
    this.statusFilter.set('');
    this.error.set('');
    this.banner.set(null);
    this.confirmCancelId.set(null);
    if (this.rememberedCodes().length > 0) {
      this.load();
    } else {
      this.reservations.set([]);
      this.searched.set(false);
    }
  }

  protected roomLabel(roomId: string): string {
    const room = this.roomsById()[roomId];
    if (!room) {
      return roomId;
    }
    const type = this.typesById()[room.roomTypeId];
    return type ? `Hab. ${room.number} · ${type.name}` : `Hab. ${room.number}`;
  }

  protected canCancel(res: Reservation): boolean {
    return res.status === 'PENDIENTE' || res.status === 'CONFIRMADA';
  }

  protected askCancel(res: Reservation): void {
    this.banner.set(null);
    this.confirmCancelId.set(res.id);
  }

  protected dismissCancel(): void {
    this.confirmCancelId.set(null);
  }

  protected estimatedFee(res: Reservation): number {
    const checkInUtc = new Date(`${res.checkIn}T15:00:00.000Z`).getTime();
    const hoursLeft = (checkInUtc - Date.now()) / (1000 * 60 * 60);
    if (hoursLeft >= FREE_CANCELLATION_HOURS) {
      return 0;
    }
    return Math.min(res.baseRate, res.totalAmount);
  }

  protected confirmCancel(res: Reservation): void {
    if (this.cancellingId()) {
      return;
    }
    this.cancellingId.set(res.id);
    this.error.set('');
    this.api.cancelReservation(res.id).subscribe({
      next: (result) => {
        this.cancellingId.set(null);
        this.confirmCancelId.set(null);
        this.reservations.update((list) =>
          list.map((item) =>
            item.id === res.id
              ? {
                  ...item,
                  status: result.status,
                  cancellationFee: result.cancellationFee,
                  cancelledAt: result.cancelledAt,
                }
              : item,
          ),
        );
        const cancelMsg = result.freeCancellation
          ? `Reserva ${result.code} cancelada sin cargo (≥ 48 h antes del check-in).`
          : `Reserva ${result.code} cancelada. Cargo por cancelación tardía: ${this.cop(result.cancellationFee)}.`;
        this.banner.set({
          text: cancelMsg,
          warn: !result.freeCancellation,
        });
        void this.push.notify(
          'Reserva cancelada',
          cancelMsg,
          result.freeCancellation ? 'info' : 'warn',
          `cancel-${result.code}`,
        );
      },
      error: (err: unknown) => {
        this.cancellingId.set(null);
        this.error.set(this.messageForError(err, 'No se pudo cancelar la reserva.'));
      },
    });
  }

  /**
   * Nunca se descarga la lista completa de reservas del hotel: cada reserva se
   * consulta por su código. Una reserva ajena solo se muestra si el correo
   * escrito coincide con el de la reserva.
   */
  protected load(): void {
    const code = this.codeFilter().trim().toUpperCase();
    const email = this.emailFilter().trim().toLowerCase();
    const status = this.statusFilter();
    this.error.set('');

    if (code) {
      this.searched.set(true);
      if (!EMAIL_REGEX.test(email)) {
        this.reservations.set([]);
        this.error.set('Escribe también el correo con el que hiciste la reserva.');
        return;
      }
      this.loading.set(true);
      this.api.findReservationByCode(code).subscribe({
        next: (res) => {
          this.loading.set(false);
          if (res.guestEmail.trim().toLowerCase() !== email) {
            // Misma respuesta que si no existiera, para no revelar reservas ajenas.
            this.reservations.set([]);
            this.error.set(NOT_FOUND);
            return;
          }
          this.reservations.set(!status || res.status === status ? [res] : []);
        },
        error: (err: unknown) => {
          this.loading.set(false);
          this.reservations.set([]);
          this.error.set(
            err instanceof HttpErrorResponse && err.status === 404
              ? NOT_FOUND
              : this.messageForError(err, 'No se pudo consultar la reserva.'),
          );
        },
      });
      return;
    }

    const codes = [...new Set(this.rememberedCodes().map((c) => c.toUpperCase()))];
    if (codes.length === 0) {
      this.reservations.set([]);
      this.searched.set(false);
      return;
    }
    this.loading.set(true);
    this.searched.set(true);
    forkJoin(
      codes.map((c) => this.api.findReservationByCode(c).pipe(catchError(() => of(null)))),
    ).subscribe((found) => {
      this.loading.set(false);
      const list = found
        .filter((r): r is Reservation => r !== null)
        .filter((r) => !status || r.status === status);
      list.sort((a, b) => b.createdAt.localeCompare(a.createdAt));
      this.reservations.set(list);
    });
  }

  private loadCatalogMetadata(): void {
    this.catalog.list().subscribe({
      next: (types) => {
        const map: Record<string, RoomTypeItem> = {};
        for (const t of types) {
          map[t.id] = t;
        }
        this.typesById.set(map);
      },
      error: () => {
        // Si falla el catálogo, se muestra el identificador de habitación.
      },
    });
    this.api.listRooms().subscribe({
      next: (rooms) => {
        const map: Record<string, RoomSummary> = {};
        for (const r of rooms) {
          map[r.id] = r;
        }
        this.roomsById.set(map);
      },
      error: () => {
        // Si falla inventario, se muestra el identificador de habitación.
      },
    });
  }

  private messageForError(err: unknown, fallback: string): string {
    if (err instanceof HttpErrorResponse) {
      const msg = (err.error as { message?: string | string[] } | null)?.message;
      if (msg) {
        return Array.isArray(msg) ? msg.join(' ') : msg;
      }
    }
    return fallback;
  }
}
