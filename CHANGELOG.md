# Changelog

Todos los cambios relevantes de este proyecto se documentan aquí.
El formato sigue [Keep a Changelog](https://keepachangelog.com/es-ES/1.1.0/)
y el proyecto usa [Versionado Semántico](https://semver.org/lang/es/).

## [Unreleased]

### Añadido
- Disponibilidad de habitaciones por rango de fechas (RF-02).
- Reservas con validación de fechas, capacidad y solapamiento, recargo de temporada alta, código único, estados y cancelación (RF-03).
- Control de concurrencia en reservas con prueba automática (RF-09).
- Inventario de habitaciones: CRUD de tipos y habitaciones con estados operativos (RF-04).
- Endpoints operativos `/health`, `/version` y `/metrics`.
- Pipeline de integración continua (lint, pruebas con cobertura, e2e y build del frontend).
- Flujo de release por etiqueta `v*` con `.zip`, `SHA256SUMS.txt` y notas.
- Migraciones SQL versionadas y datos semilla de PostgreSQL (3 tipos, 15 habitaciones y dotación), con CLI `db:migrate`, `db:seed` y `db:status` (RF-08).
