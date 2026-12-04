export interface Item {
  id: string;
  sku: string;
  name: string;
  category:
    "Raw Materials" | "WIP" | "Finished Goods" | "Packaging" | "Consumables";
  unitOfMeasure: string;
  minStock: number;
  maxStock: number;
  unitCost: number;
  currentStock: number;
  totalValue: number;
}

export interface BinStock {
  itemId: string;
  quantity: number;
  reservedQty: number;
  lastUpdated: string;
}

export interface Bin {
  id: string;
  name: string;
  stock: BinStock[];
}

export interface StorageLocation {
  id: string;
  name: string; // e.g. "Aisle A", "Row 1", "Section C"
  bins: Bin[];
}

export interface Warehouse {
  id: string;
  name: string;
  code: string;
  location: string;
  capacity: number; // capacity percentage (0-100)
  locations: StorageLocation[];
}

export interface StockReservation {
  id: string;
  itemId: string;
  binId: string;
  quantity: number;
  referenceType: "SO" | "WO";
  referenceId: string;
  status: "ACTIVE" | "RELEASED";
  createdAt: string;
}

export interface InventoryTransaction {
  id: string;
  type: "IN" | "OUT" | "TRANSFER" | "ADJUSTMENT";
  source: string;
  itemId: string;
  itemName: string;
  sku: string;
  warehouseId: string;
  warehouseName: string;
  locationId: string;
  binId: string;
  quantity: number;
  cost?: number;
  referenceType: "PO" | "SO" | "WO" | "MANUAL";
  referenceId: string;
  timestamp: string;
  notes?: string;
}

export interface InventoryTransfer {
  id: string;
  fromWarehouseId: string;
  fromWarehouseName: string;
  fromBinId: string;
  toWarehouseId: string;
  toWarehouseName: string;
  toBinId: string;
  itemId: string;
  itemName: string;
  sku: string;
  quantity: number;
  date: string;
  status: "Draft" | "Pending" | "Completed" | "Cancelled";
  trackingNumber?: string;
}

export interface CycleCountItem {
  binId: string;
  itemId: string;
  itemName: string;
  sku: string;
  systemQty: number;
  physicalQty: number;
  variance: number; // physicalQty - systemQty
  unitCost: number;
  varianceValue: number; // variance * unitCost
}

export interface CycleCount {
  id: string;
  warehouseId: string;
  warehouseName: string;
  date: string;
  status: "Pending Count" | "Pending Approval" | "Approved" | "Rejected";
  items: CycleCountItem[];
}

export interface InventoryData {
  items: Item[];
  warehouses: Warehouse[];
  reservations: StockReservation[];
  transactions: InventoryTransaction[];
  transfers: InventoryTransfer[];
  cycleCounts: CycleCount[];
}
