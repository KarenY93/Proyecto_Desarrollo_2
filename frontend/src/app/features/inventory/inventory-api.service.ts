import { HttpClient, HttpParams } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Observable } from 'rxjs';
import { APP_CONFIG } from '../../core/app-config';
import type { Reservation } from '../booking/booking.models';
import type {
  InventoryRoom,
  LowStockAlert,
  MinibarConsumptionResult,
  ReservationCharges,
  RoomSupplies,
  StockLine,
  SupplyItem,
  UpdateSupplyItemPayload,
} from './inventory.models';

/** Dotación por habitación, consumos del minibar y alertas de stock bajo (RF-05). */
@Injectable({ providedIn: 'root' })
export class InventoryApiService {
  private readonly http = inject(HttpClient);
  private readonly apiUrl = inject(APP_CONFIG).apiUrl;
  private readonly suppliesBase = `${this.apiUrl}/api/supplies`;

  listItems(): Observable<SupplyItem[]> {
    return this.http.get<SupplyItem[]>(`${this.suppliesBase}/items`);
  }

  updateItem(
    itemId: string,
    payload: UpdateSupplyItemPayload,
  ): Observable<SupplyItem> {
    return this.http.patch<SupplyItem>(
      `${this.suppliesBase}/items/${encodeURIComponent(itemId)}`,
      payload,
    );
  }

  listAlerts(): Observable<LowStockAlert[]> {
    return this.http.get<LowStockAlert[]>(`${this.suppliesBase}/alerts`);
  }

  getRoomSupplies(roomId: string): Observable<RoomSupplies> {
    return this.http.get<RoomSupplies>(
      `${this.suppliesBase}/rooms/${encodeURIComponent(roomId)}`,
    );
  }

  restock(
    roomId: string,
    itemId: string,
    quantity: number,
  ): Observable<StockLine> {
    return this.http.post<StockLine>(
      `${this.suppliesBase}/rooms/${encodeURIComponent(roomId)}/restock`,
      { itemId, quantity },
    );
  }

  registerMinibarConsumption(
    roomId: string,
    payload: { itemId: string; reservationId: string; quantity: number },
  ): Observable<MinibarConsumptionResult> {
    return this.http.post<MinibarConsumptionResult>(
      `${this.suppliesBase}/rooms/${encodeURIComponent(roomId)}/minibar-consumption`,
      payload,
    );
  }

  getReservationCharges(reservationId: string): Observable<ReservationCharges> {
    return this.http.get<ReservationCharges>(
      `${this.suppliesBase}/reservations/${encodeURIComponent(reservationId)}/consumptions`,
    );
  }

  listRooms(): Observable<InventoryRoom[]> {
    return this.http.get<InventoryRoom[]>(`${this.apiUrl}/api/inventory/rooms`);
  }

  listActiveReservations(): Observable<Reservation[]> {
    const params = new HttpParams().set('status', 'EN_CURSO');
    return this.http.get<Reservation[]>(`${this.apiUrl}/api/reservations`, {
      params,
    });
  }
}
