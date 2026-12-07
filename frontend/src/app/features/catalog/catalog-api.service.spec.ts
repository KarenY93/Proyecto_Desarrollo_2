import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { APP_CONFIG } from '../../core/app-config';
import { CatalogApiService } from './catalog-api.service';
import { EMPTY_FILTERS } from './catalog.models';

describe('CatalogApiService', () => {
  let api: CatalogApiService;
  let http: HttpTestingController;

  beforeEach(() => {
    TestBed.configureTestingModule({
      providers: [
        provideHttpClient(),
        provideHttpClientTesting(),
        { provide: APP_CONFIG, useValue: { apiUrl: 'http://api.test', version: '0', commit: 'x' } },
      ],
    });
    api = TestBed.inject(CatalogApiService);
    http = TestBed.inject(HttpTestingController);
  });

  it('sin filtros no envía parámetros', () => {
    api.list().subscribe();
    const req = http.expectOne('http://api.test/api/catalog/room-types');
    expect(req.request.params.keys()).toEqual([]);
    req.flush([]);
  });

  it('envía solo los filtros con valor', () => {
    api
      .list({ ...EMPTY_FILTERS, checkIn: '2027-01-10', checkOut: '2027-01-12', guests: 2, maxPrice: 300000 })
      .subscribe();
    const req = http.expectOne((r) => r.url === 'http://api.test/api/catalog/room-types');
    expect(req.request.params.get('checkIn')).toBe('2027-01-10');
    expect(req.request.params.get('guests')).toBe('2');
    expect(req.request.params.get('maxPrice')).toBe('300000');
    expect(req.request.params.has('minPrice')).toBeFalse();
    expect(req.request.params.has('roomTypeId')).toBeFalse();
    req.flush([]);
  });
});
