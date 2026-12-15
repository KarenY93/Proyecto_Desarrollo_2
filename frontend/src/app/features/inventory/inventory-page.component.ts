import { HttpErrorResponse } from '@angular/common/http';
import { Component, OnInit, computed, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { forkJoin } from 'rxjs';
import { PushNotificationsService } from '../../core/notifications/push-notifications.service';
import { I18nService } from '../../core/i18n/i18n.service';
import type { Reservation } from '../booking/booking.models';
import { formatCop } from '../catalog/catalog.models';
import { InventoryApiService } from './inventory-api.service';
import {
  InventoryRoom,
  LowStockAlert,
  ReservationCharges,
  RoomSupplies,
  SUPPLY_CATEGORY_LABELS,
  StockLine,
  SupplyItem,
} from './inventory.models';

export type InventoryTab = 'ROOM' | 'ALERTS' | 'ITEMS';

@Component({
  selector: 'app-inventory-page',
  imports: [FormsModule],
  templateUrl: './inventory-page.component.html',
  styleUrl: './inventory-page.component.css',
})
export class InventoryPageComponent implements OnInit {
  private readonly api = inject(InventoryApiService);
  private readonly push = inject(PushNotificationsService);
  protected readonly i18n = inject(I18nService);

  protected readonly cop = formatCop;
  protected readonly categoryLabels = SUPPLY_CATEGORY_LABELS;

  protected readonly tab = signal<InventoryTab>('ROOM');
  protected readonly rooms = signal<InventoryRoom[]>([]);
  protected readonly items = signal<SupplyItem[]>([]);
  protected readonly alerts = signal<LowStockAlert[]>([]);
  protected readonly activeReservations = signal<Reservation[]>([]);

  protected readonly selectedRoomId = signal('');
  protected readonly roomSupplies = signal<RoomSupplies | null>(null);
  protected readonly charges = signal<ReservationCharges | null>(null);

  // Formulario consumo minibar
  protected readonly consumeItemId = signal('');
  protected readonly consumeQty = signal(1);

  // Edición de artículo en catálogo
  protected readonly editingItemId = signal<string | null>(null);
  protected readonly editMinStock = signal(0);
  protected readonly editUnitPrice = signal(0);

  // Estados de carga y feedback
  protected readonly loading = signal(false);
  protected readonly loadingRoom = signal(false);
  protected readonly busyKey = signal<string | null>(null);
  protected readonly error = signal('');
  protected readonly notice = signal('');

  protected readonly activeReservationForRoom = computed<Reservation | null>(() => {
    const roomId = this.selectedRoomId();
    if (!roomId) {
      return null;
    }
    return this.activeReservations().find((r) => r.roomId === roomId) ?? null;
  });

  protected readonly minibarLines = computed<StockLine[]>(() => {
    const supplies = this.roomSupplies();
    if (!supplies) {
      return [];
    }
    return supplies.lines.filter((l) => l.category === 'MINIBAR');
  });

  ngOnInit(): void {
    this.loadOverview();
  }

  protected loadOverview(): void {
    this.loading.set(true);
    this.error.set('');
    forkJoin({
      rooms: this.api.listRooms(),
      items: this.api.listItems(),
      alerts: this.api.listAlerts(),
      activeReservations: this.api.listActiveReservations(),
    }).subscribe({
      next: ({ rooms, items, alerts, activeReservations }) => {
        this.rooms.set(rooms);
        this.items.set(items);
        this.alerts.set(alerts);
        this.activeReservations.set(activeReservations);
        this.loading.set(false);

        const current = this.selectedRoomId();
        const targetRoomId =
          rooms.some((r) => r.id === current) ? current : (rooms[0]?.id ?? '');
        if (targetRoomId) {
          this.selectRoom(targetRoomId);
        } else {
          this.roomSupplies.set(null);
          this.charges.set(null);
        }
      },
      error: (err) => {
        this.error.set(
          this.extractError(err, 'No se pudo cargar la dotación del hotel.'),
        );
        this.loading.set(false);
      },
    });
  }

  protected setTab(target: InventoryTab): void {
    this.tab.set(target);
    this.clearFeedback();
  }

  protected roomOptionLabel(room: InventoryRoom): string {
    const active = this.activeReservations().find((r) => r.roomId === room.id);
    return active
      ? `Hab. ${room.number} (En curso · ${active.code})`
      : `Hab. ${room.number} (Piso ${room.floor})`;
  }

  protected selectRoom(roomId: string): void {
    this.selectedRoomId.set(roomId);
    this.loadingRoom.set(true);
    this.charges.set(null);
    this.api.getRoomSupplies(roomId).subscribe({
      next: (supplies) => {
        this.roomSupplies.set(supplies);
        const firstMinibar = supplies.lines.find((l) => l.category === 'MINIBAR');
        this.consumeItemId.set(firstMinibar?.itemId ?? '');
        this.consumeQty.set(1);
        this.loadingRoom.set(false);
        this.loadChargesForSelectedRoom();
      },
      error: (err) => {
        this.error.set(
          this.extractError(err, 'No se pudieron cargar las existencias de la habitación.'),
        );
        this.loadingRoom.set(false);
      },
    });
  }

  protected goToRoom(roomId: string): void {
    this.tab.set('ROOM');
    this.clearFeedback();
    this.selectRoom(roomId);
  }

  protected restockItem(roomId: string, itemId: string, quantity: number): void {
    if (!Number.isInteger(quantity) || quantity < 1) {
      this.error.set('La cantidad a reponer debe ser al menos 1.');
      return;
    }
    this.clearFeedback();
    const key = `restock:${roomId}:${itemId}`;
    this.busyKey.set(key);

    this.api.restock(roomId, itemId, quantity).subscribe({
      next: (updatedLine) => {
        if (this.roomSupplies()?.roomId === roomId) {
          this.roomSupplies.update((current) => {
            if (!current) {
              return null;
            }
            const lines = current.lines.map((l) =>
              l.itemId === updatedLine.itemId ? updatedLine : l,
            );
            return {
              ...current,
              lines,
              lowStockCount: lines.filter((l) => l.lowStock).length,
            };
          });
        }
        this.busyKey.set(null);
        this.notice.set(
          `Se repusieron ${quantity} unidad(es) de ${updatedLine.name}. Stock actual: ${updatedLine.quantity}.`,
        );
        this.refreshAlerts();
      },
      error: (err) => {
        this.busyKey.set(null);
        this.error.set(
          this.extractError(err, 'No se pudo registrar la reposición.'),
        );
      },
    });
  }

  protected submitConsumption(): void {
    const roomId = this.selectedRoomId();
    const reservation = this.activeReservationForRoom();
    const itemId = this.consumeItemId();
    const quantity = Number(this.consumeQty());

    if (!roomId || !reservation) {
      this.error.set(
        'Solo se pueden cargar consumos a una habitación con estadía en curso.',
      );
      return;
    }
    if (!itemId) {
      this.error.set('Selecciona un artículo del minibar.');
      return;
    }
    if (!Number.isInteger(quantity) || quantity < 1) {
      this.error.set('La cantidad debe ser un entero mayor o igual a 1.');
      return;
    }

    this.clearFeedback();
    this.busyKey.set('consume');

    this.api
      .registerMinibarConsumption(roomId, {
        itemId,
        reservationId: reservation.id,
        quantity,
      })
      .subscribe({
        next: (result) => {
          this.roomSupplies.update((current) => {
            if (!current) {
              return null;
            }
            const lines = current.lines.map((l) =>
              l.itemId === result.consumption.itemId
                ? { ...l, quantity: result.remaining, lowStock: result.lowStock }
                : l,
            );
            return {
              ...current,
              lines,
              lowStockCount: lines.filter((l) => l.lowStock).length,
            };
          });
          this.consumeQty.set(1);
          this.busyKey.set(null);
          const lowNote = result.lowStock
            ? ' Alerta: existencias bajas.'
            : '';
          this.notice.set(
            `Consumo cargado a ${reservation.code}: ${result.consumption.quantity} × ${result.consumption.itemName} (${this.cop(result.consumption.total)}).${lowNote}`,
          );
          if (result.lowStock) {
            void this.push.notify(
              'Alerta de stock bajo',
              `${result.consumption.itemName} quedó con ${result.remaining} unidad(es) en la habitación seleccionada.`,
              'warn',
              `low-stock-${result.consumption.itemId}`,
            );
          }
          this.loadChargesForSelectedRoom();
          this.refreshAlerts();
        },
        error: (err) => {
          this.busyKey.set(null);
          this.error.set(
            this.extractError(err, 'No se pudo registrar el consumo del minibar.'),
          );
        },
      });
  }

  protected startEditItem(item: SupplyItem): void {
    this.clearFeedback();
    this.editingItemId.set(item.id);
    this.editMinStock.set(item.minStock);
    this.editUnitPrice.set(item.unitPrice);
  }

  protected cancelEditItem(): void {
    this.editingItemId.set(null);
  }

  protected saveItem(item: SupplyItem): void {
    const minStock = Number(this.editMinStock());
    const unitPrice = Number(this.editUnitPrice());
    if (!Number.isInteger(minStock) || minStock < 0) {
      this.error.set('El stock mínimo debe ser un entero mayor o igual a 0.');
      return;
    }
    if (!Number.isFinite(unitPrice) || unitPrice < 0) {
      this.error.set('El precio unitario debe ser mayor o igual a 0.');
      return;
    }

    this.clearFeedback();
    this.busyKey.set(`item:${item.id}`);
    this.api.updateItem(item.id, { minStock, unitPrice }).subscribe({
      next: (updated) => {
        this.items.update((list) =>
          list.map((i) => (i.id === updated.id ? updated : i)),
        );
        this.editingItemId.set(null);
        this.busyKey.set(null);
        this.notice.set(`Artículo "${updated.name}" actualizado.`);
        this.refreshAlerts();
        if (this.selectedRoomId()) {
          this.selectRoom(this.selectedRoomId());
        }
      },
      error: (err) => {
        this.busyKey.set(null);
        this.error.set(
          this.extractError(err, 'No se pudo actualizar el artículo.'),
        );
      },
    });
  }

  private loadChargesForSelectedRoom(): void {
    const active = this.activeReservationForRoom();
    if (!active) {
      this.charges.set(null);
      return;
    }
    this.api.getReservationCharges(active.id).subscribe({
      next: (charges) => this.charges.set(charges),
      error: () => this.charges.set(null),
    });
  }

  private refreshAlerts(): void {
    this.api.listAlerts().subscribe({
      next: (alerts) => this.alerts.set(alerts),
    });
  }

  private clearFeedback(): void {
    this.error.set('');
    this.notice.set('');
  }

  private extractError(err: unknown, fallback: string): string {
    if (err instanceof HttpErrorResponse) {
      const msg = (err.error as { message?: string | string[] } | null)?.message;
      if (Array.isArray(msg) && msg.length > 0) {
        return msg.join(' ');
      }
      if (typeof msg === 'string' && msg.trim()) {
        return msg;
      }
    }
    return fallback;
  }
}
