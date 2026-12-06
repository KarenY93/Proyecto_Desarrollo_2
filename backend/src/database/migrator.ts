import { createHash } from 'node:crypto';
import { readdir, readFile } from 'node:fs/promises';
import { join } from 'node:path';

/** Subconjunto de pg.Client / pg.PoolClient que usa el migrador. */
export interface SqlClient {
  query(
    sql: string,
    params?: unknown[],
  ): Promise<{ rows: any[]; rowCount?: number | null }>;
}

export interface SqlFile {
  version: string;
  name: string;
  sql: string;
  checksum: string;
}

export interface MigrationResult {
  applied: string[];
  skipped: string[];
}

export interface MigrationStatus {
  version: string;
  name: string;
  applied: boolean;
}

/** Clave fija del advisory lock: evita migraciones simultáneas (p. ej. dos despliegues). */
const MIGRATION_LOCK_KEY = 727_001;
const FILE_PATTERN = /^(\d{3,})_([a-z0-9_]+)\.sql$/;

export function checksumOf(sql: string): string {
  return createHash('sha256').update(sql.replace(/\r\n/g, '\n')).digest('hex');
}

export async function loadSqlFiles(dir: string): Promise<SqlFile[]> {
  const entries = (await readdir(dir)).filter((f) => f.endsWith('.sql')).sort();
  const files: SqlFile[] = [];
  for (const entry of entries) {
    const match = FILE_PATTERN.exec(entry);
    if (!match) {
      throw new Error(
        `Nombre de archivo SQL inválido: "${entry}" (formato esperado: 001_descripcion.sql)`,
      );
    }
    const sql = await readFile(join(dir, entry), 'utf-8');
    files.push({
      version: match[1],
      name: match[2],
      sql,
      checksum: checksumOf(sql),
    });
  }
  const seen = new Set<string>();
  for (const file of files) {
    if (seen.has(file.version)) {
      throw new Error(`Versión de migración duplicada: ${file.version}`);
    }
    seen.add(file.version);
  }
  return files;
}

async function ensureMigrationsTable(client: SqlClient): Promise<void> {
  await client.query(`
    CREATE TABLE IF NOT EXISTS schema_migrations (
      version    TEXT PRIMARY KEY,
      name       TEXT        NOT NULL,
      checksum   TEXT        NOT NULL,
      applied_at TIMESTAMPTZ NOT NULL DEFAULT now()
    )`);
}

async function getApplied(client: SqlClient): Promise<Map<string, string>> {
  const { rows } = await client.query(
    'SELECT version, checksum FROM schema_migrations ORDER BY version',
  );
  return new Map(rows.map((r) => [r.version as string, r.checksum as string]));
}

/**
 * Aplica en orden las migraciones pendientes. Cada una corre en su propia
 * transacción; si una falla, no queda a medias y las siguientes no se ejecutan.
 * Una migración ya aplicada nunca se modifica: si su contenido cambió, se aborta.
 */
export async function runMigrations(
  client: SqlClient,
  files: SqlFile[],
): Promise<MigrationResult> {
  const result: MigrationResult = { applied: [], skipped: [] };
  await client.query('SELECT pg_advisory_lock($1)', [MIGRATION_LOCK_KEY]);
  try {
    await ensureMigrationsTable(client);
    const applied = await getApplied(client);

    for (const file of files) {
      const recorded = applied.get(file.version);
      if (recorded !== undefined) {
        if (recorded !== file.checksum) {
          throw new Error(
            `La migración ${file.version}_${file.name} ya fue aplicada y su contenido cambió. ` +
              'No edites migraciones existentes: crea una nueva.',
          );
        }
        result.skipped.push(file.version);
        continue;
      }

      await client.query('BEGIN');
      try {
        await client.query(file.sql);
        await client.query(
          'INSERT INTO schema_migrations (version, name, checksum) VALUES ($1, $2, $3)',
          [file.version, file.name, file.checksum],
        );
        await client.query('COMMIT');
      } catch (error) {
        await client.query('ROLLBACK');
        throw new Error(
          `Falló la migración ${file.version}_${file.name}: ${(error as Error).message}`,
          { cause: error },
        );
      }
      result.applied.push(file.version);
    }
  } finally {
    await client.query('SELECT pg_advisory_unlock($1)', [MIGRATION_LOCK_KEY]);
  }
  return result;
}

/** Ejecuta los archivos de datos semilla (idempotentes) en una sola transacción. */
export async function runSeeds(
  client: SqlClient,
  files: SqlFile[],
): Promise<string[]> {
  const executed: string[] = [];
  await client.query('BEGIN');
  try {
    for (const file of files) {
      await client.query(file.sql);
      executed.push(`${file.version}_${file.name}`);
    }
    await client.query('COMMIT');
  } catch (error) {
    await client.query('ROLLBACK');
    throw new Error(`Falló la semilla: ${(error as Error).message}`, {
      cause: error,
    });
  }
  return executed;
}

export async function getMigrationStatus(
  client: SqlClient,
  files: SqlFile[],
): Promise<MigrationStatus[]> {
  await ensureMigrationsTable(client);
  const applied = await getApplied(client);
  return files.map((f) => ({
    version: f.version,
    name: f.name,
    applied: applied.has(f.version),
  }));
}
