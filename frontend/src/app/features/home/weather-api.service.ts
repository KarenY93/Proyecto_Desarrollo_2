import { HttpClient } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Observable, map } from 'rxjs';

interface OpenMeteoResponse {
  current?: {
    temperature_2m: number;
    relative_humidity_2m: number;
    wind_speed_10m: number;
    weather_code: number;
  };
  daily?: {
    time: string[];
    temperature_2m_max: number[];
    temperature_2m_min: number[];
    weather_code: number[];
  };
}

export interface DailyForecastItem {
  date: string;
  minTemp: number;
  maxTemp: number;
  condition: string;
}

export interface CoastalWeather {
  temperature: number;
  humidity: number;
  windSpeed: number;
  condition: string;
  forecast: DailyForecastItem[];
}

export function describeWeatherCode(code: number): string {
  if (code === 0) return 'Despejado';
  if (code <= 3) return 'Parcialmente nublado';
  if (code <= 48) return 'Bruma costera';
  if (code <= 67) return 'Lluvia';
  if (code <= 82) return 'Chubascos';
  return 'Tormenta eléctrica';
}

const OPEN_METEO_URL =
  'https://api.open-meteo.com/v1/forecast?latitude=3.8801&longitude=-77.0312&current=temperature_2m,relative_humidity_2m,wind_speed_10m,weather_code&daily=temperature_2m_max,temperature_2m_min,weather_code&forecast_days=3&timezone=America%2FBogota';

/** Integración con la API pública externa Open-Meteo para el clima en tiempo real de la bahía. */
@Injectable({ providedIn: 'root' })
export class WeatherApiService {
  private readonly http = inject(HttpClient);

  getCoastalWeather(): Observable<CoastalWeather> {
    return this.http.get<OpenMeteoResponse>(OPEN_METEO_URL).pipe(
      map((res) => {
        const current = res.current;
        const daily = res.daily;
        const forecast: DailyForecastItem[] = (daily?.time ?? []).map(
          (date, index) => ({
            date,
            minTemp: Math.round(daily?.temperature_2m_min[index] ?? 22),
            maxTemp: Math.round(daily?.temperature_2m_max[index] ?? 30),
            condition: describeWeatherCode(daily?.weather_code[index] ?? 0),
          }),
        );
        return {
          temperature: Math.round(current?.temperature_2m ?? 27),
          humidity: Math.round(current?.relative_humidity_2m ?? 75),
          windSpeed: Math.round(current?.wind_speed_10m ?? 12),
          condition: describeWeatherCode(current?.weather_code ?? 0),
          forecast,
        };
      }),
    );
  }
}
