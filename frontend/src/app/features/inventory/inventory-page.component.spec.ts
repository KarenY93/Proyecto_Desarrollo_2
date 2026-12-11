import { HttpErrorResponse } from '@angular/common/http';
import { TestBed } from '@angular/core/testing';
import { of, throwError } from 'rxjs';
import type { Reservation } from '../booking/booking.models';
import { InventoryApiService } from './inventory-api.service';
import { InventoryPageComponent } from './inventory-page.component';
import type {
  InventoryRoom,
  LowStockAlert,
  RoomSupplies,
  SupplyItem,
} from './inventory.models';

const ROOMS: InventoryRoom[] = [
  { id: 'room-201', number: '201', floor: 2, roomTypeId: 'type-suite', status: 'OCUPADA' },
  { id: 'room-101', number: '101', floor: 1, roomTypeId: 'type-estandar', status: 'DISPONIBLE' },
];

const ITEMS: SupplyItem[] = [
  {
    id: 'item-toalla',
    name: 'Toalla de baño',
    category: 'TOALLA',
    unitPrice: 0,
    minStock: 2,
    defaultStock: 4,
  },
  {
    id: 'item-agua',
    name: 'Agua mineral',
    category: 'MINIBAR',
    unitPrice: 6000,
    minStock: 1,
    defaultStock: 4,
  },
];

const ACTIVE_RES: Reservation[] = [
  {
    id: 'res-active',
    code: 'HB-2001',
    roomId: 'room-201',
    guestName: 'Laura Ríos',
    guestEmail: 'laura@correo.com',
    guests: 2,
    checkIn: '2026-12-08',
    checkOut: '2026-12-11',
    nights: 3,
    baseRate: 420000,
    highSeasonSurcharge: 0,
    totalAmount: 1260000,
    status: 'EN_CURSO',
    cancellationFee: 0,
    createdAt: '2026-12-01T10:00:00.000Z',
  },
];

const ROOM_201_SUPPLIES: RoomSupplies = {
  roomId: 'room-201',
  roomNumber: '201',
  lowStockCount: 1,
  lines: [
    {
      itemId: 'item-toalla',
      name: 'Toalla de baño',
      category: 'TOALLA',
      quantity: 2,
      minStock: 2,
      unitPrice: 0,
      lowStock: true,
    },
    {
      itemId: 'item-agua',
      name: 'Agua mineral',
      category: 'MINIBAR',
      quantity: 3,
      minStock: 1,
      unitPrice: 6000,
      lowStock: false,
    },
  ],
};

const ALERTS: LowStockAlert[] = [
  {
    roomId: 'room-201',
    roomNumber: '201',
    itemId: 'item-toalla',
    itemName: 'Toalla de baño',
    quantity: 2,
    minStock: 2,
  },
];

describe('InventoryPageComponent', () => {
  let api: jasmine.SpyObj<InventoryApiService>;

  beforeEach(async () => {
    api = jasmine.createSpyObj<InventoryApiService>('InventoryApiService', [
      'listRooms',
      'listItems',
      'listAlerts',
      'listActiveReservations',
      'getRoomSupplies',
      'restock',
      'registerMinibarConsumption',
      'getReservationCharges',
      'updateItem',
    ]);
    api.listRooms.and.returnValue(of(ROOMS));
    api.listItems.and.returnValue(of(ITEMS));
    api.listAlerts.and.returnValue(of(ALERTS));
    api.listActiveReservations.and.returnValue(of(ACTIVE_RES));
    api.getRoomSupplies.and.returnValue(of(ROOM_201_SUPPLIES));
    api.getReservationCharges.and.returnValue(
      of({ reservationId: 'res-active', consumptions: [], total: 0 }),
    );

    await TestBed.configureTestingModule({
      imports: [InventoryPageComponent],
      providers: [{ provide: InventoryApiService, useValue: api }],
    }).compileComponents();
  });

  it('loads first room supplies, alerts count, and active reservation minibar panel', () => {
    const fixture = TestBed.createComponent(InventoryPageComponent);
    fixture.detectChanges();
    const text = fixture.nativeElement.textContent as string;

    expect(text).toContain('Dotación de Hab. 201');
    expect(text).toContain('Toalla de baño');
    expect(text).toContain('Stock bajo');
    expect(text).toContain('HB-2001');
  });

  it('restocks a supply item and refreshes alerts', () => {
    api.restock.and.returnValue(
      of({
        ...ROOM_201_SUPPLIES.lines[0],
        quantity: 4,
        lowStock: false,
      }),
    );
    api.listAlerts.and.returnValue(of([]));

    const fixture = TestBed.createComponent(InventoryPageComponent);
    fixture.detectChanges();

    const restockBtn = Array.from(
      fixture.nativeElement.querySelectorAll('button') as NodeListOf<HTMLButtonElement>,
    ).find((b) => b.textContent?.includes('Reponer +2'));
    restockBtn!.click();
    fixture.detectChanges();

    expect(api.restock).toHaveBeenCalledWith('room-201', 'item-toalla', 2);
    expect(fixture.nativeElement.textContent).toContain('Stock actual: 4');
  });

  it('registers minibar consumption for active stay and updates stock', () => {
    api.registerMinibarConsumption.and.returnValue(
      of({
        consumption: {
          id: 'cons-1',
          reservationId: 'res-active',
          roomId: 'room-201',
          itemId: 'item-agua',
          itemName: 'Agua mineral',
          quantity: 1,
          unitPrice: 6000,
          total: 6000,
          createdAt: '2026-12-09T12:00:00.000Z',
        },
        remaining: 2,
        lowStock: false,
      }),
    );

    const fixture = TestBed.createComponent(InventoryPageComponent);
    fixture.detectChanges();

    const form = fixture.nativeElement.querySelector('.consume-form') as HTMLFormElement;
    form.dispatchEvent(new Event('submit'));
    fixture.detectChanges();

    expect(api.registerMinibarConsumption).toHaveBeenCalledWith('room-201', {
      itemId: 'item-agua',
      reservationId: 'res-active',
      quantity: 1,
    });
    expect(fixture.nativeElement.textContent).toContain('Consumo cargado a HB-2001');
  });

  it('shows error when minibar stock is insufficient', () => {
    api.registerMinibarConsumption.and.returnValue(
      throwError(
        () =>
          new HttpErrorResponse({
            status: 409,
            error: { message: 'Existencias insuficientes de "Agua mineral": quedan 0.' },
          }),
      ),
    );

    const fixture = TestBed.createComponent(InventoryPageComponent);
    fixture.detectChanges();

    const form = fixture.nativeElement.querySelector('.consume-form') as HTMLFormElement;
    form.dispatchEvent(new Event('submit'));
    fixture.detectChanges();

    expect(fixture.nativeElement.textContent).toContain(
      'Existencias insuficientes de "Agua mineral": quedan 0.',
    );
  });

  it('switches to alerts tab and catalog tab to edit item settings', async () => {
    api.updateItem.and.returnValue(
      of({ ...ITEMS[1], minStock: 3, unitPrice: 7000 }),
    );

    const fixture = TestBed.createComponent(InventoryPageComponent);
    fixture.detectChanges();

    const tabs = fixture.nativeElement.querySelectorAll('.tab') as NodeListOf<HTMLButtonElement>;
    tabs[1].click(); // Alertas
    fixture.detectChanges();
    expect(fixture.nativeElement.textContent).toContain('Hab. 201');

    tabs[2].click(); // Catálogo
    fixture.detectChanges();
    const editBtns = Array.from(
      fixture.nativeElement.querySelectorAll('button') as NodeListOf<HTMLButtonElement>,
    ).filter((b) => b.textContent?.includes('Ajustar stock'));
    editBtns[1].click();
    fixture.detectChanges();
    await fixture.whenStable();

    const form = fixture.nativeElement.querySelector('.edit-form') as HTMLFormElement;
    form.dispatchEvent(new Event('submit'));
    fixture.detectChanges();

    expect(api.updateItem).toHaveBeenCalledWith('item-agua', {
      minStock: 1,
      unitPrice: 6000,
    });
  });
});
