import { provideHttpClient } from '@angular/common/http';
import {
  HttpTestingController,
  provideHttpClientTesting,
} from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { APP_CONFIG } from '../../core/app-config';
import { ReceptionApiService } from './reception-api.service';

describe('ReceptionApiService', () => {
  let service: ReceptionApiService;
  let http: HttpTestingController;

  beforeEach(() => {
    TestBed.configureTestingModule({
      providers: [
        provideHttpClient(),
        provideHttpClientTesting(),
        {
          provide: APP_CONFIG,
          useValue: { apiUrl: 'http://api.test', version: '1.0.0', commit: 'abc' },
        },
      ],
    });
    service = TestBed.inject(ReceptionApiService);
    http = TestBed.inject(HttpTestingController);
  });

  afterEach(() => http.verify());

  it('calls check-in endpoint with POST', () => {
    service.checkIn('res-1').subscribe();
    const req = http.expectOne('http://api.test/api/reception/reservations/res-1/check-in');
    expect(req.request.method).toBe('POST');
    req.flush({});
  });

  it('calls check-out endpoint with POST', () => {
    service.checkOut('res-2').subscribe();
    const req = http.expectOne('http://api.test/api/reception/reservations/res-2/check-out');
    expect(req.request.method).toBe('POST');
    req.flush({});
  });

  it('calls change-room endpoint with roomId payload', () => {
    service.changeRoom('res-2', 'room-202').subscribe();
    const req = http.expectOne('http://api.test/api/reception/reservations/res-2/change-room');
    expect(req.request.method).toBe('POST');
    expect(req.request.body).toEqual({ roomId: 'room-202' });
    req.flush({});
  });

  it('fetches account statement in JSON and PDF as Blob', () => {
    service.getAccount('res-3').subscribe();
    const jsonReq = http.expectOne('http://api.test/api/reception/reservations/res-3/account');
    expect(jsonReq.request.method).toBe('GET');
    jsonReq.flush({});

    service.downloadAccountPdf('res-3').subscribe();
    const pdfReq = http.expectOne('http://api.test/api/reception/reservations/res-3/account/pdf');
    expect(pdfReq.request.method).toBe('GET');
    expect(pdfReq.request.responseType).toBe('blob');
    pdfReq.flush(new Blob(['%PDF-1.4'], { type: 'application/pdf' }));
  });
});
