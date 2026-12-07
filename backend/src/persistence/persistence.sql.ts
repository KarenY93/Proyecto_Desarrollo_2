import type { Reservation, Room, RoomType } from '../common/hotel.types.js';
import type {
  MinibarConsumption,
  SupplyItem,
} from '../supplies/supplies.types.js';
import type { SqlStatement } from './persistence.service.js';

export type Row = Record<string, unknown>;

export interface HotelSnapshot {
  roomTypes: RoomType[];
  rooms: Room[];
  reservations: Reservation[];
}

export interface SuppliesSnapshot {
  items: SupplyItem[];
  stock: Map<string, Map<string, number>>;
  consumptions: MinibarConsumption[];
}

// ---------- Lecturas (los nombres de columna son los de las migraciones) ----------

export const SELECT_ROOM_TYPES = `SELECT id, name, description, capacity, base_rate, amenities, image_urls
FROM room_types ORDER BY base_rate, name`;

export const SELECT_ROOMS = `SELECT id, number, floor, room_type_id, status
FROM rooms ORDER BY number`;

export const SELECT_RESERVATIONS = `SELECT id, code, room_id, guest_name, guest_email, guests,
  to_char(check_in, 'YYYY-MM-DD') AS check_in,
  to_char(check_out, 'YYYY-MM-DD') AS check_out,
  nights, base_rate, high_season_surcharge, total_amount, status,
  cancellation_fee, created_at, cancelled_at
FROM reservations ORDER BY created_at, id`;

export const SELECT_SUPPLY_ITEMS = `SELECT id, name, category, unit_price, min_stock, default_stock
FROM supply_items
ORDER BY CASE category WHEN 'TOALLA' THEN 0 WHEN 'KIT' THEN 1 ELSE 2 END, unit_price, id`;

export const SELECT_ROOM_STOCK = `SELECT room_id, item_id, quantity FROM room_stock`;

export const SELECT_CONSUMPTIONS = `SELECT id, reservation_id, room_id, item_id, item_name, quantity,
  unit_price, total, created_at
FROM minibar_consumptions ORDER BY created_at, id`;

// ---------- Conversión de filas ----------

const text = (row: Row, key: string): string => String(row[key]);
const int = (row: Row, key: string): number => Number(row[key]);
const iso = (value: unknown): string =>
  value instanceof Date ? value.toISOString() : String(value);

export function toRoomType(row: Row): RoomType {
  return {
    id: text(row, 'id'),
    name: text(row, 'name'),
    description: text(row, 'description'),
    capacity: int(row, 'capacity'),
    baseRate: int(row, 'base_rate'),
    amenities: row['amenities'] as string[],
    imageUrls: row['image_urls'] as string[],
  };
}

export function toRoom(row: Row): Room {
  return {
    id: text(row, 'id'),
    number: text(row, 'number'),
    floor: int(row, 'floor'),
    roomTypeId: text(row, 'room_type_id'),
    status: text(row, 'status') as Room['status'],
  };
}

export function toReservation(row: Row): Reservation {
  return {
    id: text(row, 'id'),
    code: text(row, 'code'),
    roomId: text(row, 'room_id'),
    guestName: text(row, 'guest_name'),
    guestEmail: text(row, 'guest_email'),
    guests: int(row, 'guests'),
    checkIn: text(row, 'check_in'),
    checkOut: text(row, 'check_out'),
    nights: int(row, 'nights'),
    baseRate: int(row, 'base_rate'),
    highSeasonSurcharge: int(row, 'high_season_surcharge'),
    totalAmount: int(row, 'total_amount'),
    status: text(row, 'status') as Reservation['status'],
    cancellationFee: int(row, 'cancellation_fee'),
    createdAt: iso(row['created_at']),
    ...(row['cancelled_at'] ? { cancelledAt: iso(row['cancelled_at']) } : {}),
  };
}

export function toSupplyItem(row: Row): SupplyItem {
  return {
    id: text(row, 'id'),
    name: text(row, 'name'),
    category: text(row, 'category') as SupplyItem['category'],
    unitPrice: int(row, 'unit_price'),
    minStock: int(row, 'min_stock'),
    defaultStock: int(row, 'default_stock'),
  };
}

export function toConsumption(row: Row): MinibarConsumption {
  return {
    id: text(row, 'id'),
    reservationId: text(row, 'reservation_id'),
    roomId: text(row, 'room_id'),
    itemId: text(row, 'item_id'),
    itemName: text(row, 'item_name'),
    quantity: int(row, 'quantity'),
    unitPrice: int(row, 'unit_price'),
    total: int(row, 'total'),
    createdAt: iso(row['created_at']),
  };
}

// ---------- Escrituras ----------

export function upsertRoomType(roomType: RoomType): SqlStatement {
  return {
    text: `INSERT INTO room_types (id, name, description, capacity, base_rate, amenities, image_urls)
VALUES ($1, $2, $3, $4, $5, $6, $7)
ON CONFLICT (id) DO UPDATE SET
  name = EXCLUDED.name, description = EXCLUDED.description,
  capacity = EXCLUDED.capacity, base_rate = EXCLUDED.base_rate,
  amenities = EXCLUDED.amenities, image_urls = EXCLUDED.image_urls`,
    values: [
      roomType.id,
      roomType.name,
      roomType.description,
      roomType.capacity,
      roomType.baseRate,
      roomType.amenities,
      roomType.imageUrls ?? [],
    ],
  };
}

export function deleteRoomType(id: string): SqlStatement {
  return { text: 'DELETE FROM room_types WHERE id = $1', values: [id] };
}

export function upsertRoom(room: Room): SqlStatement {
  return {
    text: `INSERT INTO rooms (id, number, floor, room_type_id, status)
VALUES ($1, $2, $3, $4, $5)
ON CONFLICT (id) DO UPDATE SET
  number = EXCLUDED.number, floor = EXCLUDED.floor,
  room_type_id = EXCLUDED.room_type_id, status = EXCLUDED.status`,
    values: [room.id, room.number, room.floor, room.roomTypeId, room.status],
  };
}

export function deleteRoom(id: string): SqlStatement {
  return { text: 'DELETE FROM rooms WHERE id = $1', values: [id] };
}

export function upsertReservation(reservation: Reservation): SqlStatement {
  return {
    text: `INSERT INTO reservations (id, code, room_id, guest_name, guest_email, guests,
  check_in, check_out, nights, base_rate, high_season_surcharge, total_amount,
  status, cancellation_fee, created_at, cancelled_at)
VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13, $14, $15, $16)
ON CONFLICT (id) DO UPDATE SET
  room_id = EXCLUDED.room_id, guest_name = EXCLUDED.guest_name,
  guest_email = EXCLUDED.guest_email, guests = EXCLUDED.guests,
  check_in = EXCLUDED.check_in, check_out = EXCLUDED.check_out,
  nights = EXCLUDED.nights, base_rate = EXCLUDED.base_rate,
  high_season_surcharge = EXCLUDED.high_season_surcharge,
  total_amount = EXCLUDED.total_amount, status = EXCLUDED.status,
  cancellation_fee = EXCLUDED.cancellation_fee,
  cancelled_at = EXCLUDED.cancelled_at`,
    values: [
      reservation.id,
      reservation.code,
      reservation.roomId,
      reservation.guestName,
      reservation.guestEmail,
      reservation.guests,
      reservation.checkIn,
      reservation.checkOut,
      reservation.nights,
      reservation.baseRate,
      reservation.highSeasonSurcharge,
      reservation.totalAmount,
      reservation.status,
      reservation.cancellationFee,
      reservation.createdAt,
      reservation.cancelledAt ?? null,
    ],
  };
}

export function upsertSupplyItem(item: SupplyItem): SqlStatement {
  return {
    text: `INSERT INTO supply_items (id, name, category, unit_price, min_stock, default_stock)
VALUES ($1, $2, $3, $4, $5, $6)
ON CONFLICT (id) DO UPDATE SET
  name = EXCLUDED.name, category = EXCLUDED.category,
  unit_price = EXCLUDED.unit_price, min_stock = EXCLUDED.min_stock,
  default_stock = EXCLUDED.default_stock`,
    values: [
      item.id,
      item.name,
      item.category,
      item.unitPrice,
      item.minStock,
      item.defaultStock,
    ],
  };
}

export function replaceRoomStock(
  roomId: string,
  stock: Map<string, number>,
): SqlStatement[] {
  return [
    { text: 'DELETE FROM room_stock WHERE room_id = $1', values: [roomId] },
    ...[...stock].map(([itemId, quantity]) => ({
      text: 'INSERT INTO room_stock (room_id, item_id, quantity) VALUES ($1, $2, $3)',
      values: [roomId, itemId, quantity],
    })),
  ];
}

export function insertConsumption(c: MinibarConsumption): SqlStatement {
  return {
    text: `INSERT INTO minibar_consumptions (id, reservation_id, room_id, item_id, item_name,
  quantity, unit_price, total, created_at)
VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9)
ON CONFLICT (id) DO NOTHING`,
    values: [
      c.id,
      c.reservationId,
      c.roomId,
      c.itemId,
      c.itemName,
      c.quantity,
      c.unitPrice,
      c.total,
      c.createdAt,
    ],
  };
}

export function hotelSeedStatements(snapshot: HotelSnapshot): SqlStatement[] {
  return [
    ...snapshot.roomTypes.map(upsertRoomType),
    ...snapshot.rooms.map(upsertRoom),
    ...snapshot.reservations.map(upsertReservation),
  ];
}

export function suppliesSeedStatements(
  snapshot: SuppliesSnapshot,
): SqlStatement[] {
  return [
    ...snapshot.items.map(upsertSupplyItem),
    ...[...snapshot.stock].flatMap(([roomId, stock]) =>
      replaceRoomStock(roomId, stock),
    ),
    ...snapshot.consumptions.map(insertConsumption),
  ];
}
