import { Component, computed, input, output } from '@angular/core';
import { MONTH_NAMES, formatLongDate, monthGrid, parseIso } from './date-utils';

interface Cell {
  iso: string;
  day: number;
}

@Component({
  selector: 'app-month-calendar',
  templateUrl: './month-calendar.component.html',
  styleUrl: './month-calendar.component.css',
})
export class MonthCalendarComponent {
  readonly year = input.required<number>();
  readonly month = input.required<number>();
  /** Días marcados con punto (sin habitaciones libres). */
  readonly markedDays = input<ReadonlySet<string>>(new Set());
  /** Los días anteriores a esta fecha no se pueden elegir. */
  readonly minDate = input('');
  readonly start = input('');
  readonly end = input('');
  readonly picked = output<string>();

  protected readonly weekdays = ['D', 'L', 'M', 'M', 'J', 'V', 'S'];
  protected readonly title = computed(
    () => `${MONTH_NAMES[this.month() - 1]} ${this.year()}`,
  );
  /** Celdas del mes, completando la última semana para cerrar la cuadrícula. */
  protected readonly cells = computed<(Cell | null)[]>(() => {
    const cells = monthGrid(this.year(), this.month()).map((iso) =>
      iso ? { iso, day: parseIso(iso).day } : null,
    );
    while (cells.length % 7 !== 0) {
      cells.push(null);
    }
    return cells;
  });

  protected inRange(iso: string): boolean {
    return !!this.start() && !!this.end() && iso >= this.start() && iso <= this.end();
  }

  protected label(iso: string): string {
    const parts = [formatLongDate(iso)];
    if (this.markedDays().has(iso)) {
      parts.push('sin habitaciones libres');
    }
    if (iso === this.start()) {
      parts.push('entrada');
    } else if (iso === this.end()) {
      parts.push('salida');
    }
    return parts.join(', ');
  }
}
