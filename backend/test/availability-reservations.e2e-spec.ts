import { INestApplication } from '@nestjs/common';
import { Test, TestingModule } from '@nestjs/testing';
import request from 'supertest';
import { App } from 'supertest/types.js';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { AppModule } from '../src/app.module.js';

describe('Availability & Reservations Flow (e2e)', () => {
  let app: INestApplication<App>;

  beforeEach(async () => {
    const moduleFixture: TestingModule = await Test.createTestingModule({
      imports: [AppModule],
    }).compile();

    app = moduleFixture.createNestApplication();
    await app.init();
  });

  afterEach(async () => {
    await app.close();
  });

  it('queries availability, excludes maintenance rooms, and rejects invalid dates', async () => {
    const server = app.getHttpServer();

    const okRes = await request(server)
      .get('/api/availability')
      .query({
        checkIn: '2027-05-10',
        checkOut: '2027-05-13',
        guests: '2',
        roomTypeId: 'type-estandar',
      })
      .expect(200);

    expect(okRes.body.nights).toBe(3);
    // 5 Estándar rooms minus room-105 (EN_MANTENIMIENTO) = 4
    expect(okRes.body.totalAvailable).toBe(4);
    expect(
      okRes.body.rooms.some((r: { id: string }) => r.id === 'room-105'),
    ).toBe(false);

    await request(server)
      .get('/api/availability')
      .query({ checkIn: '2027-05-15', checkOut: '2027-05-15' })
      .expect(400);
  });

  it('quotes regular vs high season rates accurately via HTTP', async () => {
    const server = app.getHttpServer();

    const regularRes = await request(server)
      .get('/api/reservations/quote')
      .query({
        roomId: 'room-101',
        checkIn: '2027-05-10',
        checkOut: '2027-05-12',
      })
      .expect(200);

    expect(regularRes.body.highSeasonNights).toBe(0);
    expect(regularRes.body.highSeasonSurcharge).toBe(0);
    expect(regularRes.body.totalAmount).toBe(360000);

    const highRes = await request(server)
      .get('/api/reservations/quote')
      .query({
        roomId: 'room-201',
        checkIn: '2027-07-10',
        checkOut: '2027-07-12',
      })
      .expect(200);

    expect(highRes.body.highSeasonNights).toBe(2);
    expect(highRes.body.highSeasonSurcharge).toBe(140000);
    expect(highRes.body.totalAmount).toBe(700000);
  });

  it('completes full reservation lifecycle and reflects occupancy in monthly calendar', async () => {
    const server = app.getHttpServer();

    // 1. Create reservation
    const createRes = await request(server)
      .post('/api/reservations')
      .send({
        roomId: 'room-201',
        guestName: 'Mariana Gómez',
        guestEmail: 'mariana@example.com',
        guests: 3,
        checkIn: '2027-08-10',
        checkOut: '2027-08-12',
      })
      .expect(201);

    const reservationId = createRes.body.id as string;
    const reservationCode = createRes.body.code as string;
    expect(reservationCode).toMatch(/^HB-2027-[A-F0-9]{6}$/);
    expect(createRes.body.status).toBe('PENDIENTE');

    // 2. Lookup by unique code
    const byCodeRes = await request(server)
      .get(`/api/reservations/code/${reservationCode}`)
      .expect(200);
    expect(byCodeRes.body.id).toBe(reservationId);

    // 3. Room is no longer available for overlapping dates
    const availRes = await request(server)
      .get('/api/availability')
      .query({ checkIn: '2027-08-11', checkOut: '2027-08-13' })
      .expect(200);
    expect(
      availRes.body.rooms.some((r: { id: string }) => r.id === 'room-201'),
    ).toBe(false);

    // 4. Calendar shows RESERVED for Aug 10 & 11
    const calReserved = await request(server)
      .get('/api/availability/calendar')
      .query({ year: '2027', month: '8' })
      .expect(200);
    const roomRowReserved = calReserved.body.rooms.find(
      (r: { roomId: string }) => r.roomId === 'room-201',
    );
    expect(roomRowReserved.days[9].status).toBe('RESERVED');
    expect(roomRowReserved.days[10].status).toBe('RESERVED');
    expect(roomRowReserved.days[11].status).toBe('AVAILABLE');

    // 5. Invalid jump PENDIENTE -> FINALIZADA fails with 400
    await request(server)
      .patch(`/api/reservations/${reservationId}/status`)
      .send({ status: 'FINALIZADA' })
      .expect(400);

    // 6. Valid lifecycle: PENDIENTE -> CONFIRMADA -> EN_CURSO -> FINALIZADA
    await request(server)
      .patch(`/api/reservations/${reservationId}/status`)
      .send({ status: 'CONFIRMADA' })
      .expect(200);

    await request(server)
      .patch(`/api/reservations/${reservationId}/status`)
      .send({ status: 'EN_CURSO' })
      .expect(200);

    // Calendar now shows OCCUPIED for EN_CURSO
    const calOccupied = await request(server)
      .get('/api/availability/calendar')
      .query({ year: '2027', month: '8' })
      .expect(200);
    const roomRowOccupied = calOccupied.body.rooms.find(
      (r: { roomId: string }) => r.roomId === 'room-201',
    );
    expect(roomRowOccupied.days[9].status).toBe('OCCUPIED');

    const finalRes = await request(server)
      .patch(`/api/reservations/${reservationId}/status`)
      .send({ status: 'FINALIZADA' })
      .expect(200);
    expect(finalRes.body.status).toBe('FINALIZADA');
  });

  it('rejects maintenance rooms, capacity overflow, and releases room on free 48h cancellation', async () => {
    const server = app.getHttpServer();

    // Maintenance room -> 409
    await request(server)
      .post('/api/reservations')
      .send({
        roomId: 'room-105',
        guestName: 'Carlos Ruiz',
        guestEmail: 'carlos@example.com',
        guests: 1,
        checkIn: '2027-09-10',
        checkOut: '2027-09-12',
      })
      .expect(409);

    // Capacity overflow (Estándar max 2) -> 400
    await request(server)
      .post('/api/reservations')
      .send({
        roomId: 'room-101',
        guestName: 'Carlos Ruiz',
        guestEmail: 'carlos@example.com',
        guests: 4,
        checkIn: '2027-09-10',
        checkOut: '2027-09-12',
      })
      .expect(400);

    // Valid booking far in the future (> 48h before check-in)
    const created = await request(server)
      .post('/api/reservations')
      .send({
        roomId: 'room-101',
        guestName: 'Carlos Ruiz',
        guestEmail: 'carlos@example.com',
        guests: 2,
        checkIn: '2027-09-10',
        checkOut: '2027-09-12',
      })
      .expect(201);

    const cancelRes = await request(server)
      .post(`/api/reservations/${created.body.id}/cancel`)
      .expect(201);

    expect(cancelRes.body.status).toBe('CANCELADA');
    expect(cancelRes.body.freeCancellation).toBe(true);
    expect(cancelRes.body.cancellationFee).toBe(0);

    // Room is available again after cancellation
    const availAfterCancel = await request(server)
      .get('/api/availability')
      .query({ checkIn: '2027-09-10', checkOut: '2027-09-12' })
      .expect(200);
    expect(
      availAfterCancel.body.rooms.some(
        (r: { id: string }) => r.id === 'room-101',
      ),
    ).toBe(true);

    // Unknown reservation -> 404
    await request(server)
      .post('/api/reservations/res-unknown/cancel')
      .expect(404);
  });
});
