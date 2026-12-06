import pg from 'pg';
import {
  buildClientConfig,
  MIGRATIONS_DIR,
  SEEDS_DIR,
} from './database.config.js';
import {
  getMigrationStatus,
  loadSqlFiles,
  runMigrations,
  runSeeds,
} from './migrator.js';

const USAGE = 'Uso: node dist/database/cli.js <migrate|seed|status>';

async function main(command: string | undefined): Promise<void> {
  if (!command || !['migrate', 'seed', 'status'].includes(command)) {
    console.error(USAGE);
    process.exitCode = 1;
    return;
  }

  const client = new pg.Client(buildClientConfig());
  await client.connect();
  try {
    if (command === 'migrate') {
      const result = await runMigrations(
        client,
        await loadSqlFiles(MIGRATIONS_DIR),
      );
      console.log(
        `Migraciones aplicadas: ${result.applied.join(', ') || 'ninguna'} · ya existentes: ${result.skipped.length}`,
      );
    } else if (command === 'seed') {
      const done = await runSeeds(client, await loadSqlFiles(SEEDS_DIR));
      console.log(`Semillas ejecutadas: ${done.join(', ')}`);
    } else {
      const status = await getMigrationStatus(
        client,
        await loadSqlFiles(MIGRATIONS_DIR),
      );
      for (const s of status) {
        console.log(`${s.applied ? '✔' : '·'} ${s.version}_${s.name}`);
      }
    }
  } finally {
    await client.end();
  }
}

main(process.argv[2]).catch((error: Error) => {
  console.error(error.message);
  process.exitCode = 1;
});
