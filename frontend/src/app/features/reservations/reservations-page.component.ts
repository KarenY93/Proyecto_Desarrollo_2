import { CommonModule } from '@angular/common';
import { Component, OnInit, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { ActivatedRoute } from '@angular/router';
import { I18nService } from '../../core/i18n/i18n.service';
import {
  AvailabilityApiService,
  AvailableRoom,
} from '../availability/availability-api.service';
import {
  PriceQuote,
  Reservation,
  ReservationStatus,
  ReservationsApiService,
} from './reservations-api.service';

@Component({
  selector: 'app-reservations-page',
  standalone: true,
  imports: [CommonModule, FormsModule],
  templateUrl: './reservations-page.component.html',
  styleUrl: './reservations-page.component.css',
})
export class ReservationsPageComponent implements OnInit {
  private readonly reservationsApi = inject(ReservationsApiService);
  private readonly availabilityApi = inject(AvailabilityApiService);
  private readonly route = inject(ActivatedRoute);
  protected readonly i18n = inject(I18nService);

  // Booking form state
  checkIn = signal<string>(this.offsetIsoDate(3));
  checkOut = signal<string>(this.offsetIsoDate(5));
  guests = signal<number>(2);
  selectedRoomId = signal<string>('');
  guestName = signal<string>('');
  guestEmail = signal<string>('');

  availableRooms = signal<AvailableRoom[]>([]);
  quote = signal<PriceQuote | null>(null);
  submitting = signal<boolean>(false);
  formError = signal<string | null>(null);
  confirmationBanner = signal<string | null>(null);

  // Reservations list state
  reservations = signal<Reservation[]>([]);
  statusFilter = signal<ReservationStatus | ''>('');
  codeSearch = signal<string>('');
  listError = signal<string | null>(null);

  ngOnInit(): void {
    const query = this.route.snapshot.queryParamMap;
    const qCheckIn = query.get('checkIn');
    const qCheckOut = query.get('checkOut');
    const qGuests = query.get('guests');
    const qRoomId = query.get('roomId');

    if (qCheckIn) this.checkIn.set(qCheckIn);
    if (qCheckOut) this.checkOut.set(qCheckOut);
    if (qGuests && Number(qGuests) > 0) this.guests.set(Number(qGuests));
    if (qRoomId) this.selectedRoomId.set(qRoomId);

    this.refreshAvailableRooms();
    this.loadReservations();
  }

  refreshAvailableRooms(): void {
    this.formError.set(null);
    this.availabilityApi
      .searchAvailability({
        checkIn: this.checkIn(),
        checkOut: this.checkOut(),
        guests: this.guests(),
      })
      .subscribe({
        next: (res) => {
          this.availableRooms.set(res.rooms);
          const currentId = this.selectedRoomId();
          const stillAvailable = res.rooms.some((r) => r.id === currentId);
          if (!stillAvailable) {
            this.selectedRoomId.set(res.rooms[0]?.id ?? '');
          }
          this.refreshQuote();
        },
        error: (err) => {
          this.availableRooms.set([]);
          this.quote.set(null);
          this.formError.set(
            err?.error?.message || 'Rango de fechas inválido.',
          );
        },
      });
  }

  refreshQuote(): void {
    const roomId = this.selectedRoomId();
    if (!roomId) {
      this.quote.set(null);
      return;
    }

    this.reservationsApi
      .getQuote(roomId, this.checkIn(), this.checkOut())
      .subscribe({
        next: (q) => this.quote.set(q),
        error: () => this.quote.set(null),
      });
  }

  submitReservation(): void {
    this.formError.set(null);
    this.confirmationBanner.set(null);
    this.submitting.set(true);

    this.reservationsApi
      .create({
        roomId: this.selectedRoomId(),
        guestName: this.guestName(),
        guestEmail: this.guestEmail(),
        guests: this.guests(),
        checkIn: this.checkIn(),
        checkOut: this.checkOut(),
      })
      .subscribe({
        next: (created) => {
          this.submitting.set(false);
          this.confirmationBanner.set(
            `Reserva creada exitosamente. Código único: ${created.code} (Total: $${created.totalAmount.toLocaleString('es-CO')})`,
          );
          this.guestName.set('');
          this.guestEmail.set('');
          this.refreshAvailableRooms();
          this.loadReservations();
        },
        error: (err) => {
          this.submitting.set(false);
          this.formError.set(
            err?.error?.message || 'No se pudo crear la reserva.',
          );
        },
      });
  }

  loadReservations(): void {
    this.listError.set(null);
    this.reservationsApi
      .list({
        status: this.statusFilter(),
        code: this.codeSearch().trim() || undefined,
      })
      .subscribe({
        next: (list) => this.reservations.set(list),
        error: () => this.listError.set('No se pudieron cargar las reservas.'),
      });
  }

  confirmReservation(reservation: Reservation): void {
    this.reservationsApi.updateStatus(reservation.id, 'CONFIRMADA').subscribe({
      next: () => this.loadReservations(),
      error: (err) =>
        this.listError.set(
          err?.error?.message || 'No se pudo confirmar la reserva.',
        ),
    });
  }

  cancelReservation(reservation: Reservation): void {
    this.reservationsApi.cancel(reservation.id).subscribe({
      next: (res) => {
        const feeMsg = res.freeCancellation
          ? 'Cancelación sin cargo (≥ 48 h antes).'
          : `Cargo por cancelación tardía (< 48 h): $${res.cancellationFee.toLocaleString('es-CO')}.`;
        this.confirmationBanner.set(`Reserva ${res.code} cancelada. ${feeMsg}`);
        this.refreshAvailableRooms();
        this.loadReservations();
      },
      error: (err) =>
        this.listError.set(
          err?.error?.message || 'No se pudo cancelar la reserva.',
        ),
    });
  }

  private offsetIsoDate(daysFromToday: number): string {
    const date = new Date();
    date.setDate(date.getDate() + daysFromToday);
    return date.toISOString().slice(0, 10);
  }
}
