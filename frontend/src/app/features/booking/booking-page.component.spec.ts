import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { ActivatedRoute, Router, convertToParamMap, provideRouter } from '@angular/router';
import { APP_CONFIG } from '../../core/app-config';
import { Role } from '../../core/auth/auth.models';
import { AuthService } from '../../core/auth/auth.service';
import { addDaysIso, daysInMonth, toIso, todayIso } from '../../shared/date-utils';
import type { MonthlyOccupancyCalendarResponse } from '../availability/availability-api.service';
import { RoomTypeItem } from '../catalog/catalog.models';
import { BookingPageComponent } from './booking-page.component';

const TYPES: RoomTypeItem[] = [
  { id: 't-std', name: 'Estándar', description: '', capacity: 2, baseRate: 180000, amenities: [], imageUrls: [] },
  { id: 't-suite', name: 'Suite Bahía', description: '', capacity: 6, baseRate: 450000, amenities: [], imageUrls: [] },
];
const TODAY = todayIso();
const D = (n: number) => addDaysIso(TODAY, n);

/** Calendario con 2 suites y 1 estándar; `taken` son días no disponibles para esa habitación. */
function calendarFor(year: number, month: number, taken: Record<string, string[]>): MonthlyOccupancyCalendarResponse {
  const dates = Array.from({ length: daysInMonth(year, month) }, (_, i) => toIso(year, month, i + 1));
  const rooms: [string, string, string][] = [['s1', 'Suite Bahía', 's1'], ['s2', 'Suite Bahía', 's2'], ['e1', 'Estándar', 'e1']];
  return {
    year, month, daysInMonth: dates.length, totalRooms: 3,
    dailySummary: dates.map((date, i) => ({ date, day: i + 1, occupiedCount: 0, availableCount: 0, maintenanceCount: 0, occupancyRate: 0 })),
    rooms: rooms.map(([roomId, roomTypeName]) => ({
      roomId, roomNumber: roomId, floor: 1, roomTypeName, roomStatus: 'DISPONIBLE',
      days: dates.map((date, i) => ({ date, day: i + 1, status: (taken[roomId]?.includes(date) ? 'RESERVED' : 'AVAILABLE') as 'AVAILABLE' })),
    })),
  };
}

function setup(
  taken: Record<string, string[]> = {},
  options: { role?: Role | null; query?: Record<string, string> } = {},
) {
  const roleSignal = signal<Role | null>(options.role ?? null);
  const sessionSignal = signal(
    options.role ? { token: 'mock', username: 'ana.H', role: options.role, mock: true } : null,
  );
  TestBed.configureTestingModule({
    providers: [
      provideRouter([]), provideHttpClient(), provideHttpClientTesting(),
      { provide: APP_CONFIG, useValue: { apiUrl: 'http://api.test', version: '0', commit: 'x' } },
      { provide: ActivatedRoute, useValue: { snapshot: { queryParamMap: convertToParamMap(options.query ?? {}) } } },
      { provide: AuthService, useValue: { role: roleSignal, session: sessionSignal } },
    ],
  });
  const fixture = TestBed.createComponent(BookingPageComponent);
  const http = TestBed.inject(HttpTestingController);
  const el = fixture.nativeElement as HTMLElement;
  fixture.detectChanges();

  const flushCalendars = () => {
    http.match((r) => r.url.endsWith('/api/availability/calendar')).forEach((req) =>
      req.flush(calendarFor(Number(req.request.params.get('year')), Number(req.request.params.get('month')), taken)),
    );
    fixture.detectChanges();
  };
  http.expectOne('http://api.test/api/catalog/room-types').flush(TYPES);
  flushCalendars();

  const click = (sel: string) => {
    (el.querySelector(sel) as HTMLElement).click();
    fixture.detectChanges();
  };
  const day = (iso: string) => `button[data-date="${iso}"]`;
  const chip = (name: string) =>
    Array.from(el.querySelectorAll<HTMLButtonElement>('.chip')).find((c) => c.textContent?.trim() === name)!;
  const pickType = (name: string) => { chip(name).click(); fixture.detectChanges(); };
  const text = () => el.textContent ?? '';
  const continueBtn = () =>
    Array.from(el.querySelectorAll<HTMLButtonElement>('.actions button'))[0];
  return { fixture, http, el, click, day, chip, pickType, text, continueBtn, flushCalendars };
}

describe('BookingPageComponent', () => {
  it('muestra los tipos y pide elegir uno', () => {
    const { el, text } = setup();
    expect(el.querySelectorAll('.chip').length).toBe(2);
    expect(text()).toContain('Elige un tipo de habitación');
  });

  it('marca con punto solo los días sin habitaciones libres del tipo elegido', () => {
    const { el, pickType } = setup({ s1: [D(3)], s2: [D(3)], e1: [D(5)] });
    pickType('Suite Bahía');
    expect(el.querySelector(`button[data-date="${D(3)}"] .dot`)).not.toBeNull();
    expect(el.querySelector(`button[data-date="${D(5)}"] .dot`)).toBeNull();
    pickType('Estándar');
    expect(el.querySelector(`button[data-date="${D(5)}"] .dot`)).not.toBeNull();
    expect(el.querySelector(`button[data-date="${D(3)}"] .dot`)).toBeNull();
  });

  it('un día con una sola suite ocupada no se marca', () => {
    const { el, pickType } = setup({ s1: [D(3)] });
    pickType('Suite Bahía');
    expect(el.querySelector(`button[data-date="${D(3)}"] .dot`)).toBeNull();
  });

  it('elige entrada y salida, las refleja en los campos y avanza los pasos', async () => {
    const { fixture, el, click, day, pickType, continueBtn } = setup();
    pickType('Suite Bahía');
    click(day(D(1)));
    click(day(D(3)));
    await fixture.whenStable();
    expect((el.querySelector('input[name=checkIn]') as HTMLInputElement).value).toBe(D(1));
    expect((el.querySelector('input[name=checkOut]') as HTMLInputElement).value).toBe(D(3));
    expect(el.querySelectorAll('.steps li.done').length).toBe(2);
    expect(el.querySelector(`${day(D(2))}`)?.classList).toContain('range');
    expect(continueBtn().disabled).toBeFalse();
  });

  it('un clic anterior a la entrada reinicia el rango', () => {
    const { click, day, el, pickType } = setup();
    pickType('Suite Bahía');
    click(day(D(4)));
    click(day(D(2)));
    expect(el.querySelector(day(D(2)))?.classList).toContain('edge');
    expect(el.querySelector(day(D(4)))?.classList).not.toContain('edge');
    expect(el.querySelectorAll('.steps li.done').length).toBe(1);
  });

  it('no deja empezar en un día lleno y lo avisa', () => {
    const { click, day, el, pickType, text } = setup({ s1: [D(2)], s2: [D(2)] });
    pickType('Suite Bahía');
    click(day(D(2)));
    expect(text()).toContain('no tiene habitaciones libres');
    expect(el.querySelector(day(D(2)))?.classList).not.toContain('edge');
  });

  it('bloquea Continuar si una noche del rango está llena (la salida sí puede estarlo)', () => {
    const { click, day, pickType, text, continueBtn } = setup({ s1: [D(3)], s2: [D(3)] });
    pickType('Suite Bahía');
    click(day(D(1)));
    click(day(D(4)));
    expect(text()).toContain('no hay habitaciones libres de este tipo');
    expect(continueBtn().disabled).toBeTrue();
    click(day(D(2)));
    click(day(D(3))); // salida en el día lleno: la noche del 3 no se usa
    expect(continueBtn().disabled).toBeFalse();
  });

  it('avisa si los huéspedes superan la capacidad del tipo', async () => {
    const { fixture, el, click, day, pickType, text, continueBtn } = setup();
    pickType('Estándar');
    click(day(D(1)));
    click(day(D(2)));
    await fixture.whenStable(); // ngModel conecta los campos de forma asíncrona
    const adults = el.querySelector('select[name=adults]') as HTMLSelectElement;
    adults.value = adults.options[2].value; // 3 adultos
    adults.dispatchEvent(new Event('change'));
    fixture.detectChanges();
    expect(text()).toContain('admite hasta 2 personas');
    expect(continueBtn().disabled).toBeTrue();
  });

  it('Continuar abre el formulario de reserva con las fechas y la habitación libre', () => {
    const { http, click, day, pickType, continueBtn } = setup();
    const navigate = spyOn(TestBed.inject(Router), 'navigate').and.resolveTo(true);
    pickType('Suite Bahía');
    click(day(D(1)));
    click(day(D(3)));
    continueBtn().click();
    const req = http.expectOne((r) => r.url === 'http://api.test/api/availability');
    expect(req.request.params.get('roomTypeId')).toBe('t-suite');
    expect(req.request.params.get('guests')).toBe('1');
    req.flush({ rooms: [{ id: 'room-301' }, { id: 'room-302' }] });
    expect(navigate).toHaveBeenCalledWith(['/reservations'], {
      queryParams: { checkIn: D(1), checkOut: D(3), guests: 1, roomId: 'room-301' },
    });
  });

  it('si ya no quedan habitaciones, lo dice y no navega', () => {
    const { fixture, http, click, day, pickType, continueBtn, text, flushCalendars } = setup();
    const navigate = spyOn(TestBed.inject(Router), 'navigate').and.resolveTo(true);
    pickType('Suite Bahía');
    click(day(D(1)));
    click(day(D(3)));
    continueBtn().click();
    http.expectOne((r) => r.url === 'http://api.test/api/availability').flush({ rooms: [] });
    flushCalendars();
    fixture.detectChanges();
    expect(text()).toContain('Ya no quedan habitaciones');
    expect(navigate).not.toHaveBeenCalled();
  });

  it('si falla la verificación, avisa', () => {
    const { http, click, day, pickType, continueBtn, fixture, text } = setup();
    pickType('Suite Bahía');
    click(day(D(1)));
    click(day(D(3)));
    continueBtn().click();
    http.expectOne((r) => r.url === 'http://api.test/api/availability').error(new ProgressEvent('error'));
    fixture.detectChanges();
    expect(text()).toContain('No se pudo verificar');
  });

  it('Cancelar reservación limpia todo', () => {
    const { el, click, day, pickType, text } = setup();
    pickType('Suite Bahía');
    click(day(D(1)));
    click(day(D(3)));
    click('.btn.dark');
    expect(text()).toContain('Elige un tipo de habitación');
    expect(el.querySelectorAll('.steps li.done').length).toBe(0);
    expect(el.querySelector('.day.edge')).toBeNull();
  });

  it('Buscar con una sola coincidencia elige el tipo', async () => {
    const { fixture, el, text } = setup();
    await fixture.whenStable();
    const input = el.querySelector('input[name=q]') as HTMLInputElement;
    input.value = 'suite';
    input.dispatchEvent(new Event('input'));
    fixture.detectChanges();
    expect(el.querySelectorAll('.chip').length).toBe(1);
    (el.querySelector('button[type=submit]') as HTMLButtonElement).click();
    fixture.detectChanges();
    expect(text()).toContain('Habitación Suite Bahía');
  });

  it('navega entre meses, carga los nuevos y no deja ir antes del mes actual', () => {
    const { fixture, http, el, click, flushCalendars } = setup();
    const arrows = () => el.querySelectorAll<HTMLButtonElement>('.arrow');
    expect(arrows()[0].disabled).toBeTrue();
    click('.arrow:last-child');
    const requests = http.match((r) => r.url.endsWith('/api/availability/calendar'));
    expect(requests.length).toBe(1); // el segundo mes ya estaba cargado
    requests.forEach((r) => r.flush(calendarFor(Number(r.request.params.get('year')), Number(r.request.params.get('month')), {})));
    flushCalendars();
    fixture.detectChanges();
    expect(arrows()[0].disabled).toBeFalse();
    click('.arrow:first-child');
    expect(arrows()[0].disabled).toBeTrue();
  });

  it('muestra un aviso si no carga la ocupación', () => {
    TestBed.configureTestingModule({
      providers: [
        provideRouter([]), provideHttpClient(), provideHttpClientTesting(),
        { provide: APP_CONFIG, useValue: { apiUrl: 'http://api.test', version: '0', commit: 'x' } },
      ],
    });
    const fixture = TestBed.createComponent(BookingPageComponent);
    const http = TestBed.inject(HttpTestingController);
    fixture.detectChanges();
    http.expectOne('http://api.test/api/catalog/room-types').flush(TYPES);
    http.match((r) => r.url.endsWith('/calendar')).forEach((r) => r.error(new ProgressEvent('error')));
    fixture.detectChanges();
    expect((fixture.nativeElement as HTMLElement).textContent).toContain('No se pudo cargar la ocupación');
  });

  it('preselecciona tipo, fechas y huéspedes desde la URL', async () => {
    const { fixture, el, text } = setup({}, {
      role: 'HUESPED',
      query: { roomTypeId: 't-suite', checkIn: D(2), checkOut: D(4), guests: '3' },
    });
    await fixture.whenStable();
    fixture.detectChanges();
    expect(text()).toContain('Habitación Suite Bahía');
    expect((el.querySelector('select[name=adults]') as HTMLSelectElement).selectedOptions[0]?.textContent?.trim()).toBe('3');
  });

  it('flujo de huésped: avanza a Huésped, valida datos, muestra cotización con recargo y confirma la reserva', async () => {
    localStorage.removeItem('hotel-bahia.guest.ana.H');
    const { fixture, http, el, click, day, pickType, continueBtn, text } = setup({}, { role: 'HUESPED' });
    pickType('Suite Bahía');
    click(day(D(1)));
    click(day(D(4)));
    continueBtn().click();

    http.expectOne((r) => r.url === 'http://api.test/api/availability').flush({
      rooms: [{ id: 'room-301', number: '301', floor: 3, status: 'DISPONIBLE' }],
    });
    http.expectOne((r) => r.url === 'http://api.test/api/reservations/quote').flush({
      roomId: 'room-301',
      roomNumber: '301',
      roomTypeName: 'Suite Bahía',
      checkIn: D(1),
      checkOut: D(4),
      nights: 3,
      baseRate: 450000,
      baseSubtotal: 1350000,
      highSeasonNights: 3,
      highSeasonSurchargeRate: 0.25,
      highSeasonSurcharge: 337500,
      totalAmount: 1687500,
    });
    fixture.detectChanges();

    expect(text()).toContain('Datos del huésped');
    await fixture.whenStable();

    // Sin datos válidos bloquea el avance
    (el.querySelector('form.guest-form button[type=submit]') as HTMLButtonElement).click();
    fixture.detectChanges();
    expect(text()).toContain('nombre completo');

    const nameInput = el.querySelector('input[name=guestName]') as HTMLInputElement;
    const emailInput = el.querySelector('input[name=guestEmail]') as HTMLInputElement;
    nameInput.value = 'Ana Herrera';
    nameInput.dispatchEvent(new Event('input'));
    emailInput.value = 'ana@correo.com';
    emailInput.dispatchEvent(new Event('input'));
    fixture.detectChanges();

    (el.querySelector('form.guest-form button[type=submit]') as HTMLButtonElement).click();
    fixture.detectChanges();

    expect(text()).toContain('Confirmar reserva');
    expect(text()).toContain('Recargo temporada alta');
    expect(text()).toContain('48 horas');

    const confirmBtn = Array.from(el.querySelectorAll<HTMLButtonElement>('.stage-actions button')).pop()!;
    confirmBtn.click();
    const createReq = http.expectOne('http://api.test/api/reservations');
    expect(createReq.request.method).toBe('POST');
    expect(createReq.request.body).toEqual({
      roomId: 'room-301',
      guestName: 'Ana Herrera',
      guestEmail: 'ana@correo.com',
      guests: 1,
      checkIn: D(1),
      checkOut: D(4),
    });
    createReq.flush({
      id: 'res-1',
      code: 'HB-2026-ABC123',
      roomId: 'room-301',
      guestName: 'Ana Herrera',
      guestEmail: 'ana@correo.com',
      guests: 1,
      checkIn: D(1),
      checkOut: D(4),
      nights: 3,
      baseRate: 450000,
      highSeasonSurcharge: 337500,
      totalAmount: 1687500,
      status: 'PENDIENTE',
      cancellationFee: 0,
      createdAt: '2026-12-08T00:00:00.000Z',
    });
    fixture.detectChanges();

    expect(text()).toContain('HB-2026-ABC123');
    expect(el.querySelector('a[href="/my-reservations"]')).not.toBeNull();
    localStorage.removeItem('hotel-bahia.guest.ana.H');
  });

  it('flujo de huésped: muestra mensaje claro si ocurre un conflicto 409 al confirmar', async () => {
    const { fixture, http, el, click, day, pickType, continueBtn, text } = setup({}, { role: 'HUESPED' });
    pickType('Suite Bahía');
    click(day(D(1)));
    click(day(D(3)));
    continueBtn().click();
    http.expectOne((r) => r.url === 'http://api.test/api/availability').flush({
      rooms: [{ id: 'room-301', number: '301', floor: 3, status: 'DISPONIBLE' }],
    });
    http.expectOne((r) => r.url === 'http://api.test/api/reservations/quote').flush({
      roomId: 'room-301', roomNumber: '301', roomTypeName: 'Suite Bahía',
      checkIn: D(1), checkOut: D(3), nights: 2, baseRate: 450000, baseSubtotal: 900000,
      highSeasonNights: 0, highSeasonSurchargeRate: 0.25, highSeasonSurcharge: 0, totalAmount: 900000,
    });
    fixture.detectChanges();
    await fixture.whenStable();

    const nameInput = el.querySelector('input[name=guestName]') as HTMLInputElement;
    const emailInput = el.querySelector('input[name=guestEmail]') as HTMLInputElement;
    nameInput.value = 'Ana Herrera';
    nameInput.dispatchEvent(new Event('input'));
    emailInput.value = 'ana@correo.com';
    emailInput.dispatchEvent(new Event('input'));
    fixture.detectChanges();

    (el.querySelector('form.guest-form button[type=submit]') as HTMLButtonElement).click();
    fixture.detectChanges();
    Array.from(el.querySelectorAll<HTMLButtonElement>('.stage-actions button')).pop()!.click();

    http.expectOne('http://api.test/api/reservations').flush(
      { message: 'Room 301 is already reserved' },
      { status: 409, statusText: 'Conflict' },
    );
    fixture.detectChanges();
    expect(text()).toContain('acaba de ser reservada');
  });
});
