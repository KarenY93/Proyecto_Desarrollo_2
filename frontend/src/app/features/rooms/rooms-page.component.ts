import { HttpErrorResponse } from '@angular/common/http';
import { Component, OnInit, computed, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { forkJoin } from 'rxjs';
import { I18nService } from '../../core/i18n/i18n.service';
import { RoomTypeItem, formatCop } from '../catalog/catalog.models';
import { RoomsApiService } from './rooms-api.service';
import {
  CreateRoomPayload,
  CreateRoomTypePayload,
  ROOM_STATUSES,
  ROOM_STATUS_LABELS,
  RoomItem,
  RoomOperationalStatus,
} from './rooms.models';

export type RoomsSection = 'ROOMS' | 'TYPES';

@Component({
  selector: 'app-rooms-page',
  imports: [FormsModule],
  templateUrl: './rooms-page.component.html',
  styleUrl: './rooms-page.component.css',
})
export class RoomsPageComponent implements OnInit {
  private readonly api = inject(RoomsApiService);
  protected readonly i18n = inject(I18nService);

  protected readonly cop = formatCop;
  protected readonly statuses = ROOM_STATUSES;
  protected readonly statusLabels = ROOM_STATUS_LABELS;

  protected readonly section = signal<RoomsSection>('ROOMS');
  protected readonly rooms = signal<RoomItem[]>([]);
  protected readonly roomTypes = signal<RoomTypeItem[]>([]);

  // Filtros de habitaciones
  protected readonly statusFilter = signal<RoomOperationalStatus | ''>('');
  protected readonly typeFilter = signal('');
  protected readonly searchQuery = signal('');

  // Estado general
  protected readonly loading = signal(false);
  protected readonly saving = signal(false);
  protected readonly busyRoomId = signal<string | null>(null);
  protected readonly busyTypeId = signal<string | null>(null);
  protected readonly error = signal('');
  protected readonly notice = signal('');

  // Formulario de habitación (crear / editar)
  protected readonly roomFormOpen = signal(false);
  protected readonly editingRoomId = signal<string | null>(null);
  protected readonly roomNumber = signal('');
  protected readonly roomFloor = signal(1);
  protected readonly roomTypeId = signal('');
  protected readonly roomStatus = signal<RoomOperationalStatus>('DISPONIBLE');
  protected readonly confirmDeleteRoomId = signal<string | null>(null);

  // Formulario de tipo de habitación (crear / editar)
  protected readonly typeFormOpen = signal(false);
  protected readonly editingTypeId = signal<string | null>(null);
  protected readonly typeName = signal('');
  protected readonly typeDescription = signal('');
  protected readonly typeCapacity = signal(2);
  protected readonly typeBaseRate = signal(180000);
  protected readonly typeAmenities = signal('');
  protected readonly typeImageUrls = signal('');
  protected readonly confirmDeleteTypeId = signal<string | null>(null);

  protected readonly typesById = computed<Record<string, RoomTypeItem>>(() => {
    const map: Record<string, RoomTypeItem> = {};
    for (const type of this.roomTypes()) {
      map[type.id] = type;
    }
    return map;
  });

  protected readonly roomCountsByType = computed<Record<string, number>>(() => {
    const map: Record<string, number> = {};
    for (const room of this.rooms()) {
      map[room.roomTypeId] = (map[room.roomTypeId] ?? 0) + 1;
    }
    return map;
  });

  protected readonly kpis = computed(() => {
    const list = this.rooms();
    return {
      total: list.length,
      disponibles: list.filter((r) => r.status === 'DISPONIBLE').length,
      ocupadas: list.filter((r) => r.status === 'OCUPADA').length,
      enLimpieza: list.filter((r) => r.status === 'EN_LIMPIEZA').length,
      enMantenimiento: list.filter((r) => r.status === 'EN_MANTENIMIENTO').length,
    };
  });

  protected readonly filteredRooms = computed(() => {
    const status = this.statusFilter();
    const typeId = this.typeFilter();
    const query = this.searchQuery().trim().toLowerCase();

    return this.rooms()
      .filter((room) => !status || room.status === status)
      .filter((room) => !typeId || room.roomTypeId === typeId)
      .filter((room) => {
        if (!query) {
          return true;
        }
        const typeName = this.typesById()[room.roomTypeId]?.name.toLowerCase() ?? '';
        return (
          room.number.toLowerCase().includes(query) ||
          typeName.includes(query) ||
          String(room.floor) === query
        );
      });
  });

  ngOnInit(): void {
    this.loadData();
  }

  protected loadData(): void {
    this.loading.set(true);
    this.error.set('');
    forkJoin({
      rooms: this.api.listRooms(),
      roomTypes: this.api.listRoomTypes(),
    }).subscribe({
      next: ({ rooms, roomTypes }) => {
        this.rooms.set(rooms);
        this.roomTypes.set(roomTypes);
        this.loading.set(false);
      },
      error: (err) => {
        this.error.set(
          this.extractError(err, 'No se pudo cargar el inventario de habitaciones.'),
        );
        this.loading.set(false);
      },
    });
  }

  protected setSection(target: RoomsSection): void {
    this.section.set(target);
    this.clearFeedback();
  }

  protected typeNameFor(roomTypeId: string): string {
    return this.typesById()[roomTypeId]?.name ?? roomTypeId;
  }

  protected typeInfoFor(roomTypeId: string): RoomTypeItem | undefined {
    return this.typesById()[roomTypeId];
  }

  protected roomCountFor(roomTypeId: string): number {
    return this.roomCountsByType()[roomTypeId] ?? 0;
  }

  // ---------- CRUD Habitaciones ----------

  protected openCreateRoom(): void {
    this.clearFeedback();
    this.confirmDeleteRoomId.set(null);
    this.editingRoomId.set(null);
    this.roomNumber.set('');
    this.roomFloor.set(1);
    this.roomTypeId.set(this.roomTypes()[0]?.id ?? '');
    this.roomStatus.set('DISPONIBLE');
    this.roomFormOpen.set(true);
  }

  protected openEditRoom(room: RoomItem): void {
    this.clearFeedback();
    this.confirmDeleteRoomId.set(null);
    this.editingRoomId.set(room.id);
    this.roomNumber.set(room.number);
    this.roomFloor.set(room.floor);
    this.roomTypeId.set(room.roomTypeId);
    this.roomStatus.set(room.status);
    this.roomFormOpen.set(true);
  }

  protected closeRoomForm(): void {
    this.roomFormOpen.set(false);
    this.editingRoomId.set(null);
  }

  protected saveRoom(): void {
    const number = this.roomNumber().trim();
    const floor = Number(this.roomFloor());
    const roomTypeId = this.roomTypeId();
    const status = this.roomStatus();

    if (!number) {
      this.error.set('Ingresa el número de la habitación.');
      return;
    }
    if (!Number.isInteger(floor) || floor < 0) {
      this.error.set('El piso debe ser un número entero mayor o igual a 0.');
      return;
    }
    if (!roomTypeId) {
      this.error.set('Selecciona un tipo de habitación.');
      return;
    }

    const payload: CreateRoomPayload = { number, floor, roomTypeId, status };
    const editingId = this.editingRoomId();
    this.clearFeedback();
    this.saving.set(true);

    const req$ = editingId
      ? this.api.updateRoom(editingId, payload)
      : this.api.createRoom(payload);

    req$.subscribe({
      next: (saved) => {
        if (editingId) {
          this.rooms.update((list) =>
            list.map((r) => (r.id === saved.id ? saved : r)),
          );
          this.notice.set(`Habitación ${saved.number} actualizada.`);
        } else {
          this.rooms.update((list) => [...list, saved]);
          this.notice.set(`Habitación ${saved.number} creada.`);
        }
        this.saving.set(false);
        this.closeRoomForm();
      },
      error: (err) => {
        this.saving.set(false);
        this.error.set(
          this.extractError(err, 'No se pudo guardar la habitación.'),
        );
      },
    });
  }

  protected onQuickStatusChange(
    room: RoomItem,
    nextStatus: RoomOperationalStatus,
  ): void {
    if (nextStatus === room.status) {
      return;
    }
    this.clearFeedback();
    this.busyRoomId.set(room.id);
    this.api.changeRoomStatus(room.id, nextStatus).subscribe({
      next: (updated) => {
        this.rooms.update((list) =>
          list.map((r) => (r.id === updated.id ? updated : r)),
        );
        this.busyRoomId.set(null);
        this.notice.set(
          `Habitación ${updated.number} marcada como ${this.statusLabels[updated.status]}.`,
        );
      },
      error: (err) => {
        this.busyRoomId.set(null);
        this.error.set(
          this.extractError(err, 'No se pudo cambiar el estado de la habitación.'),
        );
      },
    });
  }

  protected askDeleteRoom(room: RoomItem): void {
    this.clearFeedback();
    this.confirmDeleteRoomId.set(room.id);
  }

  protected cancelDeleteRoom(): void {
    this.confirmDeleteRoomId.set(null);
  }

  protected confirmDeleteRoom(room: RoomItem): void {
    this.clearFeedback();
    this.busyRoomId.set(room.id);
    this.api.deleteRoom(room.id).subscribe({
      next: () => {
        this.rooms.update((list) => list.filter((r) => r.id !== room.id));
        this.confirmDeleteRoomId.set(null);
        this.busyRoomId.set(null);
        this.notice.set(`Habitación ${room.number} eliminada.`);
      },
      error: (err) => {
        this.busyRoomId.set(null);
        this.confirmDeleteRoomId.set(null);
        this.error.set(
          this.extractError(err, 'No se pudo eliminar la habitación.'),
        );
      },
    });
  }

  // ---------- CRUD Tipos de habitación ----------

  protected openCreateType(): void {
    this.clearFeedback();
    this.confirmDeleteTypeId.set(null);
    this.editingTypeId.set(null);
    this.typeName.set('');
    this.typeDescription.set('');
    this.typeCapacity.set(2);
    this.typeBaseRate.set(180000);
    this.typeAmenities.set('WiFi, Aire acondicionado');
    this.typeImageUrls.set('');
    this.typeFormOpen.set(true);
  }

  protected openEditType(type: RoomTypeItem): void {
    this.clearFeedback();
    this.confirmDeleteTypeId.set(null);
    this.editingTypeId.set(type.id);
    this.typeName.set(type.name);
    this.typeDescription.set(type.description);
    this.typeCapacity.set(type.capacity);
    this.typeBaseRate.set(type.baseRate);
    this.typeAmenities.set(type.amenities.join(', '));
    this.typeImageUrls.set((type.imageUrls ?? []).join(', '));
    this.typeFormOpen.set(true);
  }

  protected closeTypeForm(): void {
    this.typeFormOpen.set(false);
    this.editingTypeId.set(null);
  }

  protected saveRoomType(): void {
    const name = this.typeName().trim();
    const description = this.typeDescription().trim();
    const capacity = Number(this.typeCapacity());
    const baseRate = Number(this.typeBaseRate());
    const amenities = this.parseList(this.typeAmenities());
    const imageUrls = this.parseList(this.typeImageUrls());

    if (!name || !description) {
      this.error.set('Nombre y descripción son obligatorios.');
      return;
    }
    if (!Number.isInteger(capacity) || capacity < 1) {
      this.error.set('La capacidad debe ser un entero mayor o igual a 1.');
      return;
    }
    if (!Number.isFinite(baseRate) || baseRate <= 0) {
      this.error.set('La tarifa base debe ser mayor que 0.');
      return;
    }
    if (amenities.length === 0) {
      this.error.set('Agrega al menos una amenidad separada por comas.');
      return;
    }

    const payload: CreateRoomTypePayload = {
      name,
      description,
      capacity,
      baseRate,
      amenities,
      ...(imageUrls.length > 0 ? { imageUrls } : {}),
    };

    const editingId = this.editingTypeId();
    this.clearFeedback();
    this.saving.set(true);

    const req$ = editingId
      ? this.api.updateRoomType(editingId, payload)
      : this.api.createRoomType(payload);

    req$.subscribe({
      next: (saved) => {
        if (editingId) {
          this.roomTypes.update((list) =>
            list.map((t) => (t.id === saved.id ? saved : t)),
          );
          this.notice.set(`Tipo "${saved.name}" actualizado.`);
        } else {
          this.roomTypes.update((list) => [...list, saved]);
          this.notice.set(`Tipo "${saved.name}" creado.`);
        }
        this.saving.set(false);
        this.closeTypeForm();
      },
      error: (err) => {
        this.saving.set(false);
        this.error.set(
          this.extractError(err, 'No se pudo guardar el tipo de habitación.'),
        );
      },
    });
  }

  protected askDeleteType(type: RoomTypeItem): void {
    this.clearFeedback();
    this.confirmDeleteTypeId.set(type.id);
  }

  protected cancelDeleteType(): void {
    this.confirmDeleteTypeId.set(null);
  }

  protected confirmDeleteType(type: RoomTypeItem): void {
    this.clearFeedback();
    this.busyTypeId.set(type.id);
    this.api.deleteRoomType(type.id).subscribe({
      next: () => {
        this.roomTypes.update((list) => list.filter((t) => t.id !== type.id));
        this.confirmDeleteTypeId.set(null);
        this.busyTypeId.set(null);
        this.notice.set(`Tipo "${type.name}" eliminado.`);
      },
      error: (err) => {
        this.busyTypeId.set(null);
        this.confirmDeleteTypeId.set(null);
        this.error.set(
          this.extractError(err, 'No se pudo eliminar el tipo de habitación.'),
        );
      },
    });
  }

  private parseList(raw: string): string[] {
    return raw
      .split(',')
      .map((s) => s.trim())
      .filter((s) => s.length > 0);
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
