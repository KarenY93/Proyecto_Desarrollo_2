# Changelog

Todos los cambios relevantes de este proyecto se documentan aquí.
El formato sigue [Keep a Changelog](https://keepachangelog.com/es-ES/1.1.0/)
y el proyecto usa [Versionado Semántico](https://semver.org/lang/es/).

## [Unreleased]

## [1.0.1] - 2026-12-11

### Añadido
- Imágenes `.webp` del Hotel Bahía (Estándar, Doble Superior, Suite Bahía y panorámica de inicio de sesión) en `frontend/public/images/`.
- Declaración en `README.md` de los 7 recursos visuales generados con Gemini.

### Corregido
- Resolución de rutas relativas `.webp` en `RoomImageComponent` y en las pantallas de autenticación para compatibilidad con el `base-href` de GitHub Pages.

## [1.0.0] - 2026-12-11

### Añadido
- Despliegue continuo en la nube (`.github/workflows/deploy.yml`): publicación de imagen del backend en GHCR con etiquetas inmutables (nunca `latest`), despliegue automático en Render conectado a Neon PostgreSQL, publicación del frontend estático en GitHub Pages y smoke test público (`scripts/smoke-test.mjs`).
- Workflow manual de recuperación (`.github/workflows/rollback.yml`, `workflow_dispatch`) verificado contra producción para restaurar etiquetas anteriores en GHCR con validación de salud y resumen de auditoría.
- Registro público de huéspedes (`/register`), recuperación de contraseña con código temporal de 6 dígitos (`/recover-password`) y códigos de invitación de un solo uso desde `/users` para dar de alta recepcionistas y administradores.
- Footer multi-columna informativo (con versión y commit en ejecución) y barra de desplazamiento personalizada integrada al contenedor principal.
- Documentación operativa completa en `README.md` con URLs públicas, guía de Docker Compose, CI/CD, rollback, monitor externo y declaración de uso de IA.

### Cambiado
- Autenticación simplificada a usuario o correo y contraseña, eliminando la obligatoriedad de sufijos (`.H`, `.R`, `.A`) y conectando `/users` al backend real (`/api/auth/users`, `/api/auth/invites`).
- Mejoras de accesibilidad, contraste en modo claro y oscuro, placeholders adaptados al tema oscuro y transiciones suaves en el carrusel de imágenes.

## [0.2.0] - 2026-12-11

### Añadido
- Interfaz completa del catálogo con filtros y nuevo inicio con carrusel y habitaciones destacadas (RF-01).
- Pantalla de nueva reserva con calendarios mensuales, barra de pasos y flujo completo de reserva del huésped con pantalla Mis reservas y cancelación 48 h (RF-02, RF-03).
- Pantalla de gestión de habitaciones, tipos y estados operativos en `/rooms` (RF-04).
- Pantalla de inventario, dotación por habitación, consumos de minibar y alertas de stock bajo en `/inventory` (RF-05).
- Pantalla de recepción con check-in, check-out, cambio de habitación, cuenta de estadía y descarga de PDF en `/reception` (RF-06).
- Panel administrativo en `/reports` con gráficas de ocupación diaria, ingresos por mes y reservas por estado (RF-07).
- Pantallas adicionales de Ofertas (`/offers`) y Gestión de usuarios por rol (`/users`).
- Autenticación JWT por rol en el backend (`/api/auth/login`, `/api/auth/me`, `/api/auth/users`) con `JwtAuthGuard` y `RolesGuard` (RF-08).
- Registros JSON estructurados en el backend (`JsonLoggerService` y `HttpLoggingInterceptor`).
- ESLint en el frontend y job paralelo `lint-frontend` en `.github/workflows/ci.yml`.
- Dockerfiles por etapas con `HEALTHCHECK` para backend y frontend, y `compose.yaml` para levantar PostgreSQL, API y frontend en local.

### Corregido
- Uso de `APP_CONFIG.apiUrl` en los servicios de disponibilidad y reservas del frontend (eliminando `http://localhost:3000` fijo).
- Limpieza de import sin usar en `frontend/src/app/app.routes.ts`.

## [0.1.0] - 2026-12-07

### Añadido
- Catálogo de tipos de habitación con filtros por fechas, huéspedes, tipo y precio, e imágenes (RF-01).
- Disponibilidad de habitaciones por rango de fechas y calendario mensual de ocupación (RF-02).
- Reservas con validación de fechas, capacidad y solapamiento, recargo de temporada alta, código único, estados y cancelación (RF-03).
- Inventario de habitaciones: CRUD de tipos y habitaciones con estados operativos; en mantenimiento no se puede reservar (RF-04).
- Dotación por habitación: existencias, minibar con cargo a la reserva y alerta de existencias bajas (RF-05).
- Recepción: check-in, check-out, cambio de habitación y cuenta de la estadía en PDF (RF-06).
- Control de concurrencia en reservas con prueba automática (RF-09).
- Migraciones SQL y datos semilla de PostgreSQL, con restricción que impide reservas solapadas (RF-08).
- Persistencia de la API en PostgreSQL: carga al arrancar y respaldo de cada cambio.
- Endpoints operativos `/health`, `/version` y `/metrics`.
- Base de la interfaz: barra por rol, login, tema y versión.
- Pipeline de integración continua (lint, pruebas con cobertura, e2e y build del frontend).
- Pruebas e2e del flujo completo de hospedaje.
- Flujo de release por etiqueta `v*` con `.zip`, `SHA256SUMS.txt` y notas.

### Cambiado
- Las rutas del inventario pasan de `/inventory` a `/api/inventory`.