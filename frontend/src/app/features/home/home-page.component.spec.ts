import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { Router, provideRouter } from '@angular/router';
import { APP_CONFIG } from '../../core/app-config';
import { HomePageComponent } from './home-page.component';

const room = (id: string, name: string) => ({
  id, name, description: 'd', capacity: 2, baseRate: 100000, amenities: [], imageUrls: [],
});

describe('HomePageComponent', () => {
  function setup() {
    TestBed.configureTestingModule({
      providers: [
        provideRouter([]),
        provideHttpClient(),
        provideHttpClientTesting(),
        { provide: APP_CONFIG, useValue: { apiUrl: 'http://api.test', version: '0', commit: 'x' } },
      ],
    });
    const fixture = TestBed.createComponent(HomePageComponent);
    fixture.detectChanges();
    return { fixture, http: TestBed.inject(HttpTestingController), el: fixture.nativeElement as HTMLElement };
  }

  it('muestra la bienvenida aunque la API no responda, sin habitaciones destacadas', () => {
    const { fixture, http, el } = setup();
    http.expectOne('http://api.test/api/catalog/room-types').error(new ProgressEvent('error'));
    fixture.detectChanges();
    expect(el.textContent).toContain('Bienvenidos a Hotel Bahía');
    expect(el.querySelector('.featured')).toBeNull();
  });

  it('muestra hasta 3 habitaciones destacadas y abre el catálogo con la elegida', () => {
    const { fixture, http, el } = setup();
    http.expectOne('http://api.test/api/catalog/room-types').flush([
      room('a', 'Uno'), room('b', 'Dos'), room('c', 'Tres'), room('d', 'Cuatro'),
    ]);
    fixture.detectChanges();
    expect(el.querySelectorAll('.featured app-room-card').length).toBe(3);
    const navigate = spyOn(TestBed.inject(Router), 'navigate').and.resolveTo(true);
    el.querySelectorAll<HTMLButtonElement>('.featured app-room-card button')[1].click();
    expect(navigate).toHaveBeenCalledWith(['/catalog'], { queryParams: { type: 'b' } });
  });
});
