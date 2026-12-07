import { Test } from '@nestjs/testing';
import type { INestApplication } from '@nestjs/common';
import request from 'supertest';
import type { App } from 'supertest/types.js';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { AppModule } from './../src/app.module.js';

const DAY_MS = 24 * 60 * 60 * 1000;
const isoDay = (offset: number): string =>
  new Date(Date.now() + offset * DAY_MS).toISOString().slice(0, 10);

interface RoomTypeBody {
  id: string;
  name: string;
  baseRate: number;
  imageUrls: string[];
  availableRooms?: number;
}
interface ReservationBody {
  id: string;
  code: string;
  status: string;
  roomId: string;
}
interface RoomSuppliesBody {
  lines: Array<{ itemId: string; quantity: number }>;
}
interface AlertBody {
  roomId: string;
  itemId: string;
}
interface AccountBody {
  status: string;
  roomNumber: string;
  consumptionsTotal: number;
  total: number;
  lodging: { total: number };
}

describe('API del hotel (e2e)', () => {
  let app: INestApplication<App>;
  const http = () => request(app.getHttpServer());

  beforeAll(async () => {
    // El e2e trabaja siempre en memoria: nunca debe tocar una base de datos real.
    Reflect.deleteProperty(process.env, 'DATABASE_URL');
    const moduleFixture = await Test.createTestingModule({
      imports: [AppModule],
    }).compile();
    app = moduleFixture.createNestApplication();
    await app.init();
  });

  afterAll(async () => {
    await app.close();
  });

  describe('operación', () => {
    it('GET /health responde ok', async () => {
      const res = await http().get('/health').expect(200);
      expect((res.body as { status: string }).status).toBe('ok');
    });

    it('GET /version informa versión y commit', async () => {
      const res = await http().get('/version').expect(200);
      expect(res.body).toHaveProperty('version');
      expect(res.body).toHaveProperty('commit');
    });

    it('GET /metrics expone métricas en formato Prometheus', async () => {
      await http().get('/health').expect(200);
      const res = await http().get('/metrics').expect(200);
      expect(res.headers['content-type']).toContain('text/plain');
      expect(res.text).toContain('http_requests_total');
    });
  });

  describe('catálogo (RF-01)', () => {
    it('lista los tipos ordenados por tarifa, con imágenes', async () => {
      const res = await http().get('/api/catalog/room-types').expect(200);
      const items = res.body as RoomTypeBody[];
      expect(items.map((i) => i.id)).toEqual([
        'type-estandar',
        'type-doble-superior',
        'type-suite-bahia',
      ]);
      expect(items[0].imageUrls.length).toBeGreaterThan(0);
    });

    it('filtra por huéspedes y por precio', async () => {
      const byGuests = await http()
        .get('/api/catalog/room-types?guests=5')
        .expect(200);
      expect((byGuests.body as RoomTypeBody[]).map((i) => i.id)).toEqual([
        'type-suite-bahia',
      ]);

      const byPrice = await http()
        .get('/api/catalog/room-types?minPrice=200000&maxPrice=300000')
        .expect(200);
      expect((byPrice.body as RoomTypeBody[]).map((i) => i.id)).toEqual([
        'type-doble-superior',
      ]);
    });

    it('con fechas informa cuántas habitaciones libres hay', async () => {
      const res = await http()
        .get(
          `/api/catalog/room-types?checkIn=${isoDay(30)}&checkOut=${isoDay(32)}`,
        )
        .expect(200);
      for (const item of res.body as RoomTypeBody[]) {
        expect(item.availableRooms).toBeGreaterThan(0);
      }
    });

    it('rechaza parámetros inválidos y responde 404 si no existe el tipo', async () => {
      await http().get('/api/catalog/room-types?guests=0').expect(400);
      await http()
        .get(`/api/catalog/room-types?checkIn=${isoDay(30)}`)
        .expect(400);
      await http().get('/api/catalog/room-types/type-estandar').expect(200);
      await http().get('/api/catalog/room-types/nada').expect(404);
    });
  });

  describe('inventario (RF-04)', () => {
    it('lista los 3 tipos y las 15 habitaciones de la semilla', async () => {
      const types = await http().get('/api/inventory/room-types').expect(200);
      const rooms = await http().get('/api/inventory/rooms').expect(200);
      expect(types.body as unknown[]).toHaveLength(3);
      expect(rooms.body as unknown[]).toHaveLength(15);
    });

    it('crea, edita y elimina un tipo de habitación', async () => {
      const created = await http()
        .post('/api/inventory/room-types')
        .send({
          name: 'Familiar',
          description: 'Habitación para familias',
          capacity: 5,
          baseRate: 320000,
          amenities: ['Wi-Fi'],
          imageUrls: ['/images/rooms/familiar-1.jpg'],
        })
        .expect(201);
      const { id } = created.body as RoomTypeBody;

      const updated = await http()
        .patch(`/api/inventory/room-types/${id}`)
        .send({ baseRate: 350000 })
        .expect(200);
      expect((updated.body as RoomTypeBody).baseRate).toBe(350000);

      await http().delete(`/api/inventory/room-types/${id}`).expect(204);
      await http().get(`/api/inventory/room-types/${id}`).expect(404);
    });

    it('rechaza cuerpos inválidos', async () => {
      await http().post('/api/inventory/room-types').send({}).expect(400);
      await http()
        .post('/api/inventory/rooms')
        .send({ number: '999' })
        .expect(400);
    });

    it('aplica las reglas de habitaciones y tipos', async () => {
      const room = { number: '106', floor: 1, roomTypeId: 'type-estandar' };
      const created = await http()
        .post('/api/inventory/rooms')
        .send(room)
        .expect(201);
      expect((created.body as { id: string }).id).toBe('room-106');

      await http().post('/api/inventory/rooms').send(room).expect(409);
      await http()
        .delete('/api/inventory/room-types/type-estandar')
        .expect(409);
      await http()
        .patch('/api/inventory/rooms/room-106/status')
        .send({ status: 'EN_LIMPIEZA' })
        .expect(200);
      await http().delete('/api/inventory/rooms/room-106').expect(204);
    });

    it('no permite reservar una habitación en mantenimiento', async () => {
      await http()
        .patch('/api/inventory/rooms/room-205/status')
        .send({ status: 'EN_MANTENIMIENTO' })
        .expect(200);
      await http()
        .post('/api/reservations')
        .send({
          roomId: 'room-205',
          guestName: 'Luis Perez',
          guestEmail: 'luis@test.com',
          guests: 2,
          checkIn: isoDay(10),
          checkOut: isoDay(12),
        })
        .expect(409);
      await http()
        .patch('/api/inventory/rooms/room-205/status')
        .send({ status: 'DISPONIBLE' })
        .expect(200);
    });
  });

  describe('dotación (RF-05)', () => {
    it('el minibar solo está en los tipos que lo incluyen', async () => {
      const items = await http().get('/api/supplies/items').expect(200);
      expect(items.body as unknown[]).toHaveLength(7);

      const doble = await http()
        .get('/api/supplies/rooms/room-201')
        .expect(200);
      const estandar = await http()
        .get('/api/supplies/rooms/room-101')
        .expect(200);
      expect((doble.body as RoomSuppliesBody).lines).toHaveLength(7);
      expect((estandar.body as RoomSuppliesBody).lines).toHaveLength(3);
    });

    it('repone existencias y valida los datos', async () => {
      const ok = await http()
        .post('/api/supplies/rooms/room-101/restock')
        .send({ itemId: 'item-kit-aseo', quantity: 2 })
        .expect(200);
      expect((ok.body as { quantity: number }).quantity).toBe(6);

      await http()
        .post('/api/supplies/rooms/room-101/restock')
        .send({ itemId: 'item-agua', quantity: 1 })
        .expect(400);
      await http()
        .post('/api/supplies/rooms/room-101/restock')
        .send({ quantity: 0 })
        .expect(400);
    });

    it('genera alertas de existencias bajas al subir el umbral', async () => {
      await http()
        .patch('/api/supplies/items/item-toalla-mano')
        .send({ minStock: 4 })
        .expect(200);
      const alerts = await http().get('/api/supplies/alerts').expect(200);
      expect(
        (alerts.body as AlertBody[]).filter(
          (a) => a.itemId === 'item-toalla-mano',
        ),
      ).toHaveLength(15);

      await http()
        .patch('/api/supplies/items/item-toalla-mano')
        .send({ minStock: 2 })
        .expect(200);
      const after = await http().get('/api/supplies/alerts').expect(200);
      expect(
        (after.body as AlertBody[]).filter(
          (a) => a.itemId === 'item-toalla-mano',
        ),
      ).toHaveLength(0);
    });
  });

  describe('recepción (RF-06): estadía completa', () => {
    const stay = {
      roomId: 'room-203',
      guestName: 'Ana Gomez',
      guestEmail: 'ana@test.com',
      guests: 2,
      checkIn: isoDay(0),
      checkOut: isoDay(2),
    };
    let reservationId = '';

    it('crea la reserva pendiente', async () => {
      const res = await http().post('/api/reservations').send(stay).expect(201);
      const reservation = res.body as ReservationBody;
      expect(reservation.status).toBe('PENDIENTE');
      expect(reservation.code).toMatch(/^HB-/);
      reservationId = reservation.id;
    });

    it('no permite el check-in sin confirmar ni cargar consumos antes', async () => {
      await http()
        .post(`/api/reception/reservations/${reservationId}/check-in`)
        .expect(409);
      await http()
        .patch(`/api/reservations/${reservationId}/status`)
        .send({ status: 'CONFIRMADA' })
        .expect(200);
      await http()
        .post('/api/supplies/rooms/room-203/minibar-consumption')
        .send({ itemId: 'item-agua', reservationId, quantity: 1 })
        .expect(409);
    });

    it('hace el check-in: reserva en curso y habitación ocupada', async () => {
      const res = await http()
        .post(`/api/reception/reservations/${reservationId}/check-in`)
        .expect(200);
      const body = res.body as {
        reservation: { status: string };
        room: { status: string };
      };
      expect(body.reservation.status).toBe('EN_CURSO');
      expect(body.room.status).toBe('OCUPADA');
    });

    it('descuenta el minibar y lo carga a la cuenta', async () => {
      const res = await http()
        .post('/api/supplies/rooms/room-203/minibar-consumption')
        .send({ itemId: 'item-agua', reservationId, quantity: 2 })
        .expect(201);
      const body = res.body as {
        remaining: number;
        lowStock: boolean;
        consumption: { total: number };
      };
      expect(body.remaining).toBe(4);
      expect(body.lowStock).toBe(false);
      expect(body.consumption.total).toBe(8000);

      await http()
        .post('/api/supplies/rooms/room-203/minibar-consumption')
        .send({})
        .expect(400);
    });

    it('arma la cuenta con hospedaje y consumos', async () => {
      const res = await http()
        .get(`/api/reception/reservations/${reservationId}/account`)
        .expect(200);
      const account = res.body as AccountBody;
      expect(account.status).toBe('EN_CURSO');
      expect(account.consumptionsTotal).toBe(8000);
      expect(account.total).toBe(account.lodging.total + 8000);
    });

    it('entrega la cuenta en PDF', async () => {
      const res = await http()
        .get(`/api/reception/reservations/${reservationId}/account/pdf`)
        .responseType('blob')
        .expect(200);
      expect(res.headers['content-type']).toContain('application/pdf');
      const pdf = Buffer.from(res.body as Buffer);
      expect(pdf.subarray(0, 5).toString('latin1')).toBe('%PDF-');
      expect(pdf.toString('latin1')).toContain('TOTAL A PAGAR');
    });

    it('cambia de habitación y libera la anterior', async () => {
      const res = await http()
        .post(`/api/reception/reservations/${reservationId}/change-room`)
        .send({ roomId: 'room-204' })
        .expect(200);
      const body = res.body as {
        reservation: { roomId: string };
        previousRoom: { status: string };
        room: { status: string };
      };
      expect(body.reservation.roomId).toBe('room-204');
      expect(body.previousRoom.status).toBe('EN_LIMPIEZA');
      expect(body.room.status).toBe('OCUPADA');
    });

    it('hace el check-out: finaliza, manda a limpieza y devuelve la cuenta', async () => {
      const res = await http()
        .post(`/api/reception/reservations/${reservationId}/check-out`)
        .expect(200);
      const body = res.body as {
        reservation: { status: string };
        room: { status: string };
        account: AccountBody;
      };
      expect(body.reservation.status).toBe('FINALIZADA');
      expect(body.room.status).toBe('EN_LIMPIEZA');
      expect(body.account.roomNumber).toBe('204');
      expect(body.account.consumptionsTotal).toBe(8000);

      await http()
        .post(`/api/reception/reservations/${reservationId}/check-out`)
        .expect(409);
      await http()
        .get(`/api/reception/reservations/${reservationId}/account`)
        .expect(200);
    });

    it('responde 404 con reservas inexistentes', async () => {
      await http()
        .post('/api/reception/reservations/nada/check-in')
        .expect(404);
      await http().get('/api/reception/reservations/nada/account').expect(404);
      await http()
        .get('/api/supplies/reservations/nada/consumptions')
        .expect(404);
    });
  });
});
