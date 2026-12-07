# Base de datos (PostgreSQL)

Esquema versionado con migraciones SQL y datos semilla. Los archivos viven en
`backend/src/database/` y `nest build` los copia a `dist/database/`.

## Comandos

```bash
cd backend
export DATABASE_URL=postgresql://hotel:hotel@localhost:5432/hotel   # ver .env.example
npm run build
npm run db:migrate   # aplica las migraciones pendientes
npm run db:seed      # carga 3 tipos, 15 habitaciones y la dotación base
npm run db:status    # lista qué migraciones están aplicadas
npm run db:setup     # migrate + seed
```

En Neon la URL lleva `?sslmode=require` (o `DATABASE_SSL=true`). La URL es un
secreto: va en variables de entorno de Render y de GitHub, nunca en el repo.

## Reglas para migraciones

- Los archivos se llaman `NNN_descripcion.sql` y se aplican en orden.
- **Nunca se edita una migración ya aplicada**: el CLI compara el checksum y aborta. Se crea una nueva.
- Compatibilidad hacia atrás (rollback de versión): solo cambios aditivos (tablas o columnas nuevas, con valor por defecto o nulas). Renombrar o eliminar se hace en dos releases.
- Cada migración corre en una transacción; si falla, no queda a medias.
- Un advisory lock evita que dos despliegues migren a la vez.
- La semilla es idempotente (`ON CONFLICT DO NOTHING`): se puede correr en producción sin duplicar datos.

## Esquema

| Migración | Tablas |
|-----------|--------|
| `001_catalogo_habitaciones` | `room_types`, `rooms` |
| `002_reservas` | `reservations` (con exclusión de solapamientos) |
| `003_dotacion` | `supply_items`, `room_stock`, `minibar_consumptions` |

RF-09: la restricción `reservations_no_overlap` (`EXCLUDE USING gist` sobre
habitación + rango de fechas, solo para estados Pendiente, Confirmada y En
curso) hace que la base de datos rechace la segunda de dos reservas
simultáneas del mismo rango, aunque falle el bloqueo en memoria.

## Pruebas

`src/database/database.integration.spec.ts` corre contra un PostgreSQL real y se
omite si no existe `TEST_DATABASE_URL`:

```bash
TEST_DATABASE_URL=postgresql://hotel:hotel@localhost:5432/hotel_test npm test
```

`seed-consistency.spec.ts` verifica que la semilla SQL coincida con la semilla
en memoria (`HotelStoreService`, `SuppliesStoreService`).

## Persistencia de la API

La API trabaja con el estado en memoria y lo respalda en PostgreSQL: al arrancar
carga los datos de la base (si está vacía, la siembra con la semilla) y cada
cambio se guarda en segundo plano, en orden y en transacciones. Sin
`DATABASE_URL` funciona solo en memoria (pruebas y CI).

- Pensado para **una sola instancia** de la API (plan gratuito de Render).
- Al recibir SIGTERM la API vacía la cola de escrituras antes de cerrar.
- La restricción `reservations_no_overlap` sigue como respaldo de RF-09.
- Comando de arranque en producción: `npm run db:migrate && npm run start:prod`.