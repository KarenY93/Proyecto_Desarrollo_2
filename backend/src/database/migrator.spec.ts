import { mkdtemp, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import {
  checksumOf,
  getMigrationStatus,
  loadSqlFiles,
  runMigrations,
  runSeeds,
  type SqlClient,
  type SqlFile,
} from './migrator.js';

function file(version: string, name: string, sql = 'SELECT 1'): SqlFile {
  return { version, name, sql, checksum: checksumOf(sql) };
}

/** Cliente falso: registra las consultas y simula schema_migrations. */
function fakeClient(
  applied: Record<string, string> = {},
  failOn?: string,
): { client: SqlClient; log: string[] } {
  const log: string[] = [];
  const client: SqlClient = {
    async query(sql: string) {
      log.push(sql.trim().split('\n')[0].trim());
      if (failOn && sql.includes(failOn)) {
        throw new Error('boom');
      }
      if (sql.includes('FROM schema_migrations')) {
        return {
          rows: Object.entries(applied).map(([version, checksum]) => ({
            version,
            checksum,
          })),
        };
      }
      return { rows: [] };
    },
  };
  return { client, log };
}

describe('runMigrations', () => {
  it('aplica las migraciones pendientes en orden, cada una en su transacción', async () => {
    const { client, log } = fakeClient();
    const result = await runMigrations(client, [
      file('001', 'a', 'CREATE TABLE a ()'),
      file('002', 'b', 'CREATE TABLE b ()'),
    ]);

    expect(result).toEqual({ applied: ['001', '002'], skipped: [] });
    expect(log.filter((q) => q === 'BEGIN')).toHaveLength(2);
    expect(log.filter((q) => q === 'COMMIT')).toHaveLength(2);
    expect(log.indexOf('CREATE TABLE a ()')).toBeLessThan(
      log.indexOf('CREATE TABLE b ()'),
    );
  });

  it('omite las ya aplicadas y es idempotente', async () => {
    const a = file('001', 'a');
    const { client, log } = fakeClient({ '001': a.checksum });
    const result = await runMigrations(client, [a, file('002', 'b')]);

    expect(result).toEqual({ applied: ['002'], skipped: ['001'] });
    expect(log.filter((q) => q === 'BEGIN')).toHaveLength(1);
  });

  it('aborta si una migración aplicada fue modificada', async () => {
    const { client } = fakeClient({ '001': 'otro-checksum' });
    await expect(runMigrations(client, [file('001', 'a')])).rejects.toThrow(
      /su contenido cambió/,
    );
  });

  it('hace rollback, no registra la versión y libera el lock si una migración falla', async () => {
    const { client, log } = fakeClient({}, 'BAD SQL');
    await expect(
      runMigrations(client, [
        file('001', 'ok'),
        file('002', 'mala', 'BAD SQL'),
        file('003', 'nunca'),
      ]),
    ).rejects.toThrow(/Falló la migración 002_mala: boom/);

    expect(log).toContain('ROLLBACK');
    expect(
      log.filter((q) => q.startsWith('INSERT INTO schema_migrations')),
    ).toHaveLength(1);
    expect(log[log.length - 1]).toBe('SELECT pg_advisory_unlock($1)');
  });
});

describe('runSeeds', () => {
  it('ejecuta las semillas en una transacción', async () => {
    const { client, log } = fakeClient();
    const done = await runSeeds(client, [file('001', 'datos', 'INSERT 1')]);
    expect(done).toEqual(['001_datos']);
    expect(log).toEqual(['BEGIN', 'INSERT 1', 'COMMIT']);
  });

  it('hace rollback si falla', async () => {
    const { client, log } = fakeClient({}, 'INSERT');
    await expect(
      runSeeds(client, [file('001', 'datos', 'INSERT 1')]),
    ).rejects.toThrow(/Falló la semilla/);
    expect(log).toContain('ROLLBACK');
  });
});

describe('getMigrationStatus', () => {
  it('indica cuáles están aplicadas', async () => {
    const a = file('001', 'a');
    const { client } = fakeClient({ '001': a.checksum });
    expect(await getMigrationStatus(client, [a, file('002', 'b')])).toEqual([
      { version: '001', name: 'a', applied: true },
      { version: '002', name: 'b', applied: false },
    ]);
  });
});

describe('loadSqlFiles', () => {
  it('lee y ordena los .sql con su versión y checksum', async () => {
    const dir = await mkdtemp(join(tmpdir(), 'mig-'));
    await writeFile(join(dir, '002_segunda.sql'), 'SELECT 2');
    await writeFile(join(dir, '001_primera.sql'), 'SELECT 1');
    await writeFile(join(dir, 'notas.txt'), 'ignorado');

    const files = await loadSqlFiles(dir);
    expect(files.map((f) => `${f.version}_${f.name}`)).toEqual([
      '001_primera',
      '002_segunda',
    ]);
    expect(files[0].checksum).toBe(checksumOf('SELECT 1'));
  });

  it('rechaza nombres inválidos y versiones duplicadas', async () => {
    const bad = await mkdtemp(join(tmpdir(), 'mig-'));
    await writeFile(join(bad, 'Mala.sql'), 'SELECT 1');
    await expect(loadSqlFiles(bad)).rejects.toThrow(/inválido/);

    const dup = await mkdtemp(join(tmpdir(), 'mig-'));
    await writeFile(join(dup, '001_a.sql'), 'SELECT 1');
    await writeFile(join(dup, '001_b.sql'), 'SELECT 2');
    await expect(loadSqlFiles(dup)).rejects.toThrow(/duplicada/);
  });

  it('el checksum no depende de los saltos de línea (CRLF/LF)', () => {
    expect(checksumOf('a\r\nb')).toBe(checksumOf('a\nb'));
  });
});
