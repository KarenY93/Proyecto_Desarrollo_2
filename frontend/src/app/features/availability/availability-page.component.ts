import { CommonModule } from '@angular/common';
import { Component, OnInit, computed, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { RouterLink } from '@angular/router';
import { I18nService } from '../../core/i18n/i18n.service';
import {
  AvailabilityApiService,
  AvailabilityResponse,
  CalendarDayCell,
  MonthlyOccupancyCalendarResponse,
} from './availability-api.service';

@Component({
  selector: 'app-availability-page',
  standalone: true,
  imports: [CommonModule, FormsModule, RouterLink],
  templateUrl: './availability-page.component.html',
  styleUrl: './availability-page.component.css',
})
export class AvailabilityPageComponent implements OnInit {
  private readonly availabilityApi = inject(AvailabilityApiService);
  protected readonly i18n = inject(I18nService);

  activeTab = signal<'search' | 'calendar'>('search');

  // Availability search filters
  checkIn = signal<string>(this.offsetIsoDate(1));
  checkOut = signal<string>(this.offsetIsoDate(3));
  guests = signal<number>(2);
  roomTypeId = signal<string>('');

  availabilityLoading = signal<boolean>(false);
  availabilityError = signal<string | null>(null);
  availabilityResult = signal<AvailabilityResponse | null>(null);

  // Monthly occupancy calendar (Reception)
  selectedYear = signal<number>(new Date().getFullYear());
  selectedMonth = signal<number>(new Date().getMonth() + 1);
  calendarLoading = signal<boolean>(false);
  calendarError = signal<string | null>(null);
  calendarData = signal<MonthlyOccupancyCalendarResponse | null>(null);

  readonly months = [
    { value: 1, label: 'Enero' },
    { value: 2, label: 'Febrero' },
    { value: 3, label: 'Marzo' },
    { value: 4, label: 'Abril' },
    { value: 5, label: 'Mayo' },
    { value: 6, label: 'Junio' },
    { value: 7, label: 'Julio' },
    { value: 8, label: 'Agosto' },
    { value: 9, label: 'Septiembre' },
    { value: 10, label: 'Octubre' },
    { value: 11, label: 'Noviembre' },
    { value: 12, label: 'Diciembre' },
  ];

  readonly averageOccupancy = computed(() => {
    const data = this.calendarData();
    if (!data || data.dailySummary.length === 0) {
      return 0;
    }
    const sum = data.dailySummary.reduce((acc, d) => acc + d.occupancyRate, 0);
    return Number((sum / data.dailySummary.length).toFixed(1));
  });

  ngOnInit(): void {
    this.searchAvailableRooms();
    this.loadMonthlyCalendar();
  }

  setTab(tab: 'search' | 'calendar'): void {
    this.activeTab.set(tab);
  }

  searchAvailableRooms(): void {
    this.availabilityLoading.set(true);
    this.availabilityError.set(null);

    this.availabilityApi
      .searchAvailability({
        checkIn: this.checkIn(),
        checkOut: this.checkOut(),
        guests: this.guests(),
        roomTypeId: this.roomTypeId() || undefined,
      })
      .subscribe({
        next: (response) => {
          this.availabilityResult.set(response);
          this.availabilityLoading.set(false);
        },
        error: (err) => {
          this.availabilityError.set(
            err?.error?.message || 'No se pudo consultar la disponibilidad.',
          );
          this.availabilityLoading.set(false);
        },
      });
  }

  loadMonthlyCalendar(): void {
    this.calendarLoading.set(true);
    this.calendarError.set(null);

    this.availabilityApi
      .getMonthlyCalendar(this.selectedYear(), this.selectedMonth())
      .subscribe({
        next: (response) => {
          this.calendarData.set(response);
          this.calendarLoading.set(false);
        },
        error: (err) => {
          this.calendarError.set(
            err?.error?.message || 'No se pudo cargar el calendario mensual.',
          );
          this.calendarLoading.set(false);
        },
      });
  }

  cellTooltip(cell: CalendarDayCell): string {
    if (cell.status === 'MAINTENANCE') {
      return `${cell.date}: En mantenimiento`;
    }
    if (cell.status === 'AVAILABLE') {
      return `${cell.date}: Disponible`;
    }
    return `${cell.date}: ${cell.reservationCode ?? ''} - ${cell.guestName ?? ''} (${cell.reservationStatus ?? cell.status})`;
  }

  cellShortLabel(cell: CalendarDayCell): string {
    switch (cell.status) {
      case 'OCCUPIED':
        return 'O';
      case 'RESERVED':
        return 'R';
      case 'MAINTENANCE':
        return 'M';
      default:
        return '';
    }
  }

  private offsetIsoDate(daysFromToday: number): string {
    const date = new Date();
    date.setDate(date.getDate() + daysFromToday);
    return date.toISOString().slice(0, 10);
  }
}
