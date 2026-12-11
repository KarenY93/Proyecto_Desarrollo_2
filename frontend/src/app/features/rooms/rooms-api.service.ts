import { HttpClient, HttpParams } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Observable } from 'rxjs';
import { APP_CONFIG } from '../../core/app-config';
import type { RoomTypeItem } from '../catalog/catalog.models';
import type {
  CreateRoomPayload,
  CreateRoomTypePayload,
  RoomItem,
  RoomOperationalStatus,
  UpdateRoomPayload,
  UpdateRoomTypePayload,
} from './rooms.models';

/** CRUD de tipos de habitación y habitaciones (RF-04). */
@Injectable({ providedIn: 'root' })
export class RoomsApiService {
  private readonly http = inject(HttpClient);
  private readonly base = `${inject(APP_CONFIG).apiUrl}/api/inventory`;

  listRoomTypes(): Observable<RoomTypeItem[]> {
    return this.http.get<RoomTypeItem[]>(`${this.base}/room-types`);
  }

  createRoomType(payload: CreateRoomTypePayload): Observable<RoomTypeItem> {
    return this.http.post<RoomTypeItem>(`${this.base}/room-types`, payload);
  }

  updateRoomType(
    id: string,
    payload: UpdateRoomTypePayload,
  ): Observable<RoomTypeItem> {
    return this.http.patch<RoomTypeItem>(
      `${this.base}/room-types/${encodeURIComponent(id)}`,
      payload,
    );
  }

  deleteRoomType(id: string): Observable<void> {
    return this.http.delete<void>(
      `${this.base}/room-types/${encodeURIComponent(id)}`,
    );
  }

  listRooms(filters?: {
    status?: RoomOperationalStatus | '';
    roomTypeId?: string;
  }): Observable<RoomItem[]> {
    let params = new HttpParams();
    if (filters?.status) {
      params = params.set('status', filters.status);
    }
    if (filters?.roomTypeId) {
      params = params.set('roomTypeId', filters.roomTypeId);
    }
    return this.http.get<RoomItem[]>(`${this.base}/rooms`, { params });
  }

  createRoom(payload: CreateRoomPayload): Observable<RoomItem> {
    return this.http.post<RoomItem>(`${this.base}/rooms`, payload);
  }

  updateRoom(id: string, payload: UpdateRoomPayload): Observable<RoomItem> {
    return this.http.patch<RoomItem>(
      `${this.base}/rooms/${encodeURIComponent(id)}`,
      payload,
    );
  }

  changeRoomStatus(
    id: string,
    status: RoomOperationalStatus,
  ): Observable<RoomItem> {
    return this.http.patch<RoomItem>(
      `${this.base}/rooms/${encodeURIComponent(id)}/status`,
      { status },
    );
  }

  deleteRoom(id: string): Observable<void> {
    return this.http.delete<void>(
      `${this.base}/rooms/${encodeURIComponent(id)}`,
    );
  }
}
