export type RoomOperationalStatus =
  | 'DISPONIBLE'
  | 'OCUPADA'
  | 'EN_LIMPIEZA'
  | 'EN_MANTENIMIENTO';

export const ROOM_STATUSES: readonly RoomOperationalStatus[] = [
  'DISPONIBLE',
  'OCUPADA',
  'EN_LIMPIEZA',
  'EN_MANTENIMIENTO',
];

export const ROOM_STATUS_LABELS: Record<RoomOperationalStatus, string> = {
  DISPONIBLE: 'Disponible',
  OCUPADA: 'Ocupada',
  EN_LIMPIEZA: 'En limpieza',
  EN_MANTENIMIENTO: 'En mantenimiento',
};

export interface RoomItem {
  id: string;
  number: string;
  floor: number;
  roomTypeId: string;
  status: RoomOperationalStatus;
}

export interface CreateRoomPayload {
  number: string;
  floor: number;
  roomTypeId: string;
  status: RoomOperationalStatus;
}

export type UpdateRoomPayload = Partial<CreateRoomPayload>;

export interface CreateRoomTypePayload {
  name: string;
  description: string;
  capacity: number;
  baseRate: number;
  amenities: string[];
  imageUrls?: string[];
}

export type UpdateRoomTypePayload = Partial<CreateRoomTypePayload>;
