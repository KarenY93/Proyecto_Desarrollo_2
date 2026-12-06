-- 001 · Catálogo de habitaciones (RF-01, RF-04)
-- Tipos de habitación y habitaciones con estado operativo.

CREATE TABLE room_types (
  id          TEXT PRIMARY KEY,
  name        TEXT        NOT NULL UNIQUE,
  description TEXT        NOT NULL DEFAULT '',
  capacity    INTEGER     NOT NULL CHECK (capacity > 0),
  base_rate   INTEGER     NOT NULL CHECK (base_rate >= 0), -- COP por noche
  amenities   TEXT[]      NOT NULL DEFAULT '{}',
  image_urls  TEXT[]      NOT NULL DEFAULT '{}',
  created_at  TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE rooms (
  id           TEXT PRIMARY KEY,
  number       TEXT        NOT NULL UNIQUE,
  floor        INTEGER     NOT NULL,
  room_type_id TEXT        NOT NULL REFERENCES room_types (id) ON DELETE RESTRICT,
  status       TEXT        NOT NULL DEFAULT 'DISPONIBLE'
    CHECK (status IN ('DISPONIBLE', 'OCUPADA', 'EN_LIMPIEZA', 'EN_MANTENIMIENTO')),
  created_at   TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX rooms_room_type_id_idx ON rooms (room_type_id);
CREATE INDEX rooms_status_idx ON rooms (status);
