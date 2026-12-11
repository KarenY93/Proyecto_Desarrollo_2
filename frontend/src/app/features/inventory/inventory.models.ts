export type SupplyCategory = 'TOALLA' | 'KIT' | 'MINIBAR';

export const SUPPLY_CATEGORY_LABELS: Record<SupplyCategory, string> = {
  TOALLA: 'Toallas',
  KIT: 'Kit',
  MINIBAR: 'Minibar',
};

export interface SupplyItem {
  id: string;
  name: string;
  category: SupplyCategory;
  unitPrice: number;
  minStock: number;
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

export interface InventoryRoom {
  id: string;
  number: string;
  floor: number;
  roomTypeId: string;
  status: string;
}

export interface UpdateSupplyItemPayload {
  minStock?: number;
  unitPrice?: number;
}
