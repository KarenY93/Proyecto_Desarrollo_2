import { HttpErrorResponse } from '@angular/common/http';
import { TestBed } from '@angular/core/testing';
import { of, throwError } from 'rxjs';
import type { Reservation } from '../booking/booking.models';
import type { RoomTypeItem } from '../catalog/catalog.models';
import { ReceptionApiService } from './reception-api.service';
import { ReceptionPageComponent } from './reception-page.component';
import type { AccountStatement, ReceptionRoom } from './reception.models';

const ROOM_TYPES: RoomTypeItem[] = [
  {
    id: 'type-estandar',
    name: 'Estándar',
    description: 'Habitación cómoda',
    capacity: 2,
    baseRate: 180000,
    amenities: ['WiFi'],
    imageUrls: [],
  },
  {
    id: 'type-suite',
    name: 'Suite Bahía',
    description: 'Vista al mar',
    capacity: 4,
    baseRate: 420000,
    amenities: ['Minibar'],
    imageUrls: [],
  },
];

const ROOMS: ReceptionRoom[] = [
  { id: 'room-101', number: '101', floor: 1, roomTypeId: 'type-estandar', status: 'DISPONIBLE' },
  { id: 'room-201', number: '201', floor: 2, roomTypeId: 'type-suite', status: 'OCUPADA' },
  { id: 'room-202', number: '202', floor: 2, roomTypeId: 'type-suite', status: 'DISPONIBLE' },
];

const RESERVATIONS: Reservation[] = [
  {
    id: 'res-conf',
    code: 'HB-1001',
    roomId: 'room-101',
    guestName: 'Ana Pérez',
    guestEmail: 'ana@correo.com',
    guests: 2,
    checkIn: '2026-12-09',
    checkOut: '2026-12-11',
    nights: 2,
    baseRate: 180000,
    highSeasonSurcharge: 0,
    totalAmount: 360000,
    status: 'CONFIRMADA',
    cancellationFee: 0,
    createdAt: '2026-12-01T10:00:00.000Z',
  },
  {
    id: 'res-active',
    code: 'HB-1002',
    roomId: 'room-201',
    guestName: 'Carlos Gómez',
    guestEmail: 'carlos@correo.com',
    guests: 3,
    checkIn: '2026-12-08',
    checkOut: '2026-12-12',
    nights: 4,
    baseRate: 420000,
    highSeasonSurcharge: 100000,
    totalAmount: 1780000,
    status: 'EN_CURSO',
    cancellationFee: 0,
    createdAt: '2026-12-02T10:00:00.000Z',
  },
  {
    id: 'res-done',
    code: 'HB-1003',
    roomId: 'room-202',
    guestName: 'Lucía Díaz',
    guestEmail: 'lucia@correo.com',
    guests: 2,
    checkIn: '2026-12-01',
    checkOut: '2026-12-03',
    nights: 2,
    baseRate: 420000,
    highSeasonSurcharge: 0,
    totalAmount: 840000,
    status: 'FINALIZADA',
    cancellationFee: 0,
    createdAt: '2026-11-28T10:00:00.000Z',
  },
];

const SAMPLE_ACCOUNT: AccountStatement = {
  reservationId: 'res-active',
  code: 'HB-1002',
  status: 'EN_CURSO',
  guestName: 'Carlos Gómez',
  guestEmail: 'carlos@correo.com',
  roomNumber: '201',
  roomTypeName: 'Suite Bahía',
  checkIn: '2026-12-08',
  checkOut: '2026-12-12',
  nights: 4,
  lodging: {
    baseRate: 420000,
    baseSubtotal: 1680000,
    highSeasonSurcharge: 100000,
    total: 1780000,
  },
  consumptions: [
    {
      id: 'cons-1',
      reservationId: 'res-active',
      roomId: 'room-201',
      itemId: 'item-agua',
      itemName: 'Agua mineral',
      quantity: 2,
      unitPrice: 6000,
      total: 12000,
      createdAt: '2026-12-09T12:00:00.000Z',
    },
  ],
  consumptionsTotal: 12000,
  total: 1792000,
  issuedAt: '2026-12-09T15:00:00.000Z',
};

describe('ReceptionPageComponent', () => {
  let api: jasmine.SpyObj<ReceptionApiService>;

  beforeEach(async () => {
    api = jasmine.createSpyObj<ReceptionApiService>('ReceptionApiService', [
      'listReservations',
      'listRooms',
      'listRoomTypes',
      'checkIn',
      'checkOut',
      'changeRoom',
      'getAccount',
      'downloadAccountPdf',
    ]);
    api.listReservations.and.returnValue(of(RESERVATIONS.map((r) => ({ ...r }))));
    api.listRooms.and.returnValue(of(ROOMS.map((r) => ({ ...r }))));
    api.listRoomTypes.and.returnValue(of(ROOM_TYPES.map((t) => ({ ...t }))));

    await TestBed.configureTestingModule({
      imports: [ReceptionPageComponent],
      providers: [{ provide: ReceptionApiService, useValue: api }],
    }).compileComponents();
  });

  it('loads active reservations by default and filters by status and search', () => {
    const fixture = TestBed.createComponent(ReceptionPageComponent);
    fixture.detectChanges();
    const text = fixture.nativeElement.textContent as string;

    expect(text).toContain('HB-1001');
    expect(text).toContain('HB-1002');
    expect(text).not.toContain('HB-1003');

    const tabs = fixture.nativeElement.querySelectorAll('.tab') as NodeListOf<HTMLButtonElement>;
    tabs[3].click(); // Finalizadas
    fixture.detectChanges();
    expect(fixture.nativeElement.textContent).toContain('HB-1003');
    expect(fixture.nativeElement.textContent).not.toContain('HB-1001');
  });

  it('performs check-in and updates reservation and room state', () => {
    api.checkIn.and.returnValue(
      of({
        reservation: { ...RESERVATIONS[0], status: 'EN_CURSO' },
        room: { ...ROOMS[0], status: 'OCUPADA' },
      }),
    );

    const fixture = TestBed.createComponent(ReceptionPageComponent);
    fixture.detectChanges();

    const checkInBtn = Array.from(
      fixture.nativeElement.querySelectorAll('button') as NodeListOf<HTMLButtonElement>,
    ).find((b) => b.textContent?.includes('Hacer check-in'));
    expect(checkInBtn).toBeTruthy();
    checkInBtn!.click();
    fixture.detectChanges();

    expect(api.checkIn).toHaveBeenCalledWith('res-conf');
    expect(fixture.nativeElement.textContent).toContain('Check-in registrado para HB-1001');
  });

  it('shows backend conflict error when check-in fails', () => {
    api.checkIn.and.returnValue(
      throwError(
        () =>
          new HttpErrorResponse({
            status: 409,
            error: { message: 'El check-in solo es posible desde la fecha de entrada.' },
          }),
      ),
    );

    const fixture = TestBed.createComponent(ReceptionPageComponent);
    fixture.detectChanges();

    const checkInBtn = Array.from(
      fixture.nativeElement.querySelectorAll('button') as NodeListOf<HTMLButtonElement>,
    ).find((b) => b.textContent?.includes('Hacer check-in'));
    checkInBtn!.click();
    fixture.detectChanges();

    expect(fixture.nativeElement.textContent).toContain(
      'El check-in solo es posible desde la fecha de entrada.',
    );
  });

  it('changes room only among available rooms with enough capacity', () => {
    api.changeRoom.and.returnValue(
      of({
        reservation: { ...RESERVATIONS[1], roomId: 'room-202' },
        previousRoom: { ...ROOMS[1], status: 'EN_LIMPIEZA' },
        room: { ...ROOMS[2], status: 'OCUPADA' },
      }),
    );

    const fixture = TestBed.createComponent(ReceptionPageComponent);
    fixture.detectChanges();

    const openBtn = Array.from(
      fixture.nativeElement.querySelectorAll('button') as NodeListOf<HTMLButtonElement>,
    ).find((b) => b.textContent?.includes('Cambiar habitación'));
    openBtn!.click();
    fixture.detectChanges();

    // room-101 has capacity 2 (< 3 guests), so only room-202 should be selectable
    const options = fixture.nativeElement.querySelectorAll(
      'select option',
    ) as NodeListOf<HTMLOptionElement>;
    expect(options.length).toBe(1);
    expect(options[0].value).toBe('room-202');

    const confirmBtn = Array.from(
      fixture.nativeElement.querySelectorAll('button') as NodeListOf<HTMLButtonElement>,
    ).find((b) => b.textContent?.includes('Confirmar cambio'));
    confirmBtn!.click();
    fixture.detectChanges();

    expect(api.changeRoom).toHaveBeenCalledWith('res-active', 'room-202');
    expect(fixture.nativeElement.textContent).toContain('trasladada de Hab. 201');
  });

  it('performs check-out after inline confirmation and opens account statement', () => {
    api.checkOut.and.returnValue(
      of({
        reservation: { ...RESERVATIONS[1], status: 'FINALIZADA' },
        room: { ...ROOMS[1], status: 'EN_LIMPIEZA' },
        account: { ...SAMPLE_ACCOUNT, status: 'FINALIZADA' },
      }),
    );

    const fixture = TestBed.createComponent(ReceptionPageComponent);
    fixture.detectChanges();

    const askBtn = Array.from(
      fixture.nativeElement.querySelectorAll('button') as NodeListOf<HTMLButtonElement>,
    ).find((b) => b.textContent?.trim() === 'Check-out');
    askBtn!.click();
    fixture.detectChanges();

    const confirmBtn = Array.from(
      fixture.nativeElement.querySelectorAll('button') as NodeListOf<HTMLButtonElement>,
    ).find((b) => b.textContent?.includes('Confirmar check-out'));
    confirmBtn!.click();
    fixture.detectChanges();

    expect(api.checkOut).toHaveBeenCalledWith('res-active');
    expect(fixture.nativeElement.textContent).toContain('Cuenta de la estadía');
    expect(fixture.nativeElement.textContent).toContain('Agua mineral');
    expect(fixture.nativeElement.textContent).toContain('Recargo temporada alta');
  });

  it('opens account statement and triggers PDF download', () => {
    api.getAccount.and.returnValue(of(SAMPLE_ACCOUNT));
    api.downloadAccountPdf.and.returnValue(
      of(new Blob(['%PDF-1.4'], { type: 'application/pdf' })),
    );

    const fixture = TestBed.createComponent(ReceptionPageComponent);
    const component = fixture.componentInstance as unknown as {
      triggerBlobDownload: (blob: Blob, filename: string) => void;
    };
    const downloadSpy = spyOn(component, 'triggerBlobDownload');
    fixture.detectChanges();

    const viewBtn = Array.from(
      fixture.nativeElement.querySelectorAll('button') as NodeListOf<HTMLButtonElement>,
    ).find((b) => b.textContent?.includes('Ver cuenta'));
    viewBtn!.click();
    fixture.detectChanges();

    expect(api.getAccount).toHaveBeenCalledWith('res-active');
    expect(fixture.nativeElement.textContent).toContain('Cuenta de la estadía');

    const pdfBtn = Array.from(
      fixture.nativeElement.querySelectorAll('button') as NodeListOf<HTMLButtonElement>,
    ).find((b) => b.textContent?.includes('Descargar cuenta PDF'));
    pdfBtn!.click();
    fixture.detectChanges();

    expect(api.downloadAccountPdf).toHaveBeenCalledWith('res-active');
    expect(downloadSpy).toHaveBeenCalledWith(jasmine.any(Blob), 'cuenta-HB-1002.pdf');
  });
});
