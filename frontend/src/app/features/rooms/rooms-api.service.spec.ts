import { provideHttpClient } from '@angular/common/http';
import {
  HttpTestingController,
  provideHttpClientTesting,
} from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { APP_CONFIG } from '../../core/app-config';
import { RoomsApiService } from './rooms-api.service';

describe('RoomsApiService', () => {
  let service: RoomsApiService;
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
    service = TestBed.inject(RoomsApiService);
    http = TestBed.inject(HttpTestingController);
  });

  afterEach(() => http.verify());

  it('performs CRUD requests for room types', () => {
    service.listRoomTypes().subscribe();
    http.expectOne('http://api.test/api/inventory/room-types').flush([]);

    service
      .createRoomType({
        name: 'Familiar',
        description: 'Amplia',
        capacity: 5,
        baseRate: 350000,
        amenities: ['WiFi'],
      })
      .subscribe();
    const createReq = http.expectOne('http://api.test/api/inventory/room-types');
    expect(createReq.request.method).toBe('POST');
    createReq.flush({});

    service.updateRoomType('type-1', { baseRate: 380000 }).subscribe();
    const patchReq = http.expectOne('http://api.test/api/inventory/room-types/type-1');
    expect(patchReq.request.method).toBe('PATCH');
    patchReq.flush({});

    service.deleteRoomType('type-1').subscribe();
    const delReq = http.expectOne('http://api.test/api/inventory/room-types/type-1');
    expect(delReq.request.method).toBe('DELETE');
    delReq.flush(null);
  });

  it('performs CRUD and status requests for rooms', () => {
    service.listRooms({ status: 'DISPONIBLE', roomTypeId: 'type-1' }).subscribe();
    const listReq = http.expectOne(
      'http://api.test/api/inventory/rooms?status=DISPONIBLE&roomTypeId=type-1',
    );
    expect(listReq.request.method).toBe('GET');
    listReq.flush([]);

    service
      .createRoom({
        number: '306',
        floor: 3,
        roomTypeId: 'type-1',
        status: 'DISPONIBLE',
      })
      .subscribe();
    const createReq = http.expectOne('http://api.test/api/inventory/rooms');
    expect(createReq.request.method).toBe('POST');
    createReq.flush({});

    service.changeRoomStatus('room-306', 'EN_MANTENIMIENTO').subscribe();
    const statusReq = http.expectOne('http://api.test/api/inventory/rooms/room-306/status');
    expect(statusReq.request.method).toBe('PATCH');
    expect(statusReq.request.body).toEqual({ status: 'EN_MANTENIMIENTO' });
    statusReq.flush({});

    service.deleteRoom('room-306').subscribe();
    const delReq = http.expectOne('http://api.test/api/inventory/rooms/room-306');
    expect(delReq.request.method).toBe('DELETE');
    delReq.flush(null);
  });
});
