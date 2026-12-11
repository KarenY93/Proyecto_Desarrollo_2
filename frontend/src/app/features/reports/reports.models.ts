import type {
  DailyOccupancySummary,
  MonthlyOccupancyCalendarResponse,
} from '../availability/availability-api.service';
import {
  RESERVATION_STATUS_LABELS,
  Reservation,
  ReservationStatus,
} from '../booking/booking.models';

export const MONTH_LABELS = [
  'Ene',
  'Feb',
  'Mar',
  'Abr',
  'May',
  'Jun',
  'Jul',
  'Ago',
  'Sep',
  'Oct',
  'Nov',
  'Dic',
] as const;

export const ALL_RESERVATION_STATUSES: readonly ReservationStatus[] = [
  'PENDIENTE',
  'CONFIRMADA',
  'EN_CURSO',
  'FINALIZADA',
  'CANCELADA',
];

export interface MonthlyRevenuePoint {
  month: number;
  label: string;
  monthKey: string;
  revenue: number;
  reservationsCount: number;
  barHeight: number;
}

export interface StatusCountPoint {
  status: ReservationStatus;
  label: string;
  count: number;
  percentage: number;
}

export interface OccupancySummary {
  averageRate: number;
  peakDay: DailyOccupancySummary | null;
  totalRooms: number;
  days: DailyOccupancySummary[];
}

const REVENUE_STATUSES: ReadonlySet<ReservationStatus> = new Set([
  'CONFIRMADA',
  'EN_CURSO',
  'FINALIZADA',
]);

/** Agrupa ingresos por mes (hospedaje de reservas activas/finalizadas y cargos por cancelación). */
export function buildMonthlyRevenue(
  reservations: Reservation[],
  year: number,
): MonthlyRevenuePoint[] {
  const buckets = MONTH_LABELS.map((label, index) => ({
    month: index + 1,
    label,
    monthKey: `${year}-${String(index + 1).padStart(2, '0')}`,
    revenue: 0,
    reservationsCount: 0,
    barHeight: 0,
  }));

  const yearPrefix = `${year}-`;
  for (const res of reservations) {
    if (!res.checkIn.startsWith(yearPrefix)) {
      continue;
    }
    const monthNum = Number(res.checkIn.slice(5, 7));
    if (!Number.isInteger(monthNum) || monthNum < 1 || monthNum > 12) {
      continue;
    }
    const bucket = buckets[monthNum - 1];
    if (REVENUE_STATUSES.has(res.status)) {
      bucket.revenue += res.totalAmount;
      bucket.reservationsCount += 1;
    } else if (res.status === 'CANCELADA' && res.cancellationFee > 0) {
      bucket.revenue += res.cancellationFee;
    }
  }

  const maxRevenue = Math.max(...buckets.map((b) => b.revenue), 0);
  return buckets.map((bucket) => ({
    ...bucket,
    barHeight:
      maxRevenue > 0 ? Math.max(Math.round((bucket.revenue / maxRevenue) * 100), bucket.revenue > 0 ? 6 : 0) : 0,
  }));
}

/** Calcula conteo y porcentaje de reservas por cada estado operativo. */
export function buildStatusBreakdown(
  reservations: Reservation[],
): StatusCountPoint[] {
  const counts: Record<ReservationStatus, number> = {
    PENDIENTE: 0,
    CONFIRMADA: 0,
    EN_CURSO: 0,
    FINALIZADA: 0,
    CANCELADA: 0,
  };
  for (const res of reservations) {
    counts[res.status] = (counts[res.status] ?? 0) + 1;
  }
  const total = reservations.length;
  return ALL_RESERVATION_STATUSES.map((status) => ({
    status,
    label: RESERVATION_STATUS_LABELS[status],
    count: counts[status],
    percentage: total > 0 ? Math.round((counts[status] / total) * 100) : 0,
  }));
}

/** Resume la ocupación diaria mensual devuelta por el calendario del backend. */
export function buildOccupancySummary(
  calendar: MonthlyOccupancyCalendarResponse,
): OccupancySummary {
  const days = calendar.dailySummary ?? [];
  if (days.length === 0) {
    return {
      averageRate: 0,
      peakDay: null,
      totalRooms: calendar.totalRooms,
      days: [],
    };
  }
  let sum = 0;
  let peakDay = days[0];
  for (const day of days) {
    sum += day.occupancyRate;
    if (day.occupancyRate > peakDay.occupancyRate) {
      peakDay = day;
    }
  }
  return {
    averageRate: Math.round((sum / days.length) * 10) / 10,
    peakDay,
    totalRooms: calendar.totalRooms,
    days,
  };
}
