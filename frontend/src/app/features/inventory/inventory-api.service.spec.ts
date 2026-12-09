import { provideHttpClient } from '@angular/common/http';
import {
  HttpTestingController,
  provideHttpClientTesting,
} from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { APP_CONFIG } from '../../core/app-config';
import { InventoryApiService } from './inventory-api.service';

describe('InventoryApiService', () => {
  let service: InventoryApiService;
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
    service = TestBed.inject(InventoryApiService);
    http = TestBed.inject(HttpTestingController);
  });

  afterEach(() => http.verify());

  it('calls supplies items, alerts and room stock endpoints', () => {
    service.listItems().subscribe();
    http.expectOne('http://api.test/api/supplies/items').flush([]);

    service.listAlerts().subscribe();
    http.expectOne('http://api.test/api/supplies/alerts').flush([]);

    service.getRoomSupplies('room-201').subscribe();
    http.expectOne('http://api.test/api/supplies/rooms/room-201').flush({});
  });

  it('posts restock and minibar consumption payloads', () => {
    service.restock('room-201', 'item-agua', 3).subscribe();
    const restockReq = http.expectOne(
      'http://api.test/api/supplies/rooms/room-201/restock',
    );
    expect(restockReq.request.method).toBe('POST');
    expect(restockReq.request.body).toEqual({ itemId: 'item-agua', quantity: 3 });
    restockReq.flush({});

    service
      .registerMinibarConsumption('room-201', {
        itemId: 'item-agua',
        reservationId: 'res-1',
        quantity: 2,
      })
      .subscribe();
    const consumeReq = http.expectOne(
      'http://api.test/api/supplies/rooms/room-201/minibar-consumption',
    );
    expect(consumeReq.request.method).toBe('POST');
    expect(consumeReq.request.body).toEqual({
      itemId: 'item-agua',
      reservationId: 'res-1',
      quantity: 2,
    });
    consumeReq.flush({});
  });

  it('updates item config and fetches active reservations and charges', () => {
    service.updateItem('item-agua', { minStock: 2, unitPrice: 7000 }).subscribe();
    const patchReq = http.expectOne('http://api.test/api/supplies/items/item-agua');
    expect(patchReq.request.method).toBe('PATCH');
    expect(patchReq.request.body).toEqual({ minStock: 2, unitPrice: 7000 });
    patchReq.flush({});

    service.listActiveReservations().subscribe();
    http
      .expectOne('http://api.test/api/reservations?status=EN_CURSO')
      .flush([]);

    service.getReservationCharges('res-1').subscribe();
    http
      .expectOne('http://api.test/api/supplies/reservations/res-1/consumptions')
      .flush({ reservationId: 'res-1', consumptions: [], total: 0 });
  });
});
