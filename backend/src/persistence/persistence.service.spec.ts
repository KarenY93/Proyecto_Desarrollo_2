import type { Pool } from 'pg';
import { describe, expect, it } from 'vitest';
import {
  PersistenceService,
  createPoolFromEnv,
} from './persistence.service.js';

function fakePool(options: { failOn?: string; failConnect?: boolean } = {}) {
  const calls: string[] = [];
  const state = { released: 0, ended: false };
  const client = {
    query: (text: string) => {
      calls.push(text);
      if (options.failOn && text.includes(options.failOn)) {
        return Promise.reject(new Error('fallo simulado'));
      }
      return Promise.resolve({ rows: [] });
    },
    release: () => {
      state.released += 1;
    },
  };
  const pool = {
    connect: () =>
      options.failConnect
        ? Promise.reject(new Error('sin conexión'))
        : Promise.resolve(client),
    query: (text: string) => {
      calls.push(`pool: ${text}`);
      return Promise.resolve({ rows: [{ id: 'x' }] });
    },
    end: () => {
      state.ended = true;
      return Promise.resolve();
    },
  };
  return { calls, state, pool: pool as unknown as Pool };
}

const stmt = (text: string) => ({ text, values: [] });

describe('PersistenceService', () => {
  it('sin pool no hace nada y las consultas fallan con un mensaje claro', async () => {
    const service = new PersistenceService(null);
    expect(service.enabled).toBe(false);
    service.enqueue([stmt('A')]);
    await service.flush();
    await service.onModuleDestroy();
    await expect(service.query('SELECT 1')).rejects.toThrow('DATABASE_URL');
  });

  it('ejecuta un lote dentro de una transacción', async () => {
    const { calls, state, pool } = fakePool();
    const service = new PersistenceService(pool);
    service.enqueue([stmt('A'), stmt('B')]);
    await service.flush();
    expect(calls).toEqual(['BEGIN', 'A', 'B', 'COMMIT']);
    expect(state.released).toBe(1);
  });

  it('respeta el orden de llegada entre lotes', async () => {
    const { calls, pool } = fakePool();
    const service = new PersistenceService(pool);
    service.enqueue([stmt('A')]);
    service.enqueue([stmt('B')]);
    await service.flush();
    expect(calls).toEqual(['BEGIN', 'A', 'COMMIT', 'BEGIN', 'B', 'COMMIT']);
  });

  it('ignora los lotes vacíos', async () => {
    const { calls, pool } = fakePool();
    const service = new PersistenceService(pool);
    service.enqueue([]);
    await service.flush();
    expect(calls).toEqual([]);
  });

  it('revierte un lote que falla y sigue con los siguientes', async () => {
    const { calls, state, pool } = fakePool({ failOn: 'BOOM' });
    const service = new PersistenceService(pool);
    service.enqueue([stmt('BOOM')]);
    service.enqueue([stmt('OK')]);
    await service.flush();
    expect(calls).toEqual([
      'BEGIN',
      'BOOM',
      'ROLLBACK',
      'BEGIN',
      'OK',
      'COMMIT',
    ]);
    expect(state.released).toBe(2);
  });

  it('si no logra conectarse no lanza ni libera nada', async () => {
    const { calls, state, pool } = fakePool({ failConnect: true });
    const service = new PersistenceService(pool);
    service.enqueue([stmt('A')]);
    await service.flush();
    expect(calls).toEqual([]);
    expect(state.released).toBe(0);
  });

  it('devuelve las filas de una consulta', async () => {
    const { pool } = fakePool();
    const service = new PersistenceService(pool);
    expect(await service.query('SELECT 1')).toEqual([{ id: 'x' }]);
  });

  it('al apagarse espera la cola y cierra el pool', async () => {
    const { calls, state, pool } = fakePool();
    const service = new PersistenceService(pool);
    service.enqueue([stmt('A')]);
    await service.onModuleDestroy();
    expect(calls).toContain('COMMIT');
    expect(state.ended).toBe(true);
  });
});

describe('createPoolFromEnv', () => {
  it('devuelve null si no hay DATABASE_URL', () => {
    expect(createPoolFromEnv({})).toBeNull();
  });

  it('crea el pool y tolera errores de conexiones inactivas', async () => {
    const pool = createPoolFromEnv({
      DATABASE_URL: 'postgresql://u:p@localhost:5432/db',
    });
    expect(pool).not.toBeNull();
    pool?.emit('error', new Error('conexión cerrada'));
    await pool?.end();
  });
});
