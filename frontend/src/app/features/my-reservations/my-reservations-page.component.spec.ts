import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { APP_CONFIG } from '../../core/app-config';
import { AuthService } from '../../core/auth/auth.service';
import { addDaysIso, todayIso } from '../../shared/date-utils';
import { Reservation, saveGuestBooking } from '../booking/booking.models';
import { MyReservationsPageComponent } from './my-reservations-page.component';

const TODAY = todayIso();
const D = (n: number) => addDaysIso(TODAY, n);

const SAMPLE_RES: Reservation = {
  id: 'res-1',
  code: 'HB-2026-AAA111',
  roomId: 'room-301',
  guestName: 'Ana Herrera',
  guestEmail: 'ana@correo.com',
  guests: 2,
  checkIn: D(5),
  checkOut: D(8),
  nights: 3,
  baseRate: 450000,
  highSeasonSurcharge: 337500,
  totalAmount: 1687500,
  status: 'PENDIENTE',
  cancellationFee: 0,
  createdAt: '2026-12-08T01:00:00.000Z',
};

const OTHER_RES: Reservation = {
  ...SAMPLE_RES,
  id: 'res-2',
  code: 'HB-2026-BBB222',
  guestName: 'Otro Huésped',
  guestEmail: 'otro@correo.com',
};

function setup(withMemory = false, keepMemory = false) {
  if (!keepMemory) {
    localStorage.removeItem('hotel-bahia.guest.ana.H');
  }
  if (withMemory) {
    saveGuestBooking('ana.H', 'Ana Herrera', 'ana@correo.com', 'HB-2026-AAA111');
  }

  TestBed.configureTestingModule({
    providers: [
      provideRouter([]),
      provideHttpClient(),
      provideHttpClientTesting(),
      { provide: APP_CONFIG, useValue: { apiUrl: 'http://api.test', version: '0', commit: 'x' } },
      {
        provide: AuthService,
        useValue: {
          role: signal('HUESPED'),
          session: signal({ token: 'mock', username: 'ana.H', role: 'HUESPED', mock: true }),
        },
      },
    ],
  });

  const fixture = TestBed.createComponent(MyReservationsPageComponent);
  const http = TestBed.inject(HttpTestingController);
  const el = fixture.nativeElement as HTMLElement;
  fixture.detectChanges();

  http.expectOne('http://api.test/api/catalog/room-types').flush([
    { id: 'type-suite-bahia', name: 'Suite Bahía', description: '', capacity: 6, baseRate: 450000, amenities: [], imageUrls: [] },
  ]);
  http.expectOne('http://api.test/api/inventory/rooms').flush([
    { id: 'room-301', number: '301', floor: 3, roomTypeId: 'type-suite-bahia' },
  ]);

  return { fixture, http, el, text: () => el.textContent ?? '' };
}

describe('MyReservationsPageComponent', () => {
  afterEach(() => {
    localStorage.removeItem('hotel-bahia.guest.ana.H');
  });

  const BY_CODE = (code: string) => `http://api.test/api/reservations/code/${code}`;
  const type = async (fixture: { whenStable(): Promise<unknown>; detectChanges(): void }, el: HTMLElement, name: string, value: string) => {
    const input = el.querySelector(`input[name=${name}]`) as HTMLInputElement;
    input.value = value;
    input.dispatchEvent(new Event('input'));
    fixture.detectChanges();
  };
  const submit = (el: HTMLElement) =>
    (el.querySelector('form.filters button[type=submit]') as HTMLButtonElement).click();

  it('sin código ni reservas guardadas pide los datos y no consulta nada', () => {
    const { http, text } = setup(false);
    http.verify();
    expect(text()).toContain('Escribe el código de tu reserva');
  });

  it('muestra las reservas guardadas en el dispositivo consultando cada código, nunca la lista global', () => {
    const { fixture, http, el, text } = setup(true);
    http.expectOne(BY_CODE('HB-2026-AAA111')).flush(SAMPLE_RES);
    http.expectNone((r) => r.url === 'http://api.test/api/reservations');
    fixture.detectChanges();

    expect(el.querySelectorAll('.res-card').length).toBe(1);
    expect(text()).toContain('HB-2026-AAA111');
    expect(text()).toContain('Hab. 301 · Suite Bahía');
    http.verify();
  });

  it('si una reserva guardada ya no existe, la omite sin romper la lista', () => {
    localStorage.removeItem('hotel-bahia.guest.ana.H');
    saveGuestBooking('ana.H', 'Ana Herrera', 'ana@correo.com', 'HB-2026-AAA111');
    saveGuestBooking('ana.H', 'Ana Herrera', 'ana@correo.com', 'HB-2026-GONE00');
    TestBed.resetTestingModule();
    const { fixture, http, el } = setup(false, true);
    http.expectOne(BY_CODE('HB-2026-AAA111')).flush(SAMPLE_RES);
    http.expectOne(BY_CODE('HB-2026-GONE00')).flush({ message: 'x' }, { status: 404, statusText: 'Not Found' });
    fixture.detectChanges();
    expect(el.querySelectorAll('.res-card').length).toBe(1);
  });

  it('buscar por código exige el correo y no consulta sin él', async () => {
    const { fixture, http, el, text } = setup(false);
    await fixture.whenStable();
    await type(fixture, el, 'code', 'hb-2026-aaa111');
    submit(el);
    fixture.detectChanges();
    http.verify();
    expect(text()).toContain('Escribe también el correo');
  });

  it('con código y correo coincidentes muestra la reserva', async () => {
    const { fixture, http, el, text } = setup(false);
    await fixture.whenStable();
    await type(fixture, el, 'code', 'hb-2026-aaa111');
    await type(fixture, el, 'guestEmail', 'ANA@correo.com');
    submit(el);
    http.expectOne(BY_CODE('HB-2026-AAA111')).flush(SAMPLE_RES);
    fixture.detectChanges();
    expect(text()).toContain('HB-2026-AAA111');
    expect(el.querySelectorAll('.res-card').length).toBe(1);
  });

  it('con un correo que no coincide no muestra la reserva ajena y responde como si no existiera', async () => {
    const { fixture, http, el, text } = setup(false);
    await fixture.whenStable();
    await type(fixture, el, 'code', 'HB-2026-BBB222');
    await type(fixture, el, 'guestEmail', 'curioso@correo.com');
    submit(el);
    http.expectOne(BY_CODE('HB-2026-BBB222')).flush(OTHER_RES);
    fixture.detectChanges();
    expect(el.querySelectorAll('.res-card').length).toBe(0);
    expect(text()).not.toContain('Otro Huésped');
    expect(text()).not.toContain('otro@correo.com');
    expect(text()).toContain('No encontramos una reserva con ese código y correo');
  });

  it('un código inexistente da el mismo mensaje', async () => {
    const { fixture, http, el, text } = setup(false);
    await fixture.whenStable();
    await type(fixture, el, 'code', 'HB-2026-NOPE');
    await type(fixture, el, 'guestEmail', 'ana@correo.com');
    submit(el);
    http.expectOne(BY_CODE('HB-2026-NOPE')).flush({ message: 'Not found' }, { status: 404, statusText: 'Not Found' });
    fixture.detectChanges();
    expect(text()).toContain('No encontramos una reserva con ese código y correo');
  });

  it('cancela una reserva con confirmación en línea y muestra si aplicó cargo', () => {
    const { fixture, http, el, text } = setup(true);
    http.expectOne(BY_CODE('HB-2026-AAA111')).flush(SAMPLE_RES);
    fixture.detectChanges();

    const cancelBtn = el.querySelector('.res-actions button') as HTMLButtonElement;
    cancelBtn.click();
    fixture.detectChanges();
    expect(text()).toContain('Cancelación gratuita');

    const confirmBtn = el.querySelector('.confirm-actions button.danger') as HTMLButtonElement;
    confirmBtn.click();
    const req = http.expectOne('http://api.test/api/reservations/res-1/cancel');
    expect(req.request.method).toBe('POST');
    req.flush({
      reservationId: 'res-1',
      code: 'HB-2026-AAA111',
      status: 'CANCELADA',
      freeCancellation: true,
      hoursUntilCheckIn: 120,
      cancellationFee: 0,
      cancelledAt: '2026-12-08T02:00:00.000Z',
    });
    fixture.detectChanges();

    expect(text()).toContain('cancelada sin cargo');
    expect(el.querySelector('.status-badge')?.textContent).toContain('Cancelada');
  });
});
