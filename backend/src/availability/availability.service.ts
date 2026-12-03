import { BadRequestException, Injectable } from '@nestjs/common';
import { HotelStoreService } from '../common/hotel-store.service.js';
import {
  BLOCKING_RESERVATION_STATUSES,
  Reservation,
  Room,
  RoomType,
  calculateNights,
  formatIsoDate,
  parseIsoDate,
} from '../common/hotel.types.js';

export interface AvailabilityQuery {
  checkIn: string;
  checkOut: string;
  guests?: number;
  roomTypeId?: string;
}

export interface AvailableRoomItem {
  id: string;
  number: string;
  floor: number;
  status: Room['status'];
  roomType: RoomType;
}

export interface AvailabilityResponse {
  checkIn: string;
  checkOut: string;
  nights: number;
  totalAvailable: number;
  rooms: AvailableRoomItem[];
}

export type CalendarCellStatus =
  | 'AVAILABLE'
  | 'RESERVED'
  | 'OCCUPIED'
  | 'MAINTENANCE';

export interface CalendarDayCell {
  date: string;
  day: number;
  status: CalendarCellStatus;
  reservationCode?: string;
  guestName?: string;
  reservationStatus?: Reservation['status'];
}

export interface CalendarRoomRow {
  roomId: string;
  roomNumber: string;
  floor: number;
  roomTypeName: string;
  roomStatus: Room['status'];
  days: CalendarDayCell[];
}

export interface DailyOccupancySummary {
  date: string;
  day: number;
  occupiedCount: number;
  availableCount: number;
  maintenanceCount: number;
  occupancyRate: number;
}

export interface MonthlyOccupancyCalendarResponse {
  year: number;
  month: number;
  daysInMonth: number;
  totalRooms: number;
  dailySummary: DailyOccupancySummary[];
  rooms: CalendarRoomRow[];
}

@Injectable()
export class AvailabilityService {
  constructor(private readonly store: HotelStoreService) {}

  findAvailableRooms(query: AvailabilityQuery): AvailabilityResponse {
    if (!query.checkIn || !query.checkOut) {
      throw new BadRequestException(
        'checkIn and checkOut query parameters are required (YYYY-MM-DD)',
      );
    }

    const startDate = parseIsoDate(query.checkIn);
    const endDate = parseIsoDate(query.checkOut);
    if (!startDate || !endDate) {
      throw new BadRequestException(
        'Invalid date format. Expected YYYY-MM-DD for checkIn and checkOut',
      );
    }

    const nights = calculateNights(query.checkIn, query.checkOut);
    if (nights <= 0) {
      throw new BadRequestException('checkOut date must be after checkIn date');
    }

    if (query.guests !== undefined && (!Number.isInteger(query.guests) || query.guests < 1)) {
      throw new BadRequestException('guests must be a positive integer');
    }

    const roomTypesById = new Map(
      this.store.getRoomTypes().map((rt) => [rt.id, rt]),
    );

    const availableRooms: AvailableRoomItem[] = [];

    for (const room of this.store.getRooms()) {
      if (room.status === 'EN_MANTENIMIENTO') {
        continue;
      }

      if (query.roomTypeId && room.roomTypeId !== query.roomTypeId) {
        continue;
      }

      const roomType = roomTypesById.get(room.roomTypeId);
      if (!roomType) {
        continue;
      }

      if (query.guests !== undefined && roomType.capacity < query.guests) {
        continue;
      }

      if (this.store.hasBlockingOverlap(room.id, query.checkIn, query.checkOut)) {
        continue;
      }

      availableRooms.push({
        id: room.id,
        number: room.number,
        floor: room.floor,
        status: room.status,
        roomType,
      });
    }

    return {
      checkIn: query.checkIn,
      checkOut: query.checkOut,
      nights,
      totalAvailable: availableRooms.length,
      rooms: availableRooms,
    };
  }

  getMonthlyOccupancyCalendar(
    year: number,
    month: number,
  ): MonthlyOccupancyCalendarResponse {
    if (!Number.isInteger(year) || year < 2000 || year > 2100) {
      throw new BadRequestException('year must be an integer between 2000 and 2100');
    }
    if (!Number.isInteger(month) || month < 1 || month > 12) {
      throw new BadRequestException('month must be an integer between 1 and 12');
    }

    const daysInMonth = new Date(Date.UTC(year, month, 0)).getUTCDate();
    const rooms = this.store.getRooms();
    const roomTypesById = new Map(
      this.store.getRoomTypes().map((rt) => [rt.id, rt]),
    );
    const activeReservations = this.store
      .getReservations()
      .filter((res) => BLOCKING_RESERVATION_STATUSES.has(res.status));

    const monthDates = Array.from({ length: daysInMonth }, (_, idx) => {
      const day = idx + 1;
      const date = formatIsoDate(new Date(Date.UTC(year, month - 1, day)));
      return { day, date };
    });

    const dailyCounters = monthDates.map(({ day, date }) => ({
      date,
      day,
      occupiedCount: 0,
      availableCount: 0,
      maintenanceCount: 0,
    }));

    const roomRows: CalendarRoomRow[] = rooms.map((room) => {
      const roomTypeName =
        roomTypesById.get(room.roomTypeId)?.name ?? room.roomTypeId;
      const roomReservations = activeReservations.filter(
        (res) => res.roomId === room.id,
      );

      const days: CalendarDayCell[] = monthDates.map(({ day, date }, idx) => {
        if (room.status === 'EN_MANTENIMIENTO') {
          dailyCounters[idx].maintenanceCount += 1;
          return {
            date,
            day,
            status: 'MAINTENANCE',
          };
        }

        const matchingReservation = roomReservations.find(
          (res) => date >= res.checkIn && date < res.checkOut,
        );

        if (matchingReservation) {
          dailyCounters[idx].occupiedCount += 1;
          const cellStatus: CalendarCellStatus =
            matchingReservation.status === 'EN_CURSO' ? 'OCCUPIED' : 'RESERVED';
          return {
            date,
            day,
            status: cellStatus,
            reservationCode: matchingReservation.code,
            guestName: matchingReservation.guestName,
            reservationStatus: matchingReservation.status,
          };
        }

        dailyCounters[idx].availableCount += 1;
        return {
          date,
          day,
          status: 'AVAILABLE',
        };
      });

      return {
        roomId: room.id,
        roomNumber: room.number,
        floor: room.floor,
        roomTypeName,
        roomStatus: room.status,
        days,
      };
    });

    const dailySummary: DailyOccupancySummary[] = dailyCounters.map((entry) => {
      const operableRooms = rooms.length - entry.maintenanceCount;
      const occupancyRate =
        operableRooms > 0
          ? Number(((entry.occupiedCount / operableRooms) * 100).toFixed(1))
          : 0;
      return {
        ...entry,
        occupancyRate,
      };
    });

    return {
      year,
      month,
      daysInMonth,
      totalRooms: rooms.length,
      dailySummary,
      rooms: roomRows,
    };
  }
}
