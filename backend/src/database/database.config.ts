import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import type { ClientConfig } from 'pg';

const here = dirname(fileURLToPath(import.meta.url));

export const MIGRATIONS_DIR = join(here, 'migrations');
export const SEEDS_DIR = join(here, 'seeds');

/**
 * Configuración de conexión a partir de DATABASE_URL (variable de entorno,
 * nunca en el repositorio). Neon exige SSL: se activa con sslmode=require en
 * la URL o con DATABASE_SSL=true.
 */
export function buildClientConfig(
  env: NodeJS.ProcessEnv = process.env,
): ClientConfig {
  const connectionString = env.DATABASE_URL;
  if (!connectionString) {
    throw new Error(
      'Falta la variable de entorno DATABASE_URL (ej. postgresql://usuario:clave@host:5432/hotel).',
    );
  }
  const wantsSsl =
    env.DATABASE_SSL === 'true' || /sslmode=require/i.test(connectionString);
  return {
    connectionString,
    ssl: wantsSsl ? { rejectUnauthorized: false } : undefined,
  };
}
