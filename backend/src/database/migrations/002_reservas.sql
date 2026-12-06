-- 002 · Reservas (RF-03, RF-09)
-- La restricción de exclusión impide, a nivel de base de datos, que dos
-- reservas activas (Pendiente, Confirmada o En curso) de la misma habitación
-- tengan fechas solapadas. Es la garantía final de RF-09: aunque dos
-- transacciones lleguen a la vez, solo una puede insertarse.

CREATE EXTENSION IF NOT EXISTS btree_gist;

CREATE TABLE reservations (
  id                    TEXT PRIMARY KEY,
  code                  TEXT        NOT NULL UNIQUE,
  room_id               TEXT        NOT NULL REFERENCES rooms (id) ON DELETE RESTRICT,
  guest_name            TEXT        NOT NULL,
  guest_email           TEXT        NOT NULL,
  guests                INTEGER     NOT NULL CHECK (guests > 0),
  check_in              DATE        NOT NULL,
  check_out             DATE        NOT NULL,
  nights                INTEGER     NOT NULL CHECK (nights > 0),
  base_rate             INTEGER     NOT NULL CHECK (base_rate >= 0),
  high_season_surcharge INTEGER     NOT NULL DEFAULT 0 CHECK (high_season_surcharge >= 0),
  total_amount          INTEGER     NOT NULL CHECK (total_amount >= 0),
  status                TEXT        NOT NULL DEFAULT 'PENDIENTE'
    CHECK (status IN ('PENDIENTE', 'CONFIRMADA', 'EN_CURSO', 'FINALIZADA', 'CANCELADA')),
  cancellation_fee      INTEGER     NOT NULL DEFAULT 0 CHECK (cancellation_fee >= 0),
  created_at            TIMESTAMPTZ NOT NULL DEFAULT now(),
  cancelled_at          TIMESTAMPTZ,
  CONSTRAINT reservations_dates_check CHECK (check_out > check_in),
  CONSTRAINT reservations_no_overlap EXCLUDE USING gist (
    room_id WITH =,
    daterange(check_in, check_out, '[)') WITH &&
  ) WHERE (status IN ('PENDIENTE', 'CONFIRMADA', 'EN_CURSO'))
);

CREATE INDEX reservations_room_dates_idx ON reservations (room_id, check_in, check_out);
CREATE INDEX reservations_status_idx ON reservations (status);
CREATE INDEX reservations_guest_email_idx ON reservations (lower(guest_email));
