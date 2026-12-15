import { HttpErrorResponse } from '@angular/common/http';
import { Component, OnInit, computed, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { forkJoin } from 'rxjs';
import { PushNotificationsService } from '../../core/notifications/push-notifications.service';
import { I18nService } from '../../core/i18n/i18n.service';
import {
  RESERVATION_STATUS_LABELS,
  Reservation,
  ReservationStatus,
} from '../booking/booking.models';
import { RoomTypeItem, formatCop } from '../catalog/catalog.models';
import { ReceptionApiService } from './reception-api.service';
import {
  AccountStatement,
  ROOM_STATUS_LABELS,
  ReceptionRoom,
  RoomOperationalStatus,
} from './reception.models';

export type ReceptionFilter = 'ACTIVAS' | ReservationStatus | 'TODAS';

@Component({
  selector: 'app-reception-page',
  imports: [FormsModule],
  templateUrl: './reception-page.component.html',
  styleUrl: './reception-page.component.css',
})
export class ReceptionPageComponent implements OnInit {
  private readonly api = inject(ReceptionApiService);
  private readonly push = inject(PushNotificationsService);
  protected readonly i18n = inject(I18nService);

  protected readonly cop = formatCop;
  protected readonly reservationLabels = RESERVATION_STATUS_LABELS;
  protected readonly roomStatusLabels = ROOM_STATUS_LABELS;

  protected readonly reservations = signal<Reservation[]>([]);
  protected readonly rooms = signal<ReceptionRoom[]>([]);
  protected readonly roomTypes = signal<RoomTypeItem[]>([]);

  protected readonly statusFilter = signal<ReceptionFilter>('ACTIVAS');
  protected readonly searchQuery = signal('');

  protected readonly loading = signal(false);
  protected readonly busyId = signal<string | null>(null);
  protected readonly error = signal('');
  protected readonly notice = signal('');

  // Confirmación inline de check-out
  protected readonly confirmCheckOutId = signal<string | null>(null);

  // Panel inline de cambio de habitación
  protected readonly changingRoomForId = signal<string | null>(null);
  protected readonly selectedNewRoomId = signal('');

  // Panel de cuenta de estadía
  protected readonly account = signal<AccountStatement | null>(null);
  protected readonly loadingAccountId = signal<string | null>(null);
  protected readonly downloadingPdfId = signal<string | null>(null);

  protected readonly roomsById = computed<Record<string, ReceptionRoom>>(() => {
    const map: Record<string, ReceptionRoom> = {};
    for (const room of this.rooms()) {
      map[room.id] = room;
    }
    return map;
  });

  protected readonly typesById = computed<Record<string, RoomTypeItem>>(() => {
    const map: Record<string, RoomTypeItem> = {};
    for (const type of this.roomTypes()) {
      map[type.id] = type;
    }
    return map;
  });

  protected readonly counts = computed(() => {
    const list = this.reservations();
    return {
      confirmadas: list.filter((r) => r.status === 'CONFIRMADA').length,
      enCurso: list.filter((r) => r.status === 'EN_CURSO').length,
      finalizadas: list.filter((r) => r.status === 'FINALIZADA').length,
      habitacionesLibres: this.rooms().filter((r) => r.status === 'DISPONIBLE')
        .length,
    };
  });

  protected readonly filteredReservations = computed(() => {
    const filter = this.statusFilter();
    const query = this.searchQuery().trim().toLowerCase();

    return this.reservations()
      .filter((res) => {
        if (filter === 'ACTIVAS') {
          return res.status === 'CONFIRMADA' || res.status === 'EN_CURSO';
        }
        if (filter !== 'TODAS' && res.status !== filter) {
          return false;
        }
        return true;
      })
      .filter((res) => {
        if (!query) {
          return true;
        }
        const room = this.roomsById()[res.roomId];
        return (
          res.code.toLowerCase().includes(query) ||
          res.guestName.toLowerCase().includes(query) ||
          res.guestEmail.toLowerCase().includes(query) ||
          (room?.number.toLowerCase().includes(query) ?? false)
        );
      });
  });

  ngOnInit(): void {
    this.loadData();
  }

  protected loadData(): void {
    this.loading.set(true);
    this.error.set('');
    forkJoin({
      reservations: this.api.listReservations(),
      rooms: this.api.listRooms(),
      roomTypes: this.api.listRoomTypes(),
    }).subscribe({
      next: ({ reservations, rooms, roomTypes }) => {
        this.reservations.set(reservations);
        this.rooms.set(rooms);
        this.roomTypes.set(roomTypes);
        this.loading.set(false);
      },
      error: (err) => {
        this.error.set(
          this.extractError(
            err,
            'No se pudieron cargar los datos de recepción.',
          ),
        );
        this.loading.set(false);
      },
    });
  }

  protected setFilter(filter: ReceptionFilter): void {
    this.statusFilter.set(filter);
  }

  protected roomLabel(roomId: string): string {
    const room = this.roomsById()[roomId];
    if (!room) {
      return roomId;
    }
    const type = this.typesById()[room.roomTypeId];
    return type ? `Hab. ${room.number} · ${type.name}` : `Hab. ${room.number}`;
  }

  protected roomStatus(roomId: string): RoomOperationalStatus | null {
    return this.roomsById()[roomId]?.status ?? null;
  }

  protected candidateRoomsFor(res: Reservation): ReceptionRoom[] {
    const types = this.typesById();
    return this.rooms().filter((room) => {
      if (room.id === res.roomId || room.status !== 'DISPONIBLE') {
        return false;
      }
      const type = types[room.roomTypeId];
      return !type || type.capacity >= res.guests;
    });
  }

  protected roomOptionLabel(room: ReceptionRoom): string {
    const type = this.typesById()[room.roomTypeId];
    if (!type) {
      return `Hab. ${room.number} (Piso ${room.floor})`;
    }
    return `Hab. ${room.number} · ${type.name} (cap. ${type.capacity})`;
  }

  protected doCheckIn(res: Reservation): void {
    this.clearFeedback();
    this.busyId.set(res.id);
    this.api.checkIn(res.id).subscribe({
      next: ({ reservation, room }) => {
        this.replaceReservation(reservation);
        this.replaceRoom(room);
        this.busyId.set(null);
        const checkInMsg = `Check-in registrado para ${reservation.code} en la habitación ${room.number}.`;
        this.notice.set(checkInMsg);
        void this.push.notify('Check-in completado', checkInMsg, 'success', `checkin-${reservation.code}`);
      },
      error: (err) => {
        this.busyId.set(null);
        this.error.set(this.extractError(err, 'No se pudo realizar el check-in.'));
      },
    });
  }

  protected askCheckOut(res: Reservation): void {
    this.clearFeedback();
    this.changingRoomForId.set(null);
    this.confirmCheckOutId.set(res.id);
  }

  protected cancelCheckOut(): void {
    this.confirmCheckOutId.set(null);
  }

  protected confirmCheckOut(res: Reservation): void {
    this.clearFeedback();
    this.busyId.set(res.id);
    this.api.checkOut(res.id).subscribe({
      next: ({ reservation, room, account }) => {
        this.replaceReservation(reservation);
        this.replaceRoom(room);
        this.confirmCheckOutId.set(null);
        this.busyId.set(null);
        this.account.set(account);
        const checkOutMsg = `Check-out completado para ${reservation.code}. Habitación ${room.number} pasada a En limpieza. Total: ${this.cop(account.total)}.`;
        this.notice.set(checkOutMsg);
        void this.push.notify('Check-out completado', checkOutMsg, 'info', `checkout-${reservation.code}`);
      },
      error: (err) => {
        this.busyId.set(null);
        this.error.set(
          this.extractError(err, 'No se pudo realizar el check-out.'),
        );
      },
    });
  }

  protected openChangeRoom(res: Reservation): void {
    this.clearFeedback();
    this.confirmCheckOutId.set(null);
    this.changingRoomForId.set(res.id);
    const candidates = this.candidateRoomsFor(res);
    this.selectedNewRoomId.set(candidates[0]?.id ?? '');
  }

  protected cancelChangeRoom(): void {
    this.changingRoomForId.set(null);
    this.selectedNewRoomId.set('');
  }

  protected submitChangeRoom(res: Reservation): void {
    const newRoomId = this.selectedNewRoomId();
    if (!newRoomId) {
      this.error.set('Selecciona una habitación disponible para continuar.');
      return;
    }
    this.clearFeedback();
    this.busyId.set(res.id);
    this.api.changeRoom(res.id, newRoomId).subscribe({
      next: ({ reservation, previousRoom, room }) => {
        this.replaceReservation(reservation);
        this.replaceRoom(previousRoom);
        this.replaceRoom(room);
        this.changingRoomForId.set(null);
        this.selectedNewRoomId.set('');
        this.busyId.set(null);
        this.notice.set(
          `Reserva ${reservation.code} trasladada de Hab. ${previousRoom.number} (En limpieza) a Hab. ${room.number}.`,
        );
        if (this.account()?.reservationId === reservation.id) {
          this.viewAccount(reservation);
        }
      },
      error: (err) => {
        this.busyId.set(null);
        this.error.set(
          this.extractError(err, 'No se pudo cambiar la habitación.'),
        );
      },
    });
  }

  protected viewAccount(res: Reservation): void {
    this.error.set('');
    this.loadingAccountId.set(res.id);
    this.api.getAccount(res.id).subscribe({
      next: (statement) => {
        this.account.set(statement);
        this.loadingAccountId.set(null);
      },
      error: (err) => {
        this.loadingAccountId.set(null);
        this.error.set(
          this.extractError(err, 'No se pudo consultar la cuenta de la estadía.'),
        );
      },
    });
  }

  protected closeAccount(): void {
    this.account.set(null);
  }

  protected downloadPdf(reservationId: string, code: string): void {
    this.error.set('');
    this.downloadingPdfId.set(reservationId);
    this.api.downloadAccountPdf(reservationId).subscribe({
      next: (blob) => {
        this.triggerBlobDownload(blob, `cuenta-${code}.pdf`);
        this.downloadingPdfId.set(null);
      },
      error: (err) => {
        this.downloadingPdfId.set(null);
        this.error.set(
          this.extractError(err, 'No se pudo descargar la cuenta en PDF.'),
        );
      },
    });
  }

  protected triggerBlobDownload(blob: Blob, filename: string): void {
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = filename;
    link.click();
    URL.revokeObjectURL(url);
  }

  protected formatDateTime(iso: string): string {
    const date = new Date(iso);
    if (Number.isNaN(date.getTime())) {
      return iso;
    }
    return date.toLocaleString('es-CO', {
      dateStyle: 'medium',
      timeStyle: 'short',
    });
  }

  private replaceReservation(updated: Reservation): void {
    this.reservations.update((list) =>
      list.map((item) => (item.id === updated.id ? updated : item)),
    );
  }

  private replaceRoom(updated: ReceptionRoom): void {
    this.rooms.update((list) =>
      list.map((item) => (item.id === updated.id ? updated : item)),
    );
  }

  private clearFeedback(): void {
    this.error.set('');
    this.notice.set('');
  }

  private extractError(err: unknown, fallback: string): string {
    if (err instanceof HttpErrorResponse) {
      const msg = (err.error as { message?: string | string[] } | null)?.message;
      if (Array.isArray(msg) && msg.length > 0) {
        return msg.join(' ');
      }
      if (typeof msg === 'string' && msg.trim()) {
        return msg;
      }
    }
    return fallback;
  }
}
