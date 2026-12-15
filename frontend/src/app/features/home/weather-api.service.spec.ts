import { provideHttpClient } from '@angular/common/http';
import {
  HttpTestingController,
  provideHttpClientTesting,
} from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import {
  WeatherApiService,
  describeWeatherCode,
} from './weather-api.service';

describe('WeatherApiService', () => {
  let service: WeatherApiService;
  let http: HttpTestingController;

  beforeEach(() => {
    TestBed.configureTestingModule({
      providers: [provideHttpClient(), provideHttpClientTesting()],
    });
    service = TestBed.inject(WeatherApiService);
    http = TestBed.inject(HttpTestingController);
  });

  afterEach(() => http.verify());

  it('maps Open-Meteo response into coastal weather summary', () => {
    let result: unknown;
    service.getCoastalWeather().subscribe((data) => (result = data));

    const req = http.expectOne((r) =>
      r.url.startsWith('https://api.open-meteo.com/v1/forecast'),
    );
    req.flush({
      current: {
        temperature_2m: 28.4,
        relative_humidity_2m: 78,
        wind_speed_10m: 14.2,
        weather_code: 2,
      },
      daily: {
        time: ['2026-12-14', '2026-12-15'],
        temperature_2m_min: [23.1, 22.8],
        temperature_2m_max: [30.2, 29.6],
        weather_code: [0, 61],
      },
    });

    expect(result).toEqual({
      temperature: 28,
      humidity: 78,
      windSpeed: 14,
      condition: 'Parcialmente nublado',
      forecast: [
        { date: '2026-12-14', minTemp: 23, maxTemp: 30, condition: 'Despejado' },
        { date: '2026-12-15', minTemp: 23, maxTemp: 30, condition: 'Lluvia' },
      ],
    });
  });

  it('describes WMO weather codes cleanly', () => {
    expect(describeWeatherCode(0)).toBe('Despejado');
    expect(describeWeatherCode(61)).toBe('Lluvia');
    expect(describeWeatherCode(95)).toBe('Tormenta eléctrica');
  });
});
