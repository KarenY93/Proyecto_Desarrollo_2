import { HttpErrorResponse } from '@angular/common/http';
import { Component, OnInit, computed, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { forkJoin } from 'rxjs';
import { I18nService } from '../../core/i18n/i18n.service';
import type {
  DailyOccupancySummary,
  MonthlyOccupancyCalendarResponse,
} from '../availability/availability-api.service';
import type { Reservation } from '../booking/booking.models';
import { formatCop } from '../catalog/catalog.models';
import { ReportsApiService } from './reports-api.service';
import {
  MONTH_LABELS,
  buildMonthlyRevenue,
  buildOccupancySummary,
  buildStatusBreakdown,
} from './reports.models';

@Component({
  selector: 'app-reports-page',
  imports: [FormsModule],
  templateUrl: './reports-page.component.html',
  styleUrl: './reports-page.component.css',
})
export class ReportsPageComponent implements OnInit {
  private readonly api = inject(ReportsApiService);
  protected readonly i18n = inject(I18nService);

  protected readonly cop = formatCop;
  protected readonly monthNames = MONTH_LABELS;

  private readonly now = new Date();
  protected readonly selectedYear = signal(this.now.getFullYear());
  protected readonly selectedMonth = signal(this.now.getMonth() + 1);
  protected readonly yearOptions = [
    this.now.getFullYear() - 1,
    this.now.getFullYear(),
    this.now.getFullYear() + 1,
  ];

  protected readonly reservations = signal<Reservation[]>([]);
  protected readonly calendar = signal<MonthlyOccupancyCalendarResponse | null>(
    null,
  );
  protected readonly focusedDay = signal<DailyOccupancySummary | null>(null);

  protected readonly loading = signal(false);
  protected readonly error = signal('');

  protected readonly occupancy = computed(() => {
    const cal = this.calendar();
    return cal
      ? buildOccupancySummary(cal)
      : { averageRate: 0, peakDay: null, totalRooms: 0, days: [] };
  });

  protected readonly monthlyRevenue = computed(() =>
    buildMonthlyRevenue(this.reservations(), this.selectedYear()),
  );

  protected readonly annualRevenue = computed(() =>
    this.monthlyRevenue().reduce((sum, item) => sum + item.revenue, 0),
  );

  protected readonly statusBreakdown = computed(() =>
    buildStatusBreakdown(this.reservations()),
  );

  protected readonly selectedMonthLabel = computed(
    () => `${this.monthNames[this.selectedMonth() - 1]} ${this.selectedYear()}`,
  );

  ngOnInit(): void {
    this.loadReports();
  }

  protected loadReports(): void {
    this.loading.set(true);
    this.error.set('');
    this.focusedDay.set(null);

    forkJoin({
      reservations: this.api.listReservations(),
      calendar: this.api.monthlyOccupancy(
        this.selectedYear(),
        this.selectedMonth(),
      ),
    }).subscribe({
      next: ({ reservations, calendar }) => {
        this.reservations.set(reservations);
        this.calendar.set(calendar);
        this.loading.set(false);
      },
      error: (err) => {
        this.error.set(
          this.extractError(
            err,
            'No se pudieron cargar los indicadores del panel administrativo.',
          ),
        );
        this.loading.set(false);
      },
    });
  }

  protected onPeriodChange(): void {
    this.loadReports();
  }

  protected selectDay(day: DailyOccupancySummary): void {
    this.focusedDay.set(day);
  }

  protected barTitle(day: DailyOccupancySummary): string {
    return `${day.date}: ${day.occupiedCount}/${this.occupancy().totalRooms} ocupadas (${day.occupancyRate}%)`;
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
