import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { of } from 'rxjs';
import { CatalogApiService } from '../catalog/catalog-api.service';
import { OffersPageComponent } from './offers-page.component';
import { discountedRate } from './offers.data';

describe('OffersPageComponent', () => {
  let catalogApi: jasmine.SpyObj<CatalogApiService>;

  beforeEach(async () => {
    catalogApi = jasmine.createSpyObj<CatalogApiService>('CatalogApiService', ['list']);
    catalogApi.list.and.returnValue(
      of([
        {
          id: 'type-suite-bahia',
          name: 'Suite Bahía Real',
          description: 'Vista al mar',
          capacity: 4,
          baseRate: 500000,
          amenities: ['Minibar'],
          imageUrls: [],
        },
      ]),
    );

    await TestBed.configureTestingModule({
      imports: [OffersPageComponent],
      providers: [
        provideRouter([]),
        { provide: CatalogApiService, useValue: catalogApi },
      ],
    }).compileComponents();
  });

  it('computes discounted rate accurately', () => {
    expect(discountedRate(400000, 15)).toBe(340000);
    expect(discountedRate(180000, 20)).toBe(144000);
  });

  it('renders offers enriched with catalog data and filters by category', () => {
    const fixture = TestBed.createComponent(OffersPageComponent);
    fixture.detectChanges();
    const text = fixture.nativeElement.textContent as string;

    expect(text).toContain('Escapada frente al mar');
    expect(text).toContain('Suite Bahía Real');
    expect(text).toContain('BAHIA15');

    const tabs = fixture.nativeElement.querySelectorAll('.tab') as NodeListOf<HTMLButtonElement>;
    tabs[3].click(); // Larga estadía
    fixture.detectChanges();

    expect(fixture.nativeElement.textContent).toContain('QUEDATE20');
    expect(fixture.nativeElement.textContent).not.toContain('BAHIA15');
  });

  it('marks promo code as copied when clicking copy button', () => {
    const fixture = TestBed.createComponent(OffersPageComponent);
    fixture.detectChanges();

    const copyBtn = Array.from(
      fixture.nativeElement.querySelectorAll('button') as NodeListOf<HTMLButtonElement>,
    ).find((b) => b.textContent?.includes('Copiar código'));
    copyBtn!.click();
    fixture.detectChanges();

    expect(fixture.nativeElement.textContent).toContain('Copiado');
  });
});
