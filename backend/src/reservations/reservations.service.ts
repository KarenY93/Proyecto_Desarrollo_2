import { randomBytes } from 'node:crypto';
import {
  BadRequestException,
  ConflictException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { HotelStoreService } from '../common/hotel-store.service.js';
import { RoomLockManager } from './room-lock.manager.js';
import {
  Reservation,
  ReservationStatus,
  calculateNights,
  formatIsoDate,
  parseIsoDate,
} from '../common/hotel.types.js';
import type {
  CancelReservationResponse,
  CreateReservationDto,
  PriceQuoteResponse,
} from './reservations.dto.js';

const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const HIGH_SEASON_MONTHS = new Set<number>([1, 6, 7, 12]);
const HIGH_SEASON_SURCHARGE_RATE = 0.25;
const FREE_CANCELLATION_HOURS = 48;

const ALLOWED_TRANSITIONS: Record<ReservationStatus, ReservationStatus[]> = {
  PENDIENTE: ['CONFIRMADA', 'CANCELADA'],
  CONFIRMADA: ['EN_CURSO', 'CANCELADA'],
  EN_CURSO: ['FINALIZADA'],
  FINALIZADA: [],
  CANCELADA: [],
};

@Injectable()
export class ReservationsService {
  constructor(
    private readonly store: HotelStoreService,
    private readonly roomLock: RoomLockManager = new RoomLockManager(),
  ) {}

  findAll(filters?: {
    status?: ReservationStatus;
    code?: string;
  }): Reservation[] {
    let list = this.store.getReservations();
    if (filters?.status) {
      list = list.filter((r) => r.status === filters.status);
    }
    if (filters?.code) {
      const needle = filters.code.trim().toUpperCase();
      list = list.filter((r) => r.code.toUpperCase().includes(needle));
    }
    return list;
  }

  findById(id: string): Reservation {
    const reservation = this.store.getReservationById(id);
    if (!reservation) {
      throw new NotFoundException(`Reservation with id "${id}" not found`);
    }
    return reservation;
  }

  findByCode(code: string): Reservation {
    const reservation = this.store.getReservationByCode(code);
    if (!reservation) {
      throw new NotFoundException(`Reservation with code "${code}" not found`);
    }
    return reservation;
  }

  calculateQuote(
    roomId: string,
    checkIn: string,
    checkOut: string,
  ): PriceQuoteResponse {
    const { room, roomType, nights } = this.validateRoomAndDates(
      roomId,
      checkIn,
      checkOut,
    );

    const highSeasonNights = this.countHighSeasonNights(checkIn, nights);
    const baseSubtotal = nights * roomType.baseRate;
    const highSeasonSurcharge = Math.round(
      highSeasonNights * roomType.baseRate * HIGH_SEASON_SURCHARGE_RATE,
    );
    const totalAmount = baseSubtotal + highSeasonSurcharge;

    return {
      roomId: room.id,
      roomNumber: room.number,
      roomTypeName: roomType.name,
      checkIn,
      checkOut,
      nights,
      baseRate: roomType.baseRate,
      baseSubtotal,
      highSeasonNights,
      highSeasonSurchargeRate: HIGH_SEASON_SURCHARGE_RATE,
      highSeasonSurcharge,
      totalAmount,
    };
  }

  async create(
    dto: CreateReservationDto,
    now: Date = new Date(),
  ): Promise<Reservation> {
    if (!dto.guestName || dto.guestName.trim().length < 2) {
      throw new BadRequestException(
        'guestName is required and must have at least 2 characters',
      );
    }
    if (!dto.guestEmail || !EMAIL_REGEX.test(dto.guestEmail.trim())) {
      throw new BadRequestException('A valid guestEmail is required');
    }
    if (!Number.isInteger(dto.guests) || dto.guests < 1) {
      throw new BadRequestException('guests must be a positive integer');
    }

    const { room, roomType, nights } = this.validateRoomAndDates(
      dto.roomId,
      dto.checkIn,
      dto.checkOut,
    );

    const todayIso = formatIsoDate(now);
    if (dto.checkIn < todayIso) {
      throw new BadRequestException('checkIn date cannot be in the past');
    }

    if (dto.guests > roomType.capacity) {
      throw new BadRequestException(
        `Guest count (${dto.guests}) exceeds room capacity (${roomType.capacity})`,
      );
    }

    return this.roomLock.withRoomLock(room.id, async () => {
      // Yield to the microtask queue to ensure real async interleaving is
      // protected by the per-room lock (mirrors DB transaction/lock semantics).
      await Promise.resolve();

      const freshRoom = this.store.getRoomById(room.id);
      if (!freshRoom || freshRoom.status === 'EN_MANTENIMIENTO') {
        throw new ConflictException(
          `Room ${room.number} is under maintenance and cannot be reserved`,
        );
      }

      if (this.store.hasBlockingOverlap(room.id, dto.checkIn, dto.checkOut)) {
        throw new ConflictException(
          `Room ${room.number} is already reserved for the selected date range`,
        );
      }

      const highSeasonNights = this.countHighSeasonNights(dto.checkIn, nights);
      const baseSubtotal = nights * roomType.baseRate;
      const highSeasonSurcharge = Math.round(
        highSeasonNights * roomType.baseRate * HIGH_SEASON_SURCHARGE_RATE,
      );
      const totalAmount = baseSubtotal + highSeasonSurcharge;

      const reservation: Reservation = {
        id: `res-${randomBytes(6).toString('hex')}`,
        code: this.generateUniqueCode(dto.checkIn.slice(0, 4)),
        roomId: room.id,
        guestName: dto.guestName.trim(),
        guestEmail: dto.guestEmail.trim().toLowerCase(),
        guests: dto.guests,
        checkIn: dto.checkIn,
        checkOut: dto.checkOut,
        nights,
        baseRate: roomType.baseRate,
        highSeasonSurcharge,
        totalAmount,
        status: 'PENDIENTE',
        cancellationFee: 0,
        createdAt: now.toISOString(),
      };

      return this.store.addReservation(reservation);
    });
  }

  updateStatus(id: string, nextStatus: ReservationStatus): Reservation {
    const reservation = this.findById(id);

    if (!ALLOWED_TRANSITIONS[reservation.status]) {
      throw new BadRequestException(`Unknown status: ${reservation.status}`);
    }

    const allowed = ALLOWED_TRANSITIONS[reservation.status];
    if (!allowed.includes(nextStatus)) {
      throw new BadRequestException(
        `Invalid status transition from ${reservation.status} to ${nextStatus}`,
      );
    }

    if (nextStatus === 'CANCELADA') {
      return this.findById(this.cancel(id).reservationId);
    }

    const updated = this.store.updateReservation(id, { status: nextStatus });
    return updated!;
  }

  cancel(id: string, now: Date = new Date()): CancelReservationResponse {
    const reservation = this.findById(id);

    if (reservation.status === 'CANCELADA') {
      throw new BadRequestException('Reservation is already cancelled');
    }
    if (
      reservation.status === 'FINALIZADA' ||
      reservation.status === 'EN_CURSO'
    ) {
      throw new BadRequestException(
        `Cannot cancel a reservation in status ${reservation.status}`,
      );
    }

    // Standard hotel check-in time: 15:00 UTC on check-in date
    const checkInDateTime = new Date(`${reservation.checkIn}T15:00:00.000Z`);
    const hoursUntilCheckIn = Number(
      (
        (checkInDateTime.getTime() - now.getTime()) /
        (1000 * 60 * 60)
      ).toFixed(2),
    );

    const freeCancellation = hoursUntilCheckIn >= FREE_CANCELLATION_HOURS;
    const cancellationFee = freeCancellation
      ? 0
      : Math.min(reservation.baseRate, reservation.totalAmount);
    const cancelledAt = now.toISOString();

    this.store.updateReservation(id, {
      status: 'CANCELADA',
      cancellationFee,
      cancelledAt,
    });

    return {
      reservationId: reservation.id,
      code: reservation.code,
      status: 'CANCELADA',
      freeCancellation,
      hoursUntilCheckIn,
      cancellationFee,
      cancelledAt,
    };
  }

  private validateRoomAndDates(
    roomId: string,
    checkIn: string,
    checkOut: string,
  ) {
    if (!roomId) {
      throw new BadRequestException('roomId is required');
    }
    const room = this.store.getRoomById(roomId);
    if (!room) {
      throw new NotFoundException(`Room with id "${roomId}" not found`);
    }
    const roomType = this.store.getRoomTypeById(room.roomTypeId);
    if (!roomType) {
      throw new NotFoundException(
        `Room type "${room.roomTypeId}" not found`,
      );
    }

    const startDate = parseIsoDate(checkIn);
    const endDate = parseIsoDate(checkOut);
    if (!startDate || !endDate) {
      throw new BadRequestException(
        'Invalid date format. Expected YYYY-MM-DD for checkIn and checkOut',
      );
    }

    const nights = calculateNights(checkIn, checkOut);
    if (nights <= 0) {
      throw new BadRequestException('checkOut date must be after checkIn date');
    }

    return { room, roomType, nights };
  }

  private countHighSeasonNights(checkIn: string, nights: number): number {
    const start = parseIsoDate(checkIn)!;
    let count = 0;
    for (let i = 0; i < nights; i += 1) {
      const current = new Date(start.getTime() + i * 24 * 60 * 60 * 1000);
      const month = current.getUTCMonth() + 1;
      if (HIGH_SEASON_MONTHS.has(month)) {
        count += 1;
      }
    }
    return count;
  }

  private generateUniqueCode(year: string): string {
    for (let attempt = 0; attempt < 10; attempt += 1) {
      const token = randomBytes(3).toString('hex').toUpperCase();
      const candidate = `HB-${year}-${token}`;
      if (!this.store.getReservationByCode(candidate)) {
        return candidate;
      }
    }
    return `HB-${year}-${Date.now().toString(36).toUpperCase()}`;
  }
}
