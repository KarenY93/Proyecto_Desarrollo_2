import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, TestRequest, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { ActivatedRoute, convertToParamMap, provideRouter } from '@angular/router';
import { APP_CONFIG } from '../../core/app-config';
import { CatalogPageComponent } from './catalog-page.component';
import { RoomTypeItem } from './catalog.models';

const ROOMS: RoomTypeItem[] = [
  { id: 't1', name: 'Estándar', description: 'Con vista a los jardines', capacity: 2, baseRate: 180000, amenities: ['Wi-Fi'], imageUrls: [] },
  { id: 't2', name: 'Doble Superior', description: 'Ideal para familias', capacity: 4, baseRate: 280000, amenities: ['Minibar'], imageUrls: [] },
  { id: 't3', name: 'Suite Bahía', description: 'Vista al mar', capacity: 6, baseRate: 450000, amenities: ['Jacuzzi'], imageUrls: [] },
];

function setup(query: Record<string, string> = {}) {
  TestBed.configureTestingModule({
    providers: [
      provideRouter([]),
      provideHttpClient(),
      provideHttpClientTesting(),
      { provide: APP_CONFIG, useValue: { apiUrl: 'http://api.test', version: '0', commit: 'x' } },
      { provide: ActivatedRoute, useValue: { snapshot: { queryParamMap: convertToParamMap(query) } } },
    ],
  });
  const fixture = TestBed.createComponent(CatalogPageComponent);
  const http = TestBed.inject(HttpTestingController);
  fixture.detectChanges();
  const requests = (): TestRequest[] => http.match((r) => r.url.endsWith('/room-types'));
  const flushAll = (body: RoomTypeItem[] = ROOMS) => {
    requests().forEach((r) => r.flush(body));
    fixture.detectChanges();
  };
  return { fixture, http, requests, flushAll, el: fixture.nativeElement as HTMLElement };
}

describe('CatalogPageComponent', () => {
  it('carga los tipos, los muestra y selecciona el primero', () => {
    const { el, flushAll } = setup();
    flushAll();
    expect(el.querySelectorAll('app-room-card').length).toBe(3);
    expect(el.querySelector('app-room-detail h3')?.textContent).toContain('Estándar');
  });

  it('al elegir una tarjeta muestra su detalle', () => {
    const { el, fixture, flushAll } = setup();
    flushAll();
    (el.querySelectorAll('app-room-card button')[2] as HTMLButtonElement).click();
    fixture.detectChanges();
    expect(el.querySelector('app-room-detail h3')?.textContent).toContain('Suite Bahía');
  });

  it('preselecciona el tipo recibido en la URL', () => {
    const { el, flushAll } = setup({ type: 't2' });
    flushAll();
    expect(el.querySelector('app-room-detail h3')?.textContent).toContain('Doble Superior');
  });

  it('el buscador de texto filtra sin llamar al backend', async () => {
    const { el, fixture, http, flushAll } = setup();
    flushAll();
    await fixture.whenStable(); // ngModel conecta el campo de forma asíncrona
    const input = el.querySelector('input[name=q]') as HTMLInputElement;
    input.value = 'jacuzzi';
    input.dispatchEvent(new Event('input'));
    fixture.detectChanges();
    expect(el.querySelectorAll('app-room-card').length).toBe(1);
    http.verify();
  });

  it('Buscar envía los filtros al backend', () => {
    const { fixture, requests, flushAll } = setup();
    flushAll();
    fixture.componentInstance.filters = { ...fixture.componentInstance.filters, checkIn: '2027-02-01', checkOut: '2027-02-03', guests: 3 };
    (fixture.nativeElement as HTMLElement).querySelector<HTMLButtonElement>('button[type=submit]')!.click();
    const [req] = requests();
    expect(req.request.params.get('checkIn')).toBe('2027-02-01');
    expect(req.request.params.get('guests')).toBe('3');
    req.flush([{ ...ROOMS[1], availableRooms: 2 }]);
    fixture.detectChanges();
    expect((fixture.nativeElement as HTMLElement).textContent).toContain('2 disponibles');
  });

  it('no llama al backend con fechas inválidas y avisa', () => {
    const { fixture, el, http, flushAll } = setup();
    flushAll();
    fixture.componentInstance.filters = { ...fixture.componentInstance.filters, checkIn: '2027-02-05', checkOut: '2027-02-03' };
    el.querySelector<HTMLButtonElement>('button[type=submit]')!.click();
    fixture.detectChanges();
    expect(el.querySelector('[role=alert]')?.textContent).toContain('posterior');
    http.verify();
  });

  it('muestra el estado vacío y permite limpiar', () => {
    const { el, fixture, requests, flushAll } = setup();
    flushAll([]);
    expect(el.textContent).toContain('No hay habitaciones');
    el.querySelector<HTMLButtonElement>('.state button')!.click();
    const [reload, ...rest] = requests();
    expect(rest.length).toBe(0);
    reload.flush(ROOMS);
    fixture.detectChanges();
    expect(el.querySelectorAll('app-room-card').length).toBe(3);
  });

  it('muestra el error del backend o uno genérico y permite reintentar', () => {
    const { el, fixture, requests } = setup();
    const [a, b] = requests();
    a.flush(ROOMS);
    b.flush({ message: 'minPrice no puede ser mayor que maxPrice.' }, { status: 400, statusText: 'Bad Request' });
    fixture.detectChanges();
    expect(el.querySelector('[role=alert]')?.textContent).toContain('minPrice');
    el.querySelector<HTMLButtonElement>('[role=alert] button')!.click();
    requests()[0].error(new ProgressEvent('error'));
    fixture.detectChanges();
    expect(el.querySelector('[role=alert]')?.textContent).toContain('No se pudo cargar');
  });

  it('el botón Reservar enlaza a /booking con el tipo elegido y filtros de fecha/huéspedes', () => {
    const { fixture, el, requests, flushAll } = setup();
    flushAll();
    fixture.componentInstance.filters = {
      ...fixture.componentInstance.filters,
      checkIn: '2027-02-01',
      checkOut: '2027-02-04',
      guests: 2,
    };
    el.querySelector<HTMLButtonElement>('button[type=submit]')!.click();
    requests()[0].flush([{ ...ROOMS[1], availableRooms: 2 }]);
    fixture.detectChanges();
    const link = el.querySelector<HTMLAnchorElement>('a.reserve-btn');
    expect(link?.getAttribute('href')).toContain('/booking');
    expect(link?.getAttribute('href')).toContain('roomTypeId=t2');
    expect(link?.getAttribute('href')).toContain('checkIn=2027-02-01');
    expect(link?.getAttribute('href')).toContain('guests=2');
  });
});
