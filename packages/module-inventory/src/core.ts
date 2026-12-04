import {
  InventoryData,
  Item,
  Warehouse,
  StorageLocation,
  Bin,
  InventoryTransaction,
  InventoryTransfer,
  CycleCount,
  CycleCountItem,
  BinStock,
  StockReservation,
} from "./types";

import initialData from "./inventory_data.json";

function getTodayDate(): string {
  return new Date().toISOString().split("T")[0] ?? "";
}

// Initial mock database store in relational format loaded from JSON
let store: InventoryData = JSON.parse(
  JSON.stringify(initialData),
) as InventoryData;

export class InventoryCore {
  public static getInventoryData(): InventoryData {
    // 1. Calculate currentStock for items by summing BinStock quantities across all bins
    const stockMap: { [itemId: string]: number } = {};
    store.items.forEach((item) => {
      stockMap[item.id] = 0;
    });

    store.warehouses.forEach((wh) => {
      wh.locations.forEach((loc) => {
        loc.bins.forEach((bin) => {
          bin.stock.forEach((entry) => {
            const currentVal = stockMap[entry.itemId];
            if (currentVal !== undefined) {
              stockMap[entry.itemId] = currentVal + entry.quantity;
            } else {
              stockMap[entry.itemId] = entry.quantity;
            }
          });
        });
      });
    });

    const updatedItems = store.items.map((item) => {
      const currentStock = stockMap[item.id] ?? 0;
      return {
        ...item,
        currentStock,
        totalValue: currentStock * item.unitCost,
      };
    });

    // 2. Recalculate Warehouse Capacity
    const updatedWarehouses = store.warehouses.map((wh) => {
      let totalQty = 0;
      wh.locations.forEach((loc) => {
        loc.bins.forEach((bin) => {
          bin.stock.forEach((entry) => {
            totalQty += entry.quantity;
          });
        });
      });
      // Capacity Limit: Raw/Finished = 5000, WIP = 2000
      const limit = wh.id === "WH-002" ? 2000 : 5000;
      const capacity = Math.min(100, Math.round((totalQty / limit) * 100));
      return {
        ...wh,
        capacity,
      };
    });

    return {
      items: updatedItems,
      warehouses: updatedWarehouses,
      reservations: store.reservations,
      transactions: store.transactions,
      transfers: store.transfers,
      cycleCounts: store.cycleCounts,
    };
  }

  public static addItem(
    item: Omit<Item, "id" | "currentStock" | "totalValue">,
  ): Item {
    const newItem: Item = {
      ...item,
      id: `ITEM-${Math.floor(100 + Math.random() * 900)}`,
      currentStock: 0,
      totalValue: 0,
    };
    store.items = [...store.items, newItem];
    return newItem;
  }

  public static addWarehouse(
    wh: Omit<Warehouse, "id" | "capacity" | "locations">,
  ): Warehouse {
    const newWh: Warehouse = {
      ...wh,
      id: `WH-${Math.floor(100 + Math.random() * 900)}`,
      capacity: 0,
      locations: [],
    };
    store.warehouses = [...store.warehouses, newWh];
    return newWh;
  }

  public static addLocation(
    whId: string,
    name: string,
  ): StorageLocation | null {
    let newLoc: StorageLocation | null = null;
    store.warehouses = store.warehouses.map((wh) => {
      if (wh.id === whId) {
        newLoc = {
          id: `LOC-${Math.floor(100 + Math.random() * 900)}`,
          name,
          bins: [],
        };
        return {
          ...wh,
          locations: [...wh.locations, newLoc],
        };
      }
      return wh;
    });
    return newLoc;
  }

  public static addBin(whId: string, locId: string, name: string): Bin | null {
    let newBin: Bin | null = null;
    store.warehouses = store.warehouses.map((wh) => {
      if (wh.id === whId) {
        const locations = wh.locations.map((loc) => {
          if (loc.id === locId) {
            newBin = {
              id: `BIN-${Math.floor(100 + Math.random() * 900)}`,
              name,
              stock: [],
            };
            return {
              ...loc,
              bins: [...loc.bins, newBin],
            };
          }
          return loc;
        });
        return { ...wh, locations };
      }
      return wh;
    });
    return newBin;
  }

  public static recordStockIn(
    tx: Omit<InventoryTransaction, "id" | "timestamp" | "type" | "cost">,
  ): InventoryTransaction | null {
    const item = store.items.find((i) => i.id === tx.itemId);
    if (!item) return null;

    let whFound = false;
    let locFound = false;
    let binFound = false;

    store.warehouses = store.warehouses.map((wh) => {
      if (wh.id === tx.warehouseId) {
        whFound = true;
        const locations = wh.locations.map((loc) => {
          if (loc.id === tx.locationId) {
            locFound = true;
            const bins = loc.bins.map((bin) => {
              if (bin.id === tx.binId) {
                binFound = true;
                const stock = [...bin.stock];
                const itemStockIndex = stock.findIndex(
                  (entry) => entry.itemId === tx.itemId,
                );

                if (itemStockIndex !== -1) {
                  const existing = stock[itemStockIndex];
                  if (existing) {
                    stock[itemStockIndex] = {
                      ...existing,
                      quantity: existing.quantity + tx.quantity,
                      lastUpdated: getTodayDate(),
                    };
                  }
                } else {
                  stock.push({
                    itemId: tx.itemId,
                    quantity: tx.quantity,
                    reservedQty: 0,
                    lastUpdated: getTodayDate(),
                  });
                }

                return {
                  ...bin,
                  stock,
                };
              }
              return bin;
            });
            return { ...loc, bins };
          }
          return loc;
        });
        return { ...wh, locations };
      }
      return wh;
    });

    if (!whFound || !locFound || !binFound) return null;

    const newTx: InventoryTransaction = {
      ...tx,
      id: `TX-${Math.floor(10000 + Math.random() * 90000)}`,
      type: "IN",
      cost: item.unitCost * tx.quantity,
      timestamp: getTodayDate(),
    };
    store.transactions = [newTx, ...store.transactions];
    return newTx;
  }

  public static recordStockOut(
    tx: Omit<InventoryTransaction, "id" | "timestamp" | "type" | "cost">,
  ): InventoryTransaction | null {
    const item = store.items.find((i) => i.id === tx.itemId);
    if (!item) return null;

    let sufficientStock = false;
    let whFound = false;
    let locFound = false;
    let binFound = false;

    // Check availableQty (quantity - reservedQty) first in relational array to prevent consuming reserved stock
    store.warehouses.forEach((wh) => {
      if (wh.id === tx.warehouseId) {
        wh.locations.forEach((loc) => {
          if (loc.id === tx.locationId) {
            loc.bins.forEach((bin) => {
              if (bin.id === tx.binId) {
                const entry = bin.stock.find((e) => e.itemId === tx.itemId);
                if (entry) {
                  const availableQty = entry.quantity - entry.reservedQty;
                  if (availableQty >= tx.quantity) {
                    sufficientStock = true;
                  }
                }
              }
            });
          }
        });
      }
    });

    if (!sufficientStock) return null;

    // Deduct stock
    store.warehouses = store.warehouses.map((wh) => {
      if (wh.id === tx.warehouseId) {
        whFound = true;
        const locations = wh.locations.map((loc) => {
          if (loc.id === tx.locationId) {
            locFound = true;
            const bins = loc.bins.map((bin) => {
              if (bin.id === tx.binId) {
                binFound = true;
                const stock = bin.stock
                  .map((entry) => {
                    if (entry.itemId === tx.itemId) {
                      return {
                        ...entry,
                        quantity: entry.quantity - tx.quantity,
                        lastUpdated: getTodayDate(),
                      };
                    }
                    return entry;
                  })
                  .filter((entry) => entry.quantity > 0); // Remove entry if stock is 0

                return {
                  ...bin,
                  stock,
                };
              }
              return bin;
            });
            return { ...loc, bins };
          }
          return loc;
        });
        return { ...wh, locations };
      }
      return wh;
    });

    if (!whFound || !locFound || !binFound) return null;

    // Deduct from Reservation Ledger if fulfilling a reservation
    if (tx.referenceType === "SO" || tx.referenceType === "WO") {
      store.reservations = store.reservations.map((res) => {
        if (
          res.itemId === tx.itemId &&
          res.binId === tx.binId &&
          res.referenceType === tx.referenceType &&
          res.referenceId === tx.referenceId &&
          res.status === "ACTIVE"
        ) {
          const nextQty = Math.max(0, res.quantity - tx.quantity);
          return {
            ...res,
            quantity: nextQty,
            status: (nextQty === 0 ? "RELEASED" : "ACTIVE") as any,
          };
        }
        return res;
      });

      // Recalculate and update the reservedQty in BinStock
      let nextReserved = 0;
      store.reservations.forEach((res) => {
        if (
          res.itemId === tx.itemId &&
          res.binId === tx.binId &&
          res.status === "ACTIVE"
        ) {
          nextReserved += res.quantity;
        }
      });

      store.warehouses = store.warehouses.map((wh) => {
        if (wh.id === tx.warehouseId) {
          const locations = wh.locations.map((loc) => {
            const bins = loc.bins.map((bin) => {
              if (bin.id === tx.binId) {
                const stock = bin.stock.map((entry) => {
                  if (entry.itemId === tx.itemId) {
                    return {
                      ...entry,
                      reservedQty: nextReserved,
                    };
                  }
                  return entry;
                });
                return { ...bin, stock };
              }
              return bin;
            });
            return { ...loc, bins };
          });
          return { ...wh, locations };
        }
        return wh;
      });
    }

    const newTx: InventoryTransaction = {
      ...tx,
      id: `TX-${Math.floor(10000 + Math.random() * 90000)}`,
      type: "OUT",
      cost: item.unitCost * tx.quantity,
      timestamp: getTodayDate(),
    };
    store.transactions = [newTx, ...store.transactions];
    return newTx;
  }

  public static createTransfer(
    transfer: Omit<
      InventoryTransfer,
      "id" | "date" | "status" | "trackingNumber"
    >,
  ): InventoryTransfer | null {
    // Check source bin availability (validate against availableQty)
    let sufficientStock = false;
    store.warehouses.forEach((wh) => {
      if (wh.id === transfer.fromWarehouseId) {
        wh.locations.forEach((loc) => {
          loc.bins.forEach((bin) => {
            if (bin.id === transfer.fromBinId) {
              const entry = bin.stock.find((e) => e.itemId === transfer.itemId);
              if (entry) {
                const availableQty = entry.quantity - entry.reservedQty;
                if (availableQty >= transfer.quantity) {
                  sufficientStock = true;
                }
              }
            }
          });
        });
      }
    });

    if (!sufficientStock) return null;

    const newTransfer: InventoryTransfer = {
      ...transfer,
      id: `TRF-${Math.floor(40000 + Math.random() * 10000)}`,
      date: getTodayDate(),
      status: "Pending",
      trackingNumber: `TRF-INT-${Math.floor(10000 + Math.random() * 90000)}`,
    };
    store.transfers = [newTransfer, ...store.transfers];
    return newTransfer;
  }

  public static completeTransfer(id: string): boolean {
    const transferIndex = store.transfers.findIndex((t) => t.id === id);
    if (transferIndex === -1) return false;
    const transfer = store.transfers[transferIndex];
    if (!transfer || transfer.status !== "Pending") return false;

    let successDeduct = false;
    let successAdd = false;
    const item = store.items.find((i) => i.id === transfer.itemId);
    if (!item) return false;

    // 1. Deduct from source bin array
    store.warehouses = store.warehouses.map((wh) => {
      if (wh.id === transfer.fromWarehouseId) {
        const locations = wh.locations.map((loc) => {
          const bins = loc.bins.map((bin) => {
            if (bin.id === transfer.fromBinId) {
              const entry = bin.stock.find((e) => e.itemId === transfer.itemId);
              if (
                entry &&
                entry.quantity - entry.reservedQty >= transfer.quantity
              ) {
                successDeduct = true;
                const stock = bin.stock
                  .map((e) =>
                    e.itemId === transfer.itemId
                      ? {
                          ...e,
                          quantity: e.quantity - transfer.quantity,
                          lastUpdated: getTodayDate(),
                        }
                      : e,
                  )
                  .filter((e) => e.quantity > 0);
                return { ...bin, stock };
              }
            }
            return bin;
          });
          return { ...loc, bins };
        });
        return { ...wh, locations };
      }
      return wh;
    });

    if (!successDeduct) return false;

    // 2. Add to destination bin array
    store.warehouses = store.warehouses.map((wh) => {
      if (wh.id === transfer.toWarehouseId) {
        const locations = wh.locations.map((loc) => {
          const bins = loc.bins.map((bin) => {
            if (bin.id === transfer.toBinId) {
              successAdd = true;
              const stock = [...bin.stock];
              const entryIdx = stock.findIndex(
                (e) => e.itemId === transfer.itemId,
              );

              if (entryIdx !== -1) {
                const existing = stock[entryIdx];
                if (existing) {
                  stock[entryIdx] = {
                    ...existing,
                    quantity: existing.quantity + transfer.quantity,
                    lastUpdated: getTodayDate(),
                  };
                }
              } else {
                stock.push({
                  itemId: transfer.itemId,
                  quantity: transfer.quantity,
                  reservedQty: 0,
                  lastUpdated: getTodayDate(),
                });
              }
              return { ...bin, stock };
            }
            return bin;
          });
          return { ...loc, bins };
        });
        return { ...wh, locations };
      }
      return wh;
    });

    if (!successAdd) return false;

    // Update status
    store.transfers = store.transfers.map((t) =>
      t.id === id ? { ...t, status: "Completed" } : t,
    );

    // Append Transaction of type "TRANSFER"
    const stockOutTx: InventoryTransaction = {
      id: `TX-${Math.floor(10000 + Math.random() * 90000)}`,
      type: "TRANSFER",
      source: "Internal Transfer",
      itemId: transfer.itemId,
      itemName: transfer.itemName,
      sku: transfer.sku,
      quantity: transfer.quantity,
      cost: item.unitCost * transfer.quantity,
      warehouseId: transfer.fromWarehouseId,
      warehouseName: transfer.fromWarehouseName,
      locationId: "",
      binId: transfer.fromBinId,
      timestamp: getTodayDate(),
      referenceType: "MANUAL",
      referenceId: transfer.id,
      notes: `Outbound to WH ${transfer.toWarehouseName} Bin ${transfer.toBinId}`,
    };

    const stockInTx: InventoryTransaction = {
      id: `TX-${Math.floor(10000 + Math.random() * 90000)}`,
      type: "TRANSFER",
      source: "Internal Transfer",
      itemId: transfer.itemId,
      itemName: transfer.itemName,
      sku: transfer.sku,
      quantity: transfer.quantity,
      cost: item.unitCost * transfer.quantity,
      warehouseId: transfer.toWarehouseId,
      warehouseName: transfer.toWarehouseName,
      locationId: "",
      binId: transfer.toBinId,
      timestamp: getTodayDate(),
      referenceType: "MANUAL",
      referenceId: transfer.id,
      notes: `Inbound from WH ${transfer.fromWarehouseName} Bin ${transfer.fromBinId}`,
    };

    store.transactions = [stockInTx, stockOutTx, ...store.transactions];
    return true;
  }

  public static createCycleCount(warehouseId: string): CycleCount | null {
    const wh = store.warehouses.find((w) => w.id === warehouseId);
    if (!wh) return null;

    // Generate cycle count list at the BIN-ITEM level
    const items: CycleCountItem[] = [];
    wh.locations.forEach((loc) => {
      loc.bins.forEach((bin) => {
        bin.stock.forEach((entry) => {
          const product = store.items.find((p) => p.id === entry.itemId);
          if (product) {
            items.push({
              binId: bin.id,
              itemId: entry.itemId,
              itemName: product.name,
              sku: product.sku,
              systemQty: entry.quantity,
              physicalQty: entry.quantity,
              variance: 0,
              unitCost: product.unitCost,
              varianceValue: 0,
            });
          }
        });
      });
    });

    // Fallback if empty
    if (items.length === 0 && wh.locations[0]?.bins[0]) {
      const fallbackBinId = wh.locations[0].bins[0].id;
      store.items.forEach((product) => {
        items.push({
          binId: fallbackBinId,
          itemId: product.id,
          itemName: product.name,
          sku: product.sku,
          systemQty: 0,
          physicalQty: 0,
          variance: 0,
          unitCost: product.unitCost,
          varianceValue: 0,
        });
      });
    }

    const newCC: CycleCount = {
      id: `CC-${Math.floor(60000 + Math.random() * 10000)}`,
      warehouseId,
      warehouseName: wh.name,
      date: getTodayDate(),
      status: "Pending Count",
      items,
    };

    store.cycleCounts = [newCC, ...store.cycleCounts];
    return newCC;
  }

  public static submitCycleCount(
    id: string,
    physicalCounts: { [key: string]: number },
  ): boolean {
    let found = false;
    store.cycleCounts = store.cycleCounts.map((cc): CycleCount => {
      if (cc.id === id) {
        found = true;
        const items: CycleCountItem[] = cc.items.map((item) => {
          const key = `${item.binId}_${item.itemId}`;
          const physicalQty = physicalCounts[key] ?? item.systemQty;
          const variance = physicalQty - item.systemQty;
          const varianceValue = variance * item.unitCost;
          return {
            binId: item.binId,
            itemId: item.itemId,
            itemName: item.itemName,
            sku: item.sku,
            systemQty: item.systemQty,
            unitCost: item.unitCost,
            physicalQty,
            variance,
            varianceValue,
          };
        });
        return {
          id: cc.id,
          warehouseId: cc.warehouseId,
          warehouseName: cc.warehouseName,
          date: cc.date,
          status: "Pending Approval",
          items,
        };
      }
      return cc;
    });
    return found;
  }

  public static approveCycleCount(id: string): boolean {
    const cc = store.cycleCounts.find((c) => c.id === id);
    if (!cc || cc.status !== "Pending Approval") return false;

    // Apply delta updates directly per BinStock record in the specific bins
    cc.items.forEach((ccItem) => {
      if (ccItem.variance === 0) return;

      const diff = ccItem.variance;

      store.warehouses = store.warehouses.map((wh) => {
        if (wh.id === cc.warehouseId) {
          const locations = wh.locations.map((loc) => {
            const bins = loc.bins.map((bin) => {
              if (bin.id === ccItem.binId) {
                const stock = [...bin.stock];
                const idx = stock.findIndex((e) => e.itemId === ccItem.itemId);
                if (idx !== -1) {
                  const existing = stock[idx];
                  if (existing) {
                    const newQty = existing.quantity + diff;
                    if (newQty <= 0) {
                      stock.splice(idx, 1); // Remove entry if physical drops to 0
                    } else {
                      stock[idx] = {
                        ...existing,
                        quantity: newQty,
                        lastUpdated: getTodayDate(),
                      };
                    }
                  }
                } else if (diff > 0) {
                  // Surplus delta updates
                  stock.push({
                    itemId: ccItem.itemId,
                    quantity: diff,
                    reservedQty: 0,
                    lastUpdated: getTodayDate(),
                  });
                }
                return { ...bin, stock };
              }
              return bin;
            });
            return { ...loc, bins };
          });
          return { ...wh, locations };
        }
        return wh;
      });

      // Record adjustment ledger record (type "ADJUSTMENT")
      const adjustTx: InventoryTransaction = {
        id: `TX-${Math.floor(10000 + Math.random() * 90000)}`,
        type: "ADJUSTMENT",
        source: "Stock Adjustment",
        itemId: ccItem.itemId,
        itemName: ccItem.itemName,
        sku: ccItem.sku,
        binId: ccItem.binId,
        quantity: Math.abs(diff),
        cost: ccItem.unitCost * Math.abs(diff),
        warehouseId: cc.warehouseId,
        warehouseName: cc.warehouseName,
        locationId: "",
        timestamp: getTodayDate(),
        referenceType: "MANUAL",
        referenceId: cc.id,
        notes: `Bin audit delta delta-update: ${diff > 0 ? "Surplus" : "Deficit"} of ${Math.abs(diff)} units`,
      };
      store.transactions = [adjustTx, ...store.transactions];
    });

    // Set status to Approved
    store.cycleCounts = store.cycleCounts.map((c) =>
      c.id === id ? { ...c, status: "Approved" } : c,
    );
    return true;
  }

  public static rejectCycleCount(id: string): boolean {
    let found = false;
    store.cycleCounts = store.cycleCounts.map((c) => {
      if (c.id === id && c.status === "Pending Approval") {
        found = true;
        return { ...c, status: "Rejected" };
      }
      return c;
    });
    return found;
  }

  public static consumeMaterialsAndProduce(
    productId: string,
    qty: number,
    materials: { itemId: string; quantity: number }[],
    referenceId: string,
  ): boolean {
    const finishedItem = store.items.find((i) => i.id === productId);
    if (!finishedItem) return false;

    // 1. Deduct materials from inventory bins
    for (const mat of materials) {
      const matItem = store.items.find((i) => i.id === mat.itemId);
      if (!matItem) continue;

      let needed = mat.quantity * qty;
      store.warehouses = store.warehouses.map((wh) => {
        const locations = wh.locations.map((loc) => {
          const bins = loc.bins.map((bin) => {
            const stockEntry = bin.stock.find((s) => s.itemId === mat.itemId);
            if (stockEntry && stockEntry.quantity > 0) {
              const deduct = Math.min(needed, stockEntry.quantity);
              needed -= deduct;

              const stock = bin.stock
                .map((s) =>
                  s.itemId === mat.itemId
                    ? {
                        ...s,
                        quantity: s.quantity - deduct,
                        lastUpdated: getTodayDate(),
                      }
                    : s,
                )
                .filter((s) => s.quantity > 0);

              // Record OUT transaction
              const outTx: InventoryTransaction = {
                id: `TX-${Math.floor(10000 + Math.random() * 90000)}`,
                type: "OUT",
                source: "Production Consumption",
                itemId: mat.itemId,
                itemName: matItem.name,
                sku: matItem.sku,
                warehouseId: wh.id,
                warehouseName: wh.name,
                locationId: loc.id,
                binId: bin.id,
                quantity: deduct,
                cost: matItem.unitCost * deduct,
                referenceType: "WO",
                referenceId: referenceId,
                timestamp: getTodayDate(),
                notes: `Consumed for Work Order ${referenceId}`,
              };
              store.transactions = [outTx, ...store.transactions];

              return { ...bin, stock };
            }
            return bin;
          });
          return { ...loc, bins };
        });
        return { ...wh, locations };
      });
    }

    // 2. Add finished product to finished goods warehouse (WH-003, LOC-301, BIN-C1)
    let fgWhFound = false;
    store.warehouses = store.warehouses.map((wh) => {
      if (wh.id === "WH-003") {
        fgWhFound = true;
        const locations = wh.locations.map((loc) => {
          if (loc.id === "LOC-301") {
            const bins = loc.bins.map((bin) => {
              if (bin.id === "BIN-C1") {
                const stock = [...bin.stock];
                const stockEntryIndex = stock.findIndex(
                  (s) => s.itemId === productId,
                );
                if (stockEntryIndex !== -1) {
                  const existing = stock[stockEntryIndex];
                  if (existing) {
                    stock[stockEntryIndex] = {
                      ...existing,
                      quantity: existing.quantity + qty,
                      lastUpdated: getTodayDate(),
                    };
                  }
                } else {
                  stock.push({
                    itemId: productId,
                    quantity: qty,
                    reservedQty: 0,
                    lastUpdated: getTodayDate(),
                  });
                }

                // Record IN transaction
                const inTx: InventoryTransaction = {
                  id: `TX-${Math.floor(10000 + Math.random() * 90000)}`,
                  type: "IN",
                  source: "Production Completion",
                  itemId: productId,
                  itemName: finishedItem.name,
                  sku: finishedItem.sku,
                  warehouseId: wh.id,
                  warehouseName: wh.name,
                  locationId: loc.id,
                  binId: bin.id,
                  quantity: qty,
                  cost: finishedItem.unitCost * qty,
                  referenceType: "WO",
                  referenceId: referenceId,
                  timestamp: getTodayDate(),
                  notes: `Produced from Work Order ${referenceId}`,
                };
                store.transactions = [inTx, ...store.transactions];

                return { ...bin, stock };
              }
              return bin;
            });
            return { ...loc, bins };
          }
          return loc;
        });
        return { ...wh, locations };
      }
      return wh;
    });

    return fgWhFound;
  }

  public static consumeRawMaterials(
    productId: string,
    qty: number,
    materials: { itemId: string; quantity: number }[],
    referenceId: string,
  ): boolean {
    const finishedItem = store.items.find((i) => i.id === productId);
    if (!finishedItem) return false;

    for (const mat of materials) {
      const matItem = store.items.find((i) => i.id === mat.itemId);
      if (!matItem) continue;

      let needed = mat.quantity * qty;
      store.warehouses = store.warehouses.map((wh) => {
        const locations = wh.locations.map((loc) => {
          const bins = loc.bins.map((bin) => {
            const stockEntry = bin.stock.find((s) => s.itemId === mat.itemId);
            if (stockEntry && stockEntry.quantity > 0) {
              const deduct = Math.min(needed, stockEntry.quantity);
              needed -= deduct;

              const stock = bin.stock
                .map((s) =>
                  s.itemId === mat.itemId
                    ? {
                        ...s,
                        quantity: s.quantity - deduct,
                        lastUpdated: getTodayDate(),
                      }
                    : s,
                )
                .filter((s) => s.quantity > 0);

              // Record OUT transaction
              const outTx: InventoryTransaction = {
                id: `TX-${Math.floor(10000 + Math.random() * 90000)}`,
                type: "OUT",
                source: "Production Consumption",
                itemId: mat.itemId,
                itemName: matItem.name,
                sku: matItem.sku,
                warehouseId: wh.id,
                warehouseName: wh.name,
                locationId: loc.id,
                binId: bin.id,
                quantity: deduct,
                cost: matItem.unitCost * deduct,
                referenceType: "WO",
                referenceId: referenceId,
                timestamp: getTodayDate(),
                notes: `Consumed for Work Order ${referenceId}`,
              };
              store.transactions = [outTx, ...store.transactions];

              return { ...bin, stock };
            }
            return bin;
          });
          return { ...loc, bins };
        });
        return { ...wh, locations };
      });
    }
    return true;
  }

  public static receiveFinishedGoods(
    productId: string,
    qty: number,
    referenceId: string,
  ): boolean {
    const finishedItem = store.items.find((i) => i.id === productId);
    if (!finishedItem) return false;

    let fgWhFound = false;
    store.warehouses = store.warehouses.map((wh) => {
      if (wh.id === "WH-003") {
        fgWhFound = true;
        const locations = wh.locations.map((loc) => {
          if (loc.id === "LOC-301") {
            const bins = loc.bins.map((bin) => {
              if (bin.id === "BIN-C1") {
                const stock = [...bin.stock];
                const stockEntryIndex = stock.findIndex(
                  (s) => s.itemId === productId,
                );
                if (stockEntryIndex !== -1) {
                  const existing = stock[stockEntryIndex];
                  if (existing) {
                    stock[stockEntryIndex] = {
                      ...existing,
                      quantity: existing.quantity + qty,
                      lastUpdated: getTodayDate(),
                    };
                  }
                } else {
                  stock.push({
                    itemId: productId,
                    quantity: qty,
                    reservedQty: 0,
                    lastUpdated: getTodayDate(),
                  });
                }

                // Record IN transaction
                const inTx: InventoryTransaction = {
                  id: `TX-${Math.floor(10000 + Math.random() * 90000)}`,
                  type: "IN",
                  source: "Production Completion",
                  itemId: productId,
                  itemName: finishedItem.name,
                  sku: finishedItem.sku,
                  warehouseId: wh.id,
                  warehouseName: wh.name,
                  locationId: loc.id,
                  binId: bin.id,
                  quantity: qty,
                  cost: finishedItem.unitCost * qty,
                  referenceType: "WO",
                  referenceId: referenceId,
                  timestamp: getTodayDate(),
                  notes: `Produced from Work Order ${referenceId}`,
                };
                store.transactions = [inTx, ...store.transactions];

                return { ...bin, stock };
              }
              return bin;
            });
            return { ...loc, bins };
          }
          return loc;
        });
        return { ...wh, locations };
      }
      return wh;
    });
    return fgWhFound;
  }

  public static reserveStock(
    itemId: string,
    quantity: number,
    referenceType: "SO" | "WO",
    referenceId: string
  ): boolean {
    let reserved = false;
    let targetWarehouseId = "";
    let targetLocationId = "";
    let targetBinId = "";

    // Find a bin with enough available quantity
    for (const wh of store.warehouses) {
      for (const loc of wh.locations) {
        for (const bin of loc.bins) {
          const entry = bin.stock.find((s) => s.itemId === itemId);
          if (entry) {
            const availableQty = entry.quantity - entry.reservedQty;
            if (availableQty >= quantity) {
              targetWarehouseId = wh.id;
              targetLocationId = loc.id;
              targetBinId = bin.id;
              reserved = true;
              break;
            }
          }
        }
        if (reserved) break;
      }
      if (reserved) break;
    }

    if (!reserved) return false;

    // Create the reservation record
    const newRes: StockReservation = {
      id: `RES-${Math.floor(50000 + Math.random() * 10000)}`,
      itemId,
      binId: targetBinId,
      quantity,
      referenceType,
      referenceId,
      status: "ACTIVE",
      createdAt: getTodayDate(),
    };

    store.reservations = [...store.reservations, newRes];

    // Update the bin's reservedQty
    store.warehouses = store.warehouses.map((wh) => {
      if (wh.id === targetWarehouseId) {
        const locations = wh.locations.map((loc) => {
          if (loc.id === targetLocationId) {
            const bins = loc.bins.map((bin) => {
              if (bin.id === targetBinId) {
                const stock = bin.stock.map((entry) => {
                  if (entry.itemId === itemId) {
                    return {
                      ...entry,
                      reservedQty: entry.reservedQty + quantity,
                    };
                  }
                  return entry;
                });
                return { ...bin, stock };
              }
              return bin;
            });
            return { ...loc, bins };
          }
          return loc;
        });
        return { ...wh, locations };
      }
      return wh;
    });

    return true;
  }
}

