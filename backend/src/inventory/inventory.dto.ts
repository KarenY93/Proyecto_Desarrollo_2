import { BadRequestException } from '@nestjs/common';
import type { RoomOperationalStatus } from '../common/hotel.types.js';

export const ROOM_STATUSES: readonly RoomOperationalStatus[] = [
  'DISPONIBLE',
  'OCUPADA',
  'EN_LIMPIEZA',
  'EN_MANTENIMIENTO',
];

export interface CreateRoomTypeDto {
  name: string;
  description: string;
  capacity: number;
  baseRate: number;
  amenities: string[];
  imageUrls?: string[];
}

export type UpdateRoomTypeDto = Partial<CreateRoomTypeDto>;

export interface CreateRoomDto {
  number: string;
  floor: number;
  roomTypeId: string;
  status: RoomOperationalStatus;
}

export type UpdateRoomDto = Partial<CreateRoomDto>;

function bad(message: string): BadRequestException {
  return new BadRequestException(message);
}

function asRecord(body: unknown): Record<string, unknown> {
  if (typeof body !== 'object' || body === null || Array.isArray(body)) {
    throw bad('El cuerpo de la solicitud debe ser un objeto JSON.');
  }
  return body as Record<string, unknown>;
}

function readText(
  obj: Record<string, unknown>,
  key: string,
  required: boolean,
): string | undefined {
  const value = obj[key];
  if (value === undefined) {
    if (required) throw bad(`El campo "${key}" es obligatorio.`);
    return undefined;
  }
  if (typeof value !== 'string' || value.trim() === '') {
    throw bad(`El campo "${key}" debe ser un texto no vacío.`);
  }
  return value.trim();
}

function readInteger(
  obj: Record<string, unknown>,
  key: string,
  required: boolean,
  min: number,
): number | undefined {
  const value = obj[key];
  if (value === undefined) {
    if (required) throw bad(`El campo "${key}" es obligatorio.`);
    return undefined;
  }
  if (typeof value !== 'number' || !Number.isInteger(value) || value < min) {
    throw bad(`El campo "${key}" debe ser un entero mayor o igual a ${min}.`);
  }
  return value;
}

function readAmount(
  obj: Record<string, unknown>,
  key: string,
  required: boolean,
): number | undefined {
  const value = obj[key];
  if (value === undefined) {
    if (required) throw bad(`El campo "${key}" es obligatorio.`);
    return undefined;
  }
  if (typeof value !== 'number' || !Number.isFinite(value) || value <= 0) {
    throw bad(`El campo "${key}" debe ser un número mayor que 0.`);
  }
  return value;
}

function readStringList(
  obj: Record<string, unknown>,
  key: string,
  required: boolean,
): string[] | undefined {
  const value = obj[key];
  if (value === undefined) {
    if (required) throw bad(`El campo "${key}" es obligatorio.`);
    return undefined;
  }
  if (
    !Array.isArray(value) ||
    value.some((item) => typeof item !== 'string' || item.trim() === '')
  ) {
    throw bad(`El campo "${key}" debe ser una lista de textos no vacíos.`);
  }
  return (value as string[]).map((item) => item.trim());
}

export function parseRoomStatus(value: unknown): RoomOperationalStatus {
  if (
    typeof value !== 'string' ||
    !ROOM_STATUSES.includes(value as RoomOperationalStatus)
  ) {
    throw bad(`El estado debe ser uno de: ${ROOM_STATUSES.join(', ')}.`);
  }
  return value as RoomOperationalStatus;
}

function dropUndefined<T extends object>(obj: T): T {
  return Object.fromEntries(
    Object.entries(obj).filter(([, v]) => v !== undefined),
  ) as T;
}

function requireAtLeastOneField<T extends object>(patch: T): T {
  if (Object.keys(patch).length === 0) {
    throw bad('Debe enviar al menos un campo para actualizar.');
  }
  return patch;
}

export function parseCreateRoomType(body: unknown): CreateRoomTypeDto {
  const obj = asRecord(body);
  return {
    name: readText(obj, 'name', true) as string,
    description: readText(obj, 'description', true) as string,
    capacity: readInteger(obj, 'capacity', true, 1) as number,
    baseRate: readAmount(obj, 'baseRate', true) as number,
    amenities: readStringList(obj, 'amenities', true) as string[],
    imageUrls: readStringList(obj, 'imageUrls', false),
  };
}

export function parseUpdateRoomType(body: unknown): UpdateRoomTypeDto {
  const obj = asRecord(body);
  return requireAtLeastOneField(
    dropUndefined({
      name: readText(obj, 'name', false),
      description: readText(obj, 'description', false),
      capacity: readInteger(obj, 'capacity', false, 1),
      baseRate: readAmount(obj, 'baseRate', false),
      amenities: readStringList(obj, 'amenities', false),
      imageUrls: readStringList(obj, 'imageUrls', false),
    }),
  );
}

export function parseCreateRoom(body: unknown): CreateRoomDto {
  const obj = asRecord(body);
  return {
    number: readText(obj, 'number', true) as string,
    floor: readInteger(obj, 'floor', true, 0) as number,
    roomTypeId: readText(obj, 'roomTypeId', true) as string,
    status:
      obj['status'] === undefined
        ? 'DISPONIBLE'
        : parseRoomStatus(obj['status']),
  };
}

export function parseUpdateRoom(body: unknown): UpdateRoomDto {
  const obj = asRecord(body);
  return requireAtLeastOneField(
    dropUndefined({
      number: readText(obj, 'number', false),
      floor: readInteger(obj, 'floor', false, 0),
      roomTypeId: readText(obj, 'roomTypeId', false),
      status:
        obj['status'] === undefined ? undefined : parseRoomStatus(obj['status']),
    }),
  );
}