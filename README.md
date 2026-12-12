# Hotel Bahía · Sistema de Gestión Hotelera

Aplicación web para la gestión integral del **Hotel Bahía** (catálogo, disponibilidad, reservas con control de concurrencia, inventario de habitaciones, dotación y minibar, recepción con cuenta en PDF y panel administrativo), construida con **NestJS**, **Angular 19** y **PostgreSQL**, con integración y despliegue continuo en la nube.

> Proyecto Final · 750021C Desarrollo de Software II · Universidad del Valle · Sede Tuluá.

---

## URLs públicas y monitoreo

- **Frontend (GitHub Pages):** https://kareny93.github.io/Proyecto_Desarrollo_2/
- **Backend API (Render):** https://proyecto-desarrollo-2-backend-sha-2f7e5ea.onrender.com
- **Healthcheck público:** https://proyecto-desarrollo-2-backend-sha-2f7e5ea.onrender.com/health
- **Versión y commit en ejecución:** https://proyecto-desarrollo-2-backend-sha-2f7e5ea.onrender.com/version y pie de página del frontend
- **Métricas:** https://proyecto-desarrollo-2-backend-sha-2f7e5ea.onrender.com/metrics
- **Monitor externo de disponibilidad:** Monitor HTTP configurado en **UptimeRobot** consultando `GET /health` cada 5 minutos con alerta por correo ante respuestas distintas de `200 OK`.

---

## Requerimientos cubiertos

| RF | Módulo | Backend | Frontend |
|---|---|---|---|
| **RF-01** | Catálogo con filtros e imágenes | `/api/catalog` | `/catalog` e inicio (`/`) |
| **RF-02** | Disponibilidad y calendario mensual | `/api/availability` | `/availability` y `/booking` |
| **RF-03** | Reservas, temporada alta y cancelación 48 h | `/api/reservations` | `/booking`, `/reservations`, `/my-reservations` |
| **RF-04** | Inventario de tipos y habitaciones | `/api/inventory` | `/rooms` |
| **RF-05** | Dotación, minibar y alertas de stock bajo | `/api/supplies` | `/inventory` |
| **RF-06** | Recepción: check-in, check-out, cambio de hab., PDF | `/api/reception` | `/reception` |
| **RF-07** | Panel administrativo (ocupación, ingresos, estados) | `/api/availability/calendar`, `/api/reservations` | `/reports` |
| **RF-08** | Seguridad por rol y PostgreSQL (migraciones + semilla) | `/api/auth` (JWT, registro, recuperación, invitaciones), `src/database`, `src/persistence` | `AuthService`, `roleGuard`, `/login`, `/register`, `/recover-password`, `/users` |
| **RF-09** | Concurrencia en reservas simultáneas | Exclusión `EXCLUDE gist` + pruebas | Manejo de conflictos `409` |

---

## Ejecución en local

### Opción 1: Con Docker Compose (recomendado)

Levanta PostgreSQL 16 (con migraciones y datos semilla automáticos al arrancar la API), el backend y el frontend:

```bash
docker compose up --build
```

- Frontend: `http://localhost:4200`
- Backend API: `http://localhost:3000` (`http://localhost:3000/health`)
- PostgreSQL: `localhost:5432`

Para detener y limpiar contenedores:

```bash
docker compose down
```

### Opción 2: Sin Docker (modo desarrollo)

```bash
# Terminal 1 · Backend
cd backend
npm ci --legacy-peer-deps
npm run start:dev

# Terminal 2 · Frontend
cd frontend
npm ci
npm start
```

Cuentas iniciales de prueba (contraseña por defecto `bahia123`, configurable con `DEMO_USER_PASSWORD`):
- **Administrador:** `admin` (`admin@hotelbahia.co`)
- **Recepcionista:** `rosa` (`rosa.recepcion@hotelbahia.co`)
- **Huésped:** `ana` (`ana.perez@correo.com`)

También está habilitado el registro público de huéspedes (`/register`), la recuperación de contraseña con código temporal (`/recover-password`) y la generación de códigos de invitación de un solo uso desde `/users` para dar de alta nuevos recepcionistas.

---

## Pruebas y verificación local

```bash
# Backend: lint, pruebas unitarias con cobertura (>= 70 % ramas), e2e y build
cd backend
npm run lint
npm run test:cov
npm run test:e2e
npm run build

# Frontend: lint, build y pruebas unitarias
cd frontend
npm run lint
npm run build
npx ng test --watch=false --browsers=ChromeHeadless
```

---

## Integración y despliegue continuo (CI/CD)

- **CI (`.github/workflows/ci.yml`):** se ejecuta en cada push y PR hacia `main` con trabajos paralelos (`lint-backend`, `test-backend`, `test-e2e-backend`, `lint-frontend` y `build-frontend`).
- **CD (`.github/workflows/deploy.yml`):** en cada merge a `main`:
  1. Construye la imagen multi-etapa del backend (usuario sin privilegios `node` y `HEALTHCHECK`) y la publica en **GHCR** con etiquetas inmutables (`sha-<commit>` y `v<version>-<commit>`, **nunca `latest`**).
  2. Actualiza y despliega la imagen en **Render** (conectado a **Neon PostgreSQL** vía `DATABASE_URL`).
  3. Compila el frontend inyectando `config.json` en tiempo de ejecución y lo publica en **GitHub Pages**.
  4. Ejecuta el **smoke test** (`scripts/smoke-test.mjs`) contra `/health`, `/version`, `/api/catalog` y la URL pública del frontend.

### Secretos requeridos (nunca en el repositorio)

Configurar en **GitHub → Settings → Secrets and variables → Actions**:
- `PUBLIC_API_URL`: URL pública del backend en Render (ej. `https://hotel-bahia-api.onrender.com`).
- `RENDER_API_KEY` y `RENDER_SERVICE_ID` *(recomendado para actualizar etiquetas inmutables y hacer rollback automático)*, o `RENDER_DEPLOY_HOOK_URL` como respaldo.

Configurar en **Render → Environment Variables**:
- `DATABASE_URL`: cadena de conexión de **Neon PostgreSQL** con `?sslmode=require`.
- `NODE_ENV=production`.

---

## Recuperación (Rollback)

El workflow manual **Rollback Production** (`.github/workflows/rollback.yml`, disparado con `workflow_dispatch`) permite volver a desplegar una imagen anterior publicada en GHCR:

1. Ir a **GitHub → Actions → Rollback Production → Run workflow**.
2. Ingresar `image_tag` (etiqueta inmutable en GHCR, por ejemplo `sha-444c8bb`; no se permite `latest`) y `reason`.
3. El workflow verifica que la imagen exista en GHCR, actualiza el servicio en Render, dispara el despliegue y ejecuta el smoke test contra `/health` y `/version`.
4. Las migraciones SQL en `backend/src/database/migrations/` están diseñadas para ser compatibles hacia atrás y ejecutarse de forma idempotente.

---

## Cómo se entrega una versión

1. Todo cambio entra a `main` por pull request revisado, con el CI en verde.
2. En un PR `chore(release)`: `[Unreleased]` del `CHANGELOG.md` pasa a `[X.Y.Z] - fecha`, y se sube la versión con `npm version X.Y.Z --no-git-tag-version` dentro de `backend/`.
3. Con `main` actualizado se crea la etiqueta y se sube: `git tag -a vX.Y.Z -m "Release X.Y.Z"` y `git push origin vX.Y.Z`.
4. El workflow **Release** valida que la etiqueta sea SemVer, corre lint, pruebas y builds, genera `hotel-bahia-X.Y.Z.zip` y `SHA256SUMS.txt` y publica la release con las notas del CHANGELOG.
5. Para verificar la descarga: `sha256sum -c SHA256SUMS.txt`.

Versionado: `MAJOR.MINOR.PATCH`. Mientras sea `0.y.z` el sistema está en construcción; `1.0.0` es la versión de la sustentación.

---

## Declaración de uso de IA

En cumplimiento de las observaciones del curso, el equipo declara que se utilizaron asistentes de inteligencia artificial (Claude y Antigravity/Gemini) como apoyo durante el desarrollo para:

- Redacción inicial y refactorización de componentes Angular, servicios, estilos responsivos y pruebas unitarias.
- Diseño y verificación de migraciones SQL, Dockerfiles multi-etapa, `compose.yaml` y workflows de GitHub Actions (`deploy.yml`, `rollback.yml`, `ci.yml`).
- Generación con **Gemini** de las 7 imágenes ilustrativas del Hotel Bahía en formato `.webp` (6 fotografías de las habitaciones Estándar, Doble Superior y Suite Bahía, más la panorámica de la pantalla de inicio de sesión en `frontend/public/images/`).
- Revisión de código, auditoría de ramas y redacción de documentación técnica.

Todo el código generado fue revisado, probado localmente y validado en el repositorio por los integrantes del equipo, quienes conocen y pueden explicar la arquitectura y cada archivo del proyecto.
