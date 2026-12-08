import { TestBed } from '@angular/core/testing';
import { MonthCalendarComponent } from './month-calendar.component';

function setup(inputs: Record<string, unknown> = {}) {
  const fixture = TestBed.createComponent(MonthCalendarComponent);
  fixture.componentRef.setInput('year', 2026);
  fixture.componentRef.setInput('month', 12);
  Object.entries(inputs).forEach(([k, v]) => fixture.componentRef.setInput(k, v));
  fixture.detectChanges();
  const el = fixture.nativeElement as HTMLElement;
  const day = (iso: string) => el.querySelector(`button[data-date="${iso}"]`) as HTMLButtonElement;
  return { fixture, el, day };
}

describe('MonthCalendarComponent', () => {
  it('muestra el título y los 31 días de diciembre', () => {
    const { el } = setup();
    expect(el.querySelector('.head')?.textContent).toContain('Diciembre 2026');
    expect(el.querySelectorAll('button.day').length).toBe(31);
  });

  it('marca con punto los días indicados y lo dice en la etiqueta', () => {
    const { day } = setup({ markedDays: new Set(['2026-12-10']) });
    expect(day('2026-12-10').querySelector('.dot')).not.toBeNull();
    expect(day('2026-12-11').querySelector('.dot')).toBeNull();
    expect(day('2026-12-10').getAttribute('aria-label')).toContain('sin habitaciones libres');
  });

  it('deshabilita los días anteriores a la fecha mínima', () => {
    const { day } = setup({ minDate: '2026-12-10' });
    expect(day('2026-12-09').disabled).toBeTrue();
    expect(day('2026-12-10').disabled).toBeFalse();
  });

  it('resalta el rango y los extremos', () => {
    const { day } = setup({ start: '2026-12-10', end: '2026-12-12' });
    expect(day('2026-12-11').classList).toContain('range');
    expect(day('2026-12-10').classList).toContain('edge');
    expect(day('2026-12-12').classList).toContain('edge');
    expect(day('2026-12-13').classList).not.toContain('range');
    expect(day('2026-12-10').getAttribute('aria-label')).toContain('entrada');
    expect(day('2026-12-12').getAttribute('aria-label')).toContain('salida');
  });

  it('emite la fecha al hacer clic', () => {
    const { fixture, day } = setup();
    const picked: string[] = [];
    fixture.componentInstance.picked.subscribe((d: string) => picked.push(d));
    day('2026-12-15').click();
    expect(picked).toEqual(['2026-12-15']);
  });
});
