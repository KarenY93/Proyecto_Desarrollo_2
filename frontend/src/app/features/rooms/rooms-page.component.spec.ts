import { HttpErrorResponse } from '@angular/common/http';
import { TestBed } from '@angular/core/testing';
import { of, throwError } from 'rxjs';
import type { RoomTypeItem } from '../catalog/catalog.models';
import { RoomsApiService } from './rooms-api.service';
import { RoomsPageComponent } from './rooms-page.component';
import type { RoomItem } from './rooms.models';

const ROOM_TYPES: RoomTypeItem[] = [
  {
    id: 'type-estandar',
    name: 'Estándar',
    description: 'Habitación funcional',
    capacity: 2,
    baseRate: 180000,
    amenities: ['WiFi', 'TV'],
    imageUrls: [],
  },
  {
    id: 'type-suite',
    name: 'Suite Bahía',
    description: 'Vista al mar',
    capacity: 4,
    baseRate: 420000,
    amenities: ['WiFi', 'Minibar'],
    imageUrls: [],
  },
];

const ROOMS: RoomItem[] = [
  { id: 'room-101', number: '101', floor: 1, roomTypeId: 'type-estandar', status: 'DISPONIBLE' },
  { id: 'room-201', number: '201', floor: 2, roomTypeId: 'type-suite', status: 'EN_MANTENIMIENTO' },
];

describe('RoomsPageComponent', () => {
  let api: jasmine.SpyObj<RoomsApiService>;

  beforeEach(async () => {
    api = jasmine.createSpyObj<RoomsApiService>('RoomsApiService', [
      'listRooms',
      'listRoomTypes',
      'createRoom',
      'updateRoom',
      'changeRoomStatus',
      'deleteRoom',
      'createRoomType',
      'updateRoomType',
      'deleteRoomType',
    ]);
    api.listRooms.and.returnValue(of(ROOMS.map((r) => ({ ...r }))));
    api.listRoomTypes.and.returnValue(of(ROOM_TYPES.map((t) => ({ ...t }))));

    await TestBed.configureTestingModule({
      imports: [RoomsPageComponent],
      providers: [{ provide: RoomsApiService, useValue: api }],
    }).compileComponents();
  });

  it('renders rooms with operational statuses and maintenance warning', () => {
    const fixture = TestBed.createComponent(RoomsPageComponent);
    fixture.detectChanges();
    const text = fixture.nativeElement.textContent as string;

    expect(text).toContain('Hab. 101');
    expect(text).toContain('Hab. 201');
    expect(text).toContain('Bloqueada para nuevas reservas.');
  });

  it('changes operational status of a room', () => {
    api.changeRoomStatus.and.returnValue(
      of({ ...ROOMS[0], status: 'EN_LIMPIEZA' }),
    );

    const fixture = TestBed.createComponent(RoomsPageComponent);
    fixture.detectChanges();

    const select = fixture.nativeElement.querySelector(
      'select[aria-label="Estado de habitación 101"]',
    ) as HTMLSelectElement;
    select.value = 'EN_LIMPIEZA';
    select.dispatchEvent(new Event('change'));
    fixture.detectChanges();

    expect(api.changeRoomStatus).toHaveBeenCalledWith('room-101', 'EN_LIMPIEZA');
    expect(fixture.nativeElement.textContent).toContain(
      'Habitación 101 marcada como En limpieza.',
    );
  });

  it('creates a new room from the inline form', async () => {
    api.createRoom.and.returnValue(
      of({
        id: 'room-306',
        number: '306',
        floor: 3,
        roomTypeId: 'type-estandar',
        status: 'DISPONIBLE',
      }),
    );

    const fixture = TestBed.createComponent(RoomsPageComponent);
    fixture.detectChanges();

    const addBtn = Array.from(
      fixture.nativeElement.querySelectorAll('button') as NodeListOf<HTMLButtonElement>,
    ).find((b) => b.textContent?.includes('Nueva habitación'));
    addBtn!.click();
    fixture.detectChanges();
    await fixture.whenStable();

    const numberInput = fixture.nativeElement.querySelector(
      'input[name="roomNumber"]',
    ) as HTMLInputElement;
    numberInput.value = '306';
    numberInput.dispatchEvent(new Event('input'));

    const floorInput = fixture.nativeElement.querySelector(
      'input[name="roomFloor"]',
    ) as HTMLInputElement;
    floorInput.value = '3';
    floorInput.dispatchEvent(new Event('input'));
    fixture.detectChanges();

    const form = fixture.nativeElement.querySelector('form') as HTMLFormElement;
    form.dispatchEvent(new Event('submit'));
    fixture.detectChanges();

    expect(api.createRoom).toHaveBeenCalledWith({
      number: '306',
      floor: 3,
      roomTypeId: 'type-estandar',
      status: 'DISPONIBLE',
    });
    expect(fixture.nativeElement.textContent).toContain('Hab. 306');
  });

  it('shows backend 409 error when deleting a room with reservations', () => {
    api.deleteRoom.and.returnValue(
      throwError(
        () =>
          new HttpErrorResponse({
            status: 409,
            error: {
              message:
                'No se puede eliminar una habitación que tiene reservas asociadas.',
            },
          }),
      ),
    );

    const fixture = TestBed.createComponent(RoomsPageComponent);
    fixture.detectChanges();

    const delBtn = Array.from(
      fixture.nativeElement.querySelectorAll('button') as NodeListOf<HTMLButtonElement>,
    ).find((b) => b.textContent?.trim() === 'Eliminar');
    delBtn!.click();
    fixture.detectChanges();

    const confirmBtn = Array.from(
      fixture.nativeElement.querySelectorAll('button') as NodeListOf<HTMLButtonElement>,
    ).find((b) => b.textContent?.trim() === 'Confirmar');
    confirmBtn!.click();
    fixture.detectChanges();

    expect(api.deleteRoom).toHaveBeenCalledWith('room-101');
    expect(fixture.nativeElement.textContent).toContain(
      'No se puede eliminar una habitación que tiene reservas asociadas.',
    );
  });

  it('switches to room types tab and creates a new room type', async () => {
    api.createRoomType.and.returnValue(
      of({
        id: 'type-familiar',
        name: 'Familiar',
        description: 'Ideal para grupos',
        capacity: 5,
        baseRate: 350000,
        amenities: ['WiFi', 'Balcón'],
        imageUrls: [],
      }),
    );

    const fixture = TestBed.createComponent(RoomsPageComponent);
    fixture.detectChanges();

    const tabs = fixture.nativeElement.querySelectorAll('.tab') as NodeListOf<HTMLButtonElement>;
    tabs[1].click();
    fixture.detectChanges();

    expect(fixture.nativeElement.textContent).toContain('Estándar');
    expect(fixture.nativeElement.textContent).toContain('Suite Bahía');

    const newBtn = Array.from(
      fixture.nativeElement.querySelectorAll('button') as NodeListOf<HTMLButtonElement>,
    ).find((b) => b.textContent?.includes('Nuevo tipo'));
    newBtn!.click();
    fixture.detectChanges();
    await fixture.whenStable();

    const setInput = (name: string, value: string) => {
      const el = fixture.nativeElement.querySelector(
        `input[name="${name}"]`,
      ) as HTMLInputElement;
      el.value = value;
      el.dispatchEvent(new Event('input'));
    };
    setInput('typeName', 'Familiar');
    setInput('typeDescription', 'Ideal para grupos');
    setInput('typeCapacity', '5');
    setInput('typeBaseRate', '350000');
    setInput('typeAmenities', 'WiFi, Balcón');
    fixture.detectChanges();

    const form = fixture.nativeElement.querySelector('form') as HTMLFormElement;
    form.dispatchEvent(new Event('submit'));
    fixture.detectChanges();

    expect(api.createRoomType).toHaveBeenCalledWith({
      name: 'Familiar',
      description: 'Ideal para grupos',
      capacity: 5,
      baseRate: 350000,
      amenities: ['WiFi', 'Balcón'],
    });
    expect(fixture.nativeElement.textContent).toContain('Familiar');
  });
});
