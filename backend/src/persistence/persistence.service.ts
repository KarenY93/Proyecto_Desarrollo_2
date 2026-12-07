import { Inject, Injectable, Logger } from '@nestjs/common';
import type { OnModuleDestroy } from '@nestjs/common';
import pg from 'pg';
import type { Pool, PoolClient } from 'pg';
import { buildClientConfig } from '../database/database.config.js';

const { Pool: PgPool } = pg;

export const PERSISTENCE_POOL = Symbol('PERSISTENCE_POOL');

export interface SqlStatement {
  text: string;
  values: unknown[];
}

/** Devuelve null si no hay DATABASE_URL: la API trabaja solo en memoria. */
export function createPoolFromEnv(
  env: NodeJS.ProcessEnv = process.env,
): Pool | null {
  if (!env.DATABASE_URL) {
    return null;
  }
  const pool = new PgPool({ ...buildClientConfig(env), max: 5 });
  // Neon cierra conexiones inactivas; sin este manejador el proceso caería.
  pool.on('error', (error: Error) => {
    new Logger('Persistence').error(
      `Error en una conexión inactiva: ${error.message}`,
    );
  });
  return pool;
}

@Injectable()
export class PersistenceService implements OnModuleDestroy {
  private readonly logger = new Logger(PersistenceService.name);
  private chain: Promise<void> = Promise.resolve();

  constructor(@Inject(PERSISTENCE_POOL) private readonly pool: Pool | null) {}

  get enabled(): boolean {
    return this.pool !== null;
  }

  async query(
    text: string,
    values: unknown[] = [],
  ): Promise<Array<Record<string, unknown>>> {
    if (!this.pool) {
      throw new Error('DATABASE_URL no está configurada.');
    }
    const result = await this.pool.query<Record<string, unknown>>(text, values);
    return result.rows;
  }

  /** Encola un lote que se ejecuta en una transacción, en orden de llegada. */
  enqueue(statements: SqlStatement[]): void {
    const pool = this.pool;
    if (!pool || statements.length === 0) {
      return;
    }
    this.chain = this.chain.then(() => this.execute(pool, statements));
  }

  async flush(): Promise<void> {
    await this.chain;
  }

  async onModuleDestroy(): Promise<void> {
    await this.flush();
    await this.pool?.end();
  }

  private async execute(pool: Pool, statements: SqlStatement[]): Promise<void> {
    let client: PoolClient | undefined;
    try {
      client = await pool.connect();
      await client.query('BEGIN');
      for (const statement of statements) {
        await client.query(statement.text, statement.values);
      }
      await client.query('COMMIT');
    } catch (error) {
      await client?.query('ROLLBACK').catch(() => undefined);
      const detail = error instanceof Error ? error.message : String(error);
      this.logger.error(`No se pudo guardar en PostgreSQL: ${detail}`);
    } finally {
      client?.release();
    }
  }
}
