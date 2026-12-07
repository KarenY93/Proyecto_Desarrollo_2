/** Tipo de habitación tal como lo devuelve GET /api/catalog/room-types. */
export interface RoomTypeItem {
  id: string;
  name: string;
  description: string;
  capacity: number;
  baseRate: number;
  amenities: string[];
  imageUrls: string[];
  /** Solo viene cuando la consulta incluye fechas. */
  availableRooms?: number;
}

export interface CatalogFilters {
  checkIn: string;
  checkOut: string;
  guests: number | null;
  roomTypeId: string;
  minPrice: number | null;
  maxPrice: number | null;
}

export const EMPTY_FILTERS: CatalogFilters = {
  checkIn: '',
  checkOut: '',
  guests: null,
  roomTypeId: '',
  minPrice: null,
  maxPrice: null,
};

const copFormat = new Intl.NumberFormat('es-CO', {
  style: 'currency',
  currency: 'COP',
  maximumFractionDigits: 0,
});

export function formatCop(value: number): string {
  return copFormat.format(value);
}

/** Valida los filtros antes de llamar al backend; devuelve el mensaje de error o null. */
export function validateFilters(f: CatalogFilters): string | null {
  if (!!f.checkIn !== !!f.checkOut) {
    return 'Selecciona la fecha de entrada y la de salida.';
  }
  if (f.checkIn && f.checkOut <= f.checkIn) {
    return 'La fecha de salida debe ser posterior a la de entrada.';
  }
  if (
    f.minPrice !== null &&
    f.maxPrice !== null &&
    f.minPrice > f.maxPrice
  ) {
    return 'El precio mínimo no puede ser mayor que el máximo.';
  }
  return null;
}
