import { HttpErrorResponse } from '@angular/common/http';
import { TestBed } from '@angular/core/testing';
import { of, throwError } from 'rxjs';
import type { MonthlyOccupancyCalendarResponse } from '../availability/availability-api.service';
import type { Reservation } from '../booking/booking.models';
import { ReportsApiService } from './reports-api.service';
import { ReportsPageComponent } from './reports-page.component';

const CURRENT_YEAR = new Date().getFullYear();

const SAMPLE_RESERVATIONS: Reservation[] = [
  {
    id: 'res-1',
    code: 'HB-7001',
    roomId: 'room-101',
    guestName: 'Sofía Castro',
    guestEmail: 'sofia@correo.com',
    guests: 2,
    checkIn: `${CURRENT_YEAR}-12-01`,
    checkOut: `${CURRENT_YEAR}-12-03`,
    nights: 2,
    baseRate: 200000,
    highSeasonSurcharge: 0,
    totalAmount: 400000,
    status: 'FINALIZADA',
    cancellationFee: 0,
    createdAt: `${CURRENT_YEAR}-11-20T10:00:00.000Z`,
  },
  {
    id: 'res-2',
    code: 'HB-7002',
    roomId: 'room-201',
    guestName: 'Mario Luna',
    guestEmail: 'mario@correo.com',
    guests: 2,
    checkIn: `${CURRENT_YEAR}-12-02`,
    checkOut: `${CURRENT_YEAR}-12-05`,
    nights: 3,
    baseRate: 300000,
    highSeasonSurcharge: 0,
    totalAmount: 900000,
    status: 'EN_CURSO',
    cancellationFee: 0,
    createdAt: `${CURRENT_YEAR}-11-22T10:00:00.000Z`,
  },
];

const SAMPLE_CALENDAR: MonthlyOccupancyCalendarResponse = {
  year: CURRENT_YEAR,
  month: 12,
  daysInMonth: 2,
  totalRooms: 15,
  dailySummary: [
    {
      date: `${CURRENT_YEAR}-12-01`,
      day: 1,
      occupiedCount: 3,
      availableCount: 12,
      maintenanceCount: 0,
      occupancyRate: 20,
    },
    {
      date: `${CURRENT_YEAR}-12-02`,
      day: 2,
      occupiedCount: 6,
      availableCount: 8,
      maintenanceCount: 1,
      occupancyRate: 40,
    },
  ],
  rooms: [],
};

describe('ReportsPageComponent', () => {
  let api: jasmine.SpyObj<ReportsApiService>;

  beforeEach(async () => {
    api = jasmine.createSpyObj<ReportsApiService>('ReportsApiService', [
      'listReservations',
      'monthlyOccupancy',
    ]);
    api.listReservations.and.returnValue(of(SAMPLE_RESERVATIONS));
    api.monthlyOccupancy.and.returnValue(of(SAMPLE_CALENDAR));

    await TestBed.configureTestingModule({
      imports: [ReportsPageComponent],
      providers: [{ provide: ReportsApiService, useValue: api }],
    }).compileComponents();
  });

  it('renders occupancy, monthly revenue, and reservation status breakdown', () => {
    const fixture = TestBed.createComponent(ReportsPageComponent);
    fixture.detectChanges();
    const text = fixture.nativeElement.textContent as string;

    expect(text).toContain('Panel administrativo');
    expect(text).toContain('30%'); // promedio de 20% y 40%
    expect(text).toContain('40%'); // pico
    expect(text).toContain('Finalizada');
    expect(text).toContain('En curso');
  });

  it('displays day details when clicking a daily occupancy bar', () => {
    const fixture = TestBed.createComponent(ReportsPageComponent);
    fixture.detectChanges();

    const cols = fixture.nativeElement.querySelectorAll(
      '.occ-col',
    ) as NodeListOf<HTMLButtonElement>;
    expect(cols.length).toBe(2);
    cols[1].click();
    fixture.detectChanges();

    expect(fixture.nativeElement.textContent).toContain(`${CURRENT_YEAR}-12-02`);
    expect(fixture.nativeElement.textContent).toContain('6 ocup.');
    expect(fixture.nativeElement.textContent).toContain('1 mant.');
  });

  it('shows error banner when backend fails', () => {
    api.monthlyOccupancy.and.returnValue(
      throwError(
        () =>
          new HttpErrorResponse({
            status: 500,
            error: { message: 'Error consultando el calendario' },
          }),
      ),
    );

    const fixture = TestBed.createComponent(ReportsPageComponent);
    fixture.detectChanges();

    expect(fixture.nativeElement.textContent).toContain(
      'Error consultando el calendario',
    );
  });
});
