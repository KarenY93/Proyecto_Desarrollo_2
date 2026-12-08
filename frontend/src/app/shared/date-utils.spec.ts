import {
  addDaysIso, addMonths, daysInMonth, eachNight, firstWeekday,
  formatLongDate, monthGrid, nightsBetween, parseIso, toIso, todayIso,
} from './date-utils';

describe('date-utils', () => {
  it('todayIso usa la fecha local y no la de UTC', () => {
    // 6 dic 2026, 11:30 p. m. hora local: en UTC-5 ya sería el día 7 en UTC.
    expect(todayIso(new Date(2026, 11, 6, 23, 30))).toBe('2026-12-06');
  });

  it('toIso y parseIso son inversos', () => {
    expect(toIso(2026, 3, 5)).toBe('2026-03-05');
    expect(parseIso('2026-03-05')).toEqual({ year: 2026, month: 3, day: 5 });
  });

  it('daysInMonth y firstWeekday', () => {
    expect(daysInMonth(2027, 2)).toBe(28);
    expect(daysInMonth(2028, 2)).toBe(29);
    expect(firstWeekday(2026, 12)).toBe(2); // 1 dic 2026 fue martes
  });

  it('addMonths cruza de año hacia adelante y hacia atrás', () => {
    expect(addMonths(2026, 12, 1)).toEqual({ year: 2027, month: 1 });
    expect(addMonths(2027, 1, -1)).toEqual({ year: 2026, month: 12 });
    expect(addMonths(2026, 5, 0)).toEqual({ year: 2026, month: 5 });
  });

  it('monthGrid deja huecos antes del primer día', () => {
    const grid = monthGrid(2026, 12);
    expect(grid.slice(0, 2)).toEqual([null, null]);
    expect(grid[2]).toBe('2026-12-01');
    expect(grid.filter(Boolean).length).toBe(31);
  });

  it('addDaysIso y nightsBetween cruzan meses y años', () => {
    expect(addDaysIso('2026-12-30', 3)).toBe('2027-01-02');
    expect(addDaysIso('2027-03-01', -1)).toBe('2027-02-28');
    expect(nightsBetween('2026-12-30', '2027-01-02')).toBe(3);
  });

  it('eachNight incluye la entrada y excluye la salida', () => {
    expect(eachNight('2026-12-30', '2027-01-02')).toEqual(['2026-12-30', '2026-12-31', '2027-01-01']);
    expect(eachNight('2026-12-30', '2026-12-30')).toEqual([]);
  });

  it('formatLongDate', () => {
    expect(formatLongDate('2026-12-06')).toBe('6 de diciembre de 2026');
  });
});
