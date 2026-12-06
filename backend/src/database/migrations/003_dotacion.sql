-- 003 · Dotación y minibar (RF-05)

CREATE TABLE supply_items (
  id            TEXT PRIMARY KEY,
  name          TEXT    NOT NULL UNIQUE,
  category      TEXT    NOT NULL CHECK (category IN ('TOALLA', 'KIT', 'MINIBAR')),
  unit_price    INTEGER NOT NULL DEFAULT 0 CHECK (unit_price >= 0), -- COP, solo se cobra el minibar
  min_stock     INTEGER NOT NULL CHECK (min_stock >= 0),
  default_stock INTEGER NOT NULL CHECK (default_stock >= 0)
);

CREATE TABLE room_stock (
  room_id  TEXT    NOT NULL REFERENCES rooms (id) ON DELETE CASCADE,
  item_id  TEXT    NOT NULL REFERENCES supply_items (id) ON DELETE RESTRICT,
  quantity INTEGER NOT NULL CHECK (quantity >= 0),
  PRIMARY KEY (room_id, item_id)
);

CREATE TABLE minibar_consumptions (
  id             TEXT PRIMARY KEY,
  reservation_id TEXT        NOT NULL REFERENCES reservations (id) ON DELETE RESTRICT,
  room_id        TEXT        NOT NULL REFERENCES rooms (id) ON DELETE RESTRICT,
  item_id        TEXT        NOT NULL REFERENCES supply_items (id) ON DELETE RESTRICT,
  item_name      TEXT        NOT NULL,
  quantity       INTEGER     NOT NULL CHECK (quantity > 0),
  unit_price     INTEGER     NOT NULL CHECK (unit_price >= 0),
  total          INTEGER     NOT NULL CHECK (total >= 0),
  created_at     TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX minibar_consumptions_reservation_idx ON minibar_consumptions (reservation_id);
