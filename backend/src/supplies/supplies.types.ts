export type SupplyCategory = 'TOALLA' | 'KIT' | 'MINIBAR';

export interface SupplyItem {
  id: string;
  name: string;
  category: SupplyCategory;
  /** Precio de venta en COP. Solo se cobra en artículos del minibar. */
  unitPrice: number;
  /** Con esta cantidad o menos se genera alerta de existencias bajas. */
  minStock: number;
  /** Cantidad con la que se dota cada habitación. */
  defaultStock: number;
}

export interface StockLine {
  itemId: string;
  name: string;
  category: SupplyCategory;
  quantity: number;
  minStock: number;
  unitPrice: number;
  lowStock: boolean;
}

export interface RoomSupplies {
  roomId: string;
  roomNumber: string;
  lowStockCount: number;
  lines: StockLine[];
}

export interface MinibarConsumption {
  id: string;
  reservationId: string;
  roomId: string;
  itemId: string;
  itemName: string;
  quantity: number;
  unitPrice: number;
  total: number;
  createdAt: string;
}

export interface MinibarConsumptionResult {
  consumption: MinibarConsumption;
  remaining: number;
  lowStock: boolean;
}

export interface ReservationCharges {
  reservationId: string;
  consumptions: MinibarConsumption[];
  total: number;
}

export interface LowStockAlert {
  roomId: string;
  roomNumber: string;
  itemId: string;
  itemName: string;
  quantity: number;
  minStock: number;
}
