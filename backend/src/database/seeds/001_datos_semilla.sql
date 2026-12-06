-- Datos semilla de Hotel Bahía (RF-08): 3 tipos de habitación, 15 habitaciones
-- y la dotación base. Es idempotente: se puede ejecutar varias veces (también
-- en producción) sin duplicar ni pisar datos que ya existan.
-- Los IDs coinciden con los de HotelStoreService y SuppliesStoreService.

INSERT INTO room_types (id, name, description, capacity, base_rate, amenities, image_urls) VALUES
  ('type-estandar', 'Estándar',
   'Habitación cómoda con vista a los jardines del hotel.',
   2, 180000,
   ARRAY['Wi-Fi', 'Aire acondicionado', 'TV', 'Baño privado'],
   ARRAY['/images/rooms/estandar-1.jpg', '/images/rooms/estandar-2.jpg']),
  ('type-doble-superior', 'Doble Superior',
   'Amplia habitación ideal para familias o viajes de trabajo.',
   4, 280000,
   ARRAY['Wi-Fi', 'Aire acondicionado', 'TV 50"', 'Minibar', 'Balcón'],
   ARRAY['/images/rooms/doble-superior-1.jpg', '/images/rooms/doble-superior-2.jpg']),
  ('type-suite-bahia', 'Suite Bahía',
   'Suite panorámica con vista al mar y sala privada.',
   6, 450000,
   ARRAY['Wi-Fi', 'Aire acondicionado', 'Smart TV 65"', 'Minibar', 'Jacuzzi', 'Vista al mar'],
   ARRAY['/images/rooms/suite-bahia-1.jpg', '/images/rooms/suite-bahia-2.jpg'])
ON CONFLICT (id) DO NOTHING;

INSERT INTO rooms (id, number, floor, room_type_id, status) VALUES
  -- Piso 1: Estándar
  ('room-101', '101', 1, 'type-estandar', 'DISPONIBLE'),
  ('room-102', '102', 1, 'type-estandar', 'DISPONIBLE'),
  ('room-103', '103', 1, 'type-estandar', 'DISPONIBLE'),
  ('room-104', '104', 1, 'type-estandar', 'EN_LIMPIEZA'),
  ('room-105', '105', 1, 'type-estandar', 'EN_MANTENIMIENTO'),
  -- Piso 2: Doble Superior
  ('room-201', '201', 2, 'type-doble-superior', 'DISPONIBLE'),
  ('room-202', '202', 2, 'type-doble-superior', 'DISPONIBLE'),
  ('room-203', '203', 2, 'type-doble-superior', 'DISPONIBLE'),
  ('room-204', '204', 2, 'type-doble-superior', 'DISPONIBLE'),
  ('room-205', '205', 2, 'type-doble-superior', 'DISPONIBLE'),
  -- Piso 3: Suite Bahía
  ('room-301', '301', 3, 'type-suite-bahia', 'DISPONIBLE'),
  ('room-302', '302', 3, 'type-suite-bahia', 'DISPONIBLE'),
  ('room-303', '303', 3, 'type-suite-bahia', 'DISPONIBLE'),
  ('room-304', '304', 3, 'type-suite-bahia', 'DISPONIBLE'),
  ('room-305', '305', 3, 'type-suite-bahia', 'DISPONIBLE')
ON CONFLICT (id) DO NOTHING;

INSERT INTO supply_items (id, name, category, unit_price, min_stock, default_stock) VALUES
  ('item-toalla-bano', 'Toalla de baño', 'TOALLA', 0, 2, 4),
  ('item-toalla-mano', 'Toalla de mano', 'TOALLA', 0, 2, 4),
  ('item-kit-aseo', 'Kit de aseo', 'KIT', 0, 2, 4),
  ('item-agua', 'Agua 600 ml', 'MINIBAR', 4000, 2, 6),
  ('item-gaseosa', 'Gaseosa', 'MINIBAR', 6000, 2, 6),
  ('item-snack', 'Snack', 'MINIBAR', 8000, 2, 4),
  ('item-cerveza', 'Cerveza', 'MINIBAR', 10000, 2, 4)
ON CONFLICT (id) DO NOTHING;

-- Dotación inicial por habitación. El minibar solo se instala en los tipos que
-- lo incluyen entre sus amenidades (misma regla que SuppliesService).
INSERT INTO room_stock (room_id, item_id, quantity)
SELECT r.id, s.id, s.default_stock
FROM rooms r
JOIN room_types t ON t.id = r.room_type_id
CROSS JOIN supply_items s
WHERE s.category <> 'MINIBAR'
   OR EXISTS (SELECT 1 FROM unnest(t.amenities) a WHERE lower(a) = 'minibar')
ON CONFLICT (room_id, item_id) DO NOTHING;
