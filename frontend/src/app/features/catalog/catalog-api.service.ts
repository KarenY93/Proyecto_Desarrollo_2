import { HttpClient, HttpParams } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Observable } from 'rxjs';
import { APP_CONFIG } from '../../core/app-config';
import { CatalogFilters, RoomTypeItem } from './catalog.models';

@Injectable({ providedIn: 'root' })
export class CatalogApiService {
  private readonly http = inject(HttpClient);
  private readonly baseUrl = `${inject(APP_CONFIG).apiUrl}/api/catalog`;

  list(filters?: Partial<CatalogFilters>): Observable<RoomTypeItem[]> {
    let params = new HttpParams();
    const set = (key: string, value: string | number | null | undefined) => {
      if (value !== null && value !== undefined && value !== '') {
        params = params.set(key, String(value));
      }
    };
    set('checkIn', filters?.checkIn);
    set('checkOut', filters?.checkOut);
    set('guests', filters?.guests);
    set('roomTypeId', filters?.roomTypeId);
    set('minPrice', filters?.minPrice);
    set('maxPrice', filters?.maxPrice);
    return this.http.get<RoomTypeItem[]>(`${this.baseUrl}/room-types`, {
      params,
    });
  }
}
