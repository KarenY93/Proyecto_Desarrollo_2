# Changelog

Todos los cambios relevantes de este proyecto se documentan aquí.
El formato sigue [Keep a Changelog](https://keepachangelog.com/es-ES/1.1.0/)
y el proyecto usa [Versionado Semántico](https://semver.org/lang/es/).

## [Unreleased]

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