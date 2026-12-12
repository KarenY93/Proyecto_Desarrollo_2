#!/usr/bin/env node
/**
 * Smoke test contra la URL pública del sistema (Entrega 3 · Despliegue).
 * Verifica /health, /version y /api/catalog del backend (con reintentos para cold start)
 * y, si se indica FRONTEND_URL, también valida que el sitio estático responda HTTP 200.
 */

const apiUrl = (process.env.PUBLIC_API_URL || process.argv[2] || '').replace(/\/+$/, '');
const frontendUrl = (process.env.PUBLIC_FRONTEND_URL || '').replace(/\/+$/, '');
const expectedCommit = (process.env.EXPECTED_COMMIT || '').trim();
const maxAttempts = Number(process.env.SMOKE_RETRIES || 12);
const delayMs = Number(process.env.SMOKE_DELAY_MS || 10000);

if (!apiUrl) {
  console.error('Error: define PUBLIC_API_URL o pásala como primer argumento.');
  process.exit(1);
}

const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

async function fetchJsonWithRetry(url, label, predicate) {
  let lastError = null;
  for (let attempt = 1; attempt <= maxAttempts; attempt++) {
    try {
      const res = await fetch(url, { signal: AbortSignal.timeout(15000) });
      if (res.ok) {
        const data = await res.json();
        if (!predicate || predicate(data)) {
          console.log(`[OK] ${label} (${res.status}) en intento ${attempt}`);
          return data;
        }
        lastError = new Error(`Respuesta aún no refleja el despliegue esperado: ${JSON.stringify(data)}`);
      } else {
        lastError = new Error(`HTTP ${res.status} en ${url}`);
      }
    } catch (err) {
      lastError = err;
    }
    if (attempt < maxAttempts) {
      console.log(
        `[WAIT] ${label} intento ${attempt}/${maxAttempts} falló (${lastError.message}); reintentando en ${delayMs / 1000}s...`,
      );
      await sleep(delayMs);
    }
  }
  throw lastError;
}

async function run() {
  console.log(`Ejecutando smoke test contra API: ${apiUrl}`);

  const health = await fetchJsonWithRetry(`${apiUrl}/health`, 'GET /health');
  if (health?.status !== 'ok') {
    throw new Error(`Respuesta inesperada en /health: ${JSON.stringify(health)}`);
  }

  const version = await fetchJsonWithRetry(
    `${apiUrl}/version`,
    'GET /version',
    (data) =>
      !expectedCommit ||
      (typeof data?.commit === 'string' &&
        data.commit.startsWith(expectedCommit.slice(0, 7))),
  );
  console.log(
    `[INFO] Backend version=${version?.version ?? 'unknown'} commit=${version?.commit ?? 'unknown'}`,
  );

  const catalog = await fetchJsonWithRetry(
    `${apiUrl}/api/catalog/room-types`,
    'GET /api/catalog/room-types',
  );
  if (!Array.isArray(catalog) || catalog.length === 0) {
    throw new Error('GET /api/catalog/room-types no devolvió tipos de habitación.');
  }
  console.log(`[OK] Catálogo operativo con ${catalog.length} tipo(s) de habitación.`);

  if (frontendUrl) {
    const res = await fetch(frontendUrl, { signal: AbortSignal.timeout(15000) });
    if (!res.ok) {
      throw new Error(`Frontend ${frontendUrl} respondió HTTP ${res.status}`);
    }
    console.log(`[OK] Frontend público responde HTTP ${res.status} (${frontendUrl})`);
  }

  console.log('Smoke test completado con éxito.');
}

run().catch((err) => {
  console.error(`[FAIL] Smoke test falló: ${err.message}`);
  process.exit(1);
});
