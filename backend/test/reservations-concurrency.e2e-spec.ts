import { INestApplication } from '@nestjs/common';
import { Test, TestingModule } from '@nestjs/testing';
import request from 'supertest';
import { App } from 'supertest/types.js';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { AppModule } from '../src/app.module.js';

describe('RF-09 Concurrency (e2e)', () => {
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

  it('confirms only one of two simultaneous HTTP reservation requests for the same room and dates', async () => {
    const server = app.getHttpServer();

    const payloadA = {
      roomId: 'room-101',
      guestName: 'Laura Martínez',
      guestEmail: 'laura@example.com',
      guests: 2,
      checkIn: '2027-06-15',
      checkOut: '2027-06-18',
    };

    const payloadB = {
      roomId: 'room-101',
      guestName: 'Pedro Salas',
      guestEmail: 'pedro@example.com',
      guests: 2,
      checkIn: '2027-06-15',
      checkOut: '2027-06-18',
    };

    const [resA, resB] = await Promise.all([
      request(server).post('/api/reservations').send(payloadA),
      request(server).post('/api/reservations').send(payloadB),
    ]);

    const statuses = [resA.status, resB.status].sort((a, b) => a - b);
    expect(statuses).toEqual([201, 409]);

    const winningResponse = resA.status === 201 ? resA : resB;
    const winningId = winningResponse.body.id as string;

    const confirmRes = await request(server)
      .patch(`/api/reservations/${winningId}/status`)
      .send({ status: 'CONFIRMADA' })
      .expect(200);

    expect(confirmRes.body.status).toBe('CONFIRMADA');

    const listRes = await request(server).get('/api/reservations').expect(200);
    expect(listRes.body).toHaveLength(1);
    expect(listRes.body[0].id).toBe(winningId);
  });
});
