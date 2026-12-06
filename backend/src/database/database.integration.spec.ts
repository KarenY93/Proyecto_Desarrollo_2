import pg from 'pg';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { MIGRATIONS_DIR, SEEDS_DIR } from './database.config.js';
import { loadSqlFiles, runMigrations, runSeeds } from './migrator.js';

/**
 * Prueba de integración contra un PostgreSQL real. Se omite si no hay
 * TEST_DATABASE_URL (la CI de unitarias no levanta base de datos).
 * Uso local: TEST_DATABASE_URL=postgresql://hotel:hotel@localhost:5432/hotel_test npm test
 */
const url = process.env.TEST_DATABASE_URL;

describe.skipIf(!url)('migraciones y semilla (PostgreSQL real)', () => {
  const client = new pg.Client({ connectionString: url });

  beforeAll(async () => {
    await client.connect();
    await client.query('DROP SCHEMA public CASCADE; CREATE SCHEMA public;');
    await runMigrations(client, await loadSqlFiles(MIGRATIONS_DIR));
    await runSeeds(client, await loadSqlFiles(SEEDS_DIR));
  });
  afterAll(() => client.end());

  const count = async (table: string) =>
    Number((await client.query(`SELECT count(*) FROM ${table}`)).rows[0].count);

  it('carga 3 tipos y 15 habitaciones', async () => {
    expect(await count('room_types')).toBe(3);
    expect(await count('rooms')).toBe(15);
  });

  it('migrar y sembrar de nuevo no duplica nada', async () => {
    const again = await runMigrations(
      client,
      await loadSqlFiles(MIGRATIONS_DIR),
    );
    expect(again.applied).toEqual([]);
    await runSeeds(client, await loadSqlFiles(SEEDS_DIR));
    expect(await count('rooms')).toBe(15);
    expect(await count('room_stock')).toBe(15 * 3 + 10 * 4);
  });

  it('el minibar solo se dota en tipos que lo incluyen', async () => {
    const { rows } = await client.query(
      `SELECT count(*)::int AS n FROM room_stock rs
       JOIN supply_items i ON i.id = rs.item_id
       WHERE i.category = 'MINIBAR' AND rs.room_id LIKE 'room-1%'`,
    );
    expect(rows[0].n).toBe(0);
  });

  const insertReservation = (
    id: string,
    code: string,
    ci: string,
    co: string,
    status = 'CONFIRMADA',
  ) =>
    client.query(
      `INSERT INTO reservations (id, code, room_id, guest_name, guest_email, guests,
         check_in, check_out, nights, base_rate, total_amount, status)
       VALUES ($1, $2, 'room-201', 'Ana', 'ana@mail.com', 2, $3, $4, 2, 280000, 560000, $5)`,
      [id, code, ci, co, status],
    );

  it('RF-09: la base rechaza reservas activas solapadas de la misma habitación', async () => {
    await insertReservation('r1', 'BAH-1', '2027-03-10', '2027-03-12');
    await expect(
      insertReservation('r2', 'BAH-2', '2027-03-11', '2027-03-13'),
    ).rejects.toThrow(/reservations_no_overlap/);
  });

  it('dos inserciones simultáneas del mismo rango: solo una gana', async () => {
    const a = new pg.Client({ connectionString: url });
    const b = new pg.Client({ connectionString: url });
    await Promise.all([a.connect(), b.connect()]);
    const run = (c: pg.Client, id: string) =>
      c.query(
        `INSERT INTO reservations (id, code, room_id, guest_name, guest_email, guests,
           check_in, check_out, nights, base_rate, total_amount, status)
         VALUES ($1, $1, 'room-202', 'X', 'x@mail.com', 2, '2027-05-01', '2027-05-03', 2, 280000, 560000, 'PENDIENTE')`,
        [id],
      );
    const results = await Promise.allSettled([run(a, 'c1'), run(b, 'c2')]);
    await Promise.all([a.end(), b.end()]);
    expect(results.filter((r) => r.status === 'fulfilled')).toHaveLength(1);
    expect(results.filter((r) => r.status === 'rejected')).toHaveLength(1);
  });

  it('una reserva cancelada no bloquea el rango, y salida = entrada siguiente es válido', async () => {
    await insertReservation(
      'r3',
      'BAH-3',
      '2027-03-20',
      '2027-03-22',
      'CANCELADA',
    );
    await insertReservation(
      'r4',
      'BAH-4',
      '2027-03-20',
      '2027-03-22',
      'CONFIRMADA',
    );
    await insertReservation(
      'r5',
      'BAH-5',
      '2027-03-22',
      '2027-03-24',
      'CONFIRMADA',
    );
    expect(await count('reservations')).toBeGreaterThanOrEqual(5);
  });

  it('rechaza estado inválido y fechas invertidas', async () => {
    await expect(
      insertReservation('r6', 'BAH-6', '2027-04-01', '2027-04-03', 'XX'),
    ).rejects.toThrow();
    await expect(
      insertReservation('r7', 'BAH-7', '2027-04-05', '2027-04-03'),
    ).rejects.toThrow();
  });
});
