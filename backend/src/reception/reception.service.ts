import {
  BadRequestException,
  ConflictException,
  Inject,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { HotelStoreService } from '../common/hotel-store.service.js';
import { formatIsoDate } from '../common/hotel.types.js';
import type { Reservation, Room } from '../common/hotel.types.js';
import { ReservationsService } from '../reservations/reservations.service.js';
import { SuppliesService } from '../supplies/supplies.service.js';
import { buildAccountLines } from './account-pdf.js';
import type {
  AccountStatement,
  ChangeRoomResult,
  CheckInResult,
  CheckOutResult,
} from './reception.types.js';
import { buildPdf } from './simple-pdf.js';

@Injectable()
export class ReceptionService {
  constructor(
    @Inject(HotelStoreService) private readonly hotel: HotelStoreService,
    @Inject(ReservationsService)
    private readonly reservations: ReservationsService,
    @Inject(SuppliesService) private readonly supplies: SuppliesService,
  ) {}

  // Los métodos son síncronos (sin await), así que cada operación es atómica
  // dentro del proceso de Node.

  checkIn(reservationId: string, now: Date = new Date()): CheckInResult {
    const reservation = this.reservations.findById(reservationId);
    if (reservation.status !== 'CONFIRMADA') {
      throw new ConflictException(
        `Solo se puede hacer check-in a reservas confirmadas; esta reserva está ${reservation.status}.`,
      );
    }

    const today = formatIsoDate(now);
    if (today < reservation.checkIn) {
      throw new ConflictException(
        `El check-in solo es posible desde la fecha de entrada (${reservation.checkIn}).`,
      );
    }
    if (today >= reservation.checkOut) {
      throw new ConflictException(
        'La fecha de salida de esta reserva ya pasó; no se puede hacer check-in.',
      );
    }

    const room = this.requireRoom(reservation.roomId);
    if (room.status !== 'DISPONIBLE') {
      throw new ConflictException(
        `La habitación ${room.number} no está lista para el ingreso (estado: ${room.status}).`,
      );
    }

    const updated = this.reservations.updateStatus(reservation.id, 'EN_CURSO');
    const updatedRoom = this.hotel.updateRoom(room.id, {
      status: 'OCUPADA',
    }) as Room;
    return { reservation: updated, room: updatedRoom };
  }

  checkOut(reservationId: string, now: Date = new Date()): CheckOutResult {
    const reservation = this.reservations.findById(reservationId);
    if (reservation.status !== 'EN_CURSO') {
      throw new ConflictException(
        `Solo se puede hacer check-out a estadías en curso; esta reserva está ${reservation.status}.`,
      );
    }

    const room = this.requireRoom(reservation.roomId);
    const updated = this.reservations.updateStatus(
      reservation.id,
      'FINALIZADA',
    );
    const updatedRoom = this.hotel.updateRoom(room.id, {
      status: 'EN_LIMPIEZA',
    }) as Room;
    return {
      reservation: updated,
      room: updatedRoom,
      account: this.buildAccount(updated, updatedRoom, now),
    };
  }

  changeRoom(
    reservationId: string,
    newRoomId: string,
    now: Date = new Date(),
  ): ChangeRoomResult {
    const reservation = this.reservations.findById(reservationId);
    if (reservation.status !== 'EN_CURSO') {
      throw new ConflictException(
        `Solo se puede cambiar de habitación una estadía en curso; esta reserva está ${reservation.status}.`,
      );
    }
    if (newRoomId === reservation.roomId) {
      throw new BadRequestException('La reserva ya está en esa habitación.');
    }

    const current = this.requireRoom(reservation.roomId);
    const target = this.requireRoom(newRoomId);
    if (target.status !== 'DISPONIBLE') {
      throw new ConflictException(
        `La habitación ${target.number} no está disponible (estado: ${target.status}).`,
      );
    }

    const roomType = this.hotel.getRoomTypeById(target.roomTypeId);
    if (!roomType) {
      throw new NotFoundException(
        `No existe el tipo de habitación "${target.roomTypeId}".`,
      );
    }
    if (reservation.guests > roomType.capacity) {
      throw new BadRequestException(
        `La habitación ${target.number} admite ${roomType.capacity} huéspedes y la reserva tiene ${reservation.guests}.`,
      );
    }

    const today = formatIsoDate(now);
    const from = today > reservation.checkIn ? today : reservation.checkIn;
    if (
      from < reservation.checkOut &&
      this.hotel.hasBlockingOverlap(target.id, from, reservation.checkOut)
    ) {
      throw new ConflictException(
        `La habitación ${target.number} tiene otra reserva en las noches que quedan de la estadía.`,
      );
    }

    const updated = this.hotel.updateReservation(reservation.id, {
      roomId: target.id,
    }) as Reservation;
    const previousRoom = this.hotel.updateRoom(current.id, {
      status: 'EN_LIMPIEZA',
    }) as Room;
    const newRoom = this.hotel.updateRoom(target.id, {
      status: 'OCUPADA',
    }) as Room;
    return { reservation: updated, previousRoom, room: newRoom };
  }

  getAccount(reservationId: string, now: Date = new Date()): AccountStatement {
    const reservation = this.reservations.findById(reservationId);
    if (
      reservation.status !== 'EN_CURSO' &&
      reservation.status !== 'FINALIZADA'
    ) {
      throw new ConflictException(
        `La cuenta solo está disponible para estadías en curso o finalizadas; esta reserva está ${reservation.status}.`,
      );
    }
    const room = this.requireRoom(reservation.roomId);
    return this.buildAccount(reservation, room, now);
  }

  getAccountPdf(
    reservationId: string,
    now?: Date,
  ): { filename: string; content: Buffer } {
    const account = this.getAccount(reservationId, now);
    return {
      filename: `cuenta-${account.code}.pdf`,
      content: buildPdf(buildAccountLines(account)),
    };
  }

  private buildAccount(
    reservation: Reservation,
    room: Room,
    now: Date,
  ): AccountStatement {
    const charges = this.supplies.getReservationCharges(reservation.id);
    const roomTypeName =
      this.hotel.getRoomTypeById(room.roomTypeId)?.name ?? room.roomTypeId;
    return {
      reservationId: reservation.id,
      code: reservation.code,
      status: reservation.status,
      guestName: reservation.guestName,
      guestEmail: reservation.guestEmail,
      roomNumber: room.number,
      roomTypeName,
      checkIn: reservation.checkIn,
      checkOut: reservation.checkOut,
      nights: reservation.nights,
      lodging: {
        baseRate: reservation.baseRate,
        baseSubtotal: reservation.nights * reservation.baseRate,
        highSeasonSurcharge: reservation.highSeasonSurcharge,
        total: reservation.totalAmount,
      },
      consumptions: charges.consumptions,
      consumptionsTotal: charges.total,
      total: reservation.totalAmount + charges.total,
      issuedAt: now.toISOString(),
    };
  }

  private requireRoom(roomId: string): Room {
    const room = this.hotel.getRoomById(roomId);
    if (!room) {
      throw new NotFoundException(`No existe la habitación "${roomId}".`);
    }
    return room;
  }
}
