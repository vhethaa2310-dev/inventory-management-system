"use client";

import { useState, useEffect, Suspense } from "react";
import { useSearchParams, useRouter, usePathname } from "next/navigation";
import {
  InventoryCore,
  Item,
  Warehouse,
  InventoryTransaction,
  InventoryTransfer,
  Bin,
  StorageLocation,
} from "@eco/module-inventory";
import { ProcurementCore } from "@eco/module-procurement";
import {
  Boxes,
  LayoutDashboard,
  Warehouse as WarehouseIcon,
  TrendingUp,
  TrendingDown,
  ArrowLeftRight,
  ClipboardList,
  Plus,
  Loader2,
  CheckCircle2,
  XCircle,
  AlertTriangle,
  ChevronDown,
  ChevronRight,
  Info,
  Clock,
  ArrowUpRight,
  Check,
  Search,
  CheckCircle,
  AlertCircle,
  MapPin,
  ShoppingCart,
} from "lucide-react";

function InventoryDashboardContent() {
  const [data, setData] = useState(() => InventoryCore.getInventoryData());
  const router = useRouter();
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const activeTab = (searchParams.get("tab") || "dashboard") as
    | "dashboard"
    | "items"
    | "warehouses"
    | "stock_in"
    | "stock_out"
    | "transfers";

  const setActiveTab = (tabId: string) => {
    router.push(`${pathname}?tab=${tabId}`);
  };

  // Modal & Loader States
  const [isSubmit, setIsSubmit] = useState(false);
  const [isItemModalOpen, setIsItemModalOpen] = useState(false);
  const [isWarehouseModalOpen, setIsWarehouseModalOpen] = useState(false);
  const [isLocationModalOpen, setIsLocationModalOpen] = useState(false);
  const [isBinModalOpen, setIsBinModalOpen] = useState(false);
  const [selectedWhId, setSelectedWhId] = useState("");
  const [selectedLocId, setSelectedLocId] = useState("");

  const [isPurchaseRequestModalOpen, setIsPurchaseRequestModalOpen] = useState(false);
  const [purchaseRequestForm, setPurchaseRequestForm] = useState({
    itemId: "", // if empty/custom, indicates a new custom product
    sku: "",
    name: "",
    unitOfMeasure: "pcs",
    unitCost: 10.0,
    quantity: 100,
  });

  // Form states
  const [newItem, setNewItem] = useState({
    sku: "",
    name: "",
    category: "Raw Materials" as any,
    unitOfMeasure: "pcs",
    minStock: 50,
    maxStock: 500,
    unitCost: 10.0,
  });

  const [newWh, setNewWh] = useState({
    name: "",
    code: "",
    location: "",
  });

  const [newLocName, setNewLocName] = useState("");
  const [newBinName, setNewBinName] = useState("");

  // Stock In Form state
  const [stockInForm, setStockInForm] = useState({
    itemId: "",
    warehouseId: "",
    locationId: "",
    binId: "",
    source: "Purchase Receiving" as any,
    quantity: "",
    reference: "",
    notes: "",
  });

  // Stock Out Form state
  const [stockOutForm, setStockOutForm] = useState({
    itemId: "",
    warehouseId: "",
    locationId: "",
    binId: "",
    source: "Sales Delivery" as any,
    quantity: "",
    reference: "",
    notes: "",
  });

  // Transfer Form state
  const [transferForm, setTransferForm] = useState({
    itemId: "",
    fromWarehouseId: "",
    fromBinId: "",
    toWarehouseId: "",
    toBinId: "",
    quantity: "",
  });

  // Search & Filter
  const [itemSearch, setItemSearch] = useState("");
  const [itemCategoryFilter, setItemCategoryFilter] = useState("All");

  // Helper to refresh state from Core
  const refreshData = () => {
    setData(InventoryCore.getInventoryData());
  };

  // Effect to sync default selections when items / warehouses load
  useEffect(() => {
    if (data.items.length > 0 && !stockInForm.itemId) {
      setStockInForm((f) => ({ ...f, itemId: data.items[0]?.id || "" }));
      setTransferForm((f) => ({ ...f, itemId: data.items[0]?.id || "" }));
    }
    if (data.warehouses.length > 0 && !stockInForm.warehouseId) {
      const wh = data.warehouses[0];
      const loc = wh?.locations[0];
      const bin = loc?.bins[0];
      setStockInForm((f) => ({
        ...f,
        warehouseId: wh?.id || "",
        locationId: loc?.id || "",
        binId: bin?.id || "",
      }));
      setStockOutForm((f) => ({
        ...f,
        warehouseId: wh?.id || "",
        locationId: loc?.id || "",
        binId: bin?.id || "",
      }));
      setTransferForm((f) => ({
        ...f,
        fromWarehouseId: wh?.id || "",
        fromBinId: bin?.id || "",
        toWarehouseId: data.warehouses[1]?.id || wh?.id || "",
        toBinId: data.warehouses[1]?.locations[0]?.bins[0]?.id || bin?.id || "",
      }));
    }
  }, [data]);

  // Form Handlers
  const handleCreateItem = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newItem.sku || !newItem.name || newItem.unitCost <= 0) return;
    setIsSubmit(true);
    setTimeout(() => {
      InventoryCore.addItem(newItem);
      refreshData();
      setNewItem({
        sku: "",
        name: "",
        category: "Raw Materials",
        unitOfMeasure: "pcs",
        minStock: 50,
        maxStock: 500,
        unitCost: 10.0,
      });
      setIsSubmit(false);
      setIsItemModalOpen(false);
    }, 600);
  };

  const handleCreatePurchaseRequest = (e: React.FormEvent) => {
    e.preventDefault();
    if (!purchaseRequestForm.sku || !purchaseRequestForm.name || purchaseRequestForm.quantity <= 0) return;

    setIsSubmit(true);
    setTimeout(() => {
      let targetItemId = purchaseRequestForm.itemId;

      // If itemId is empty, we create a new item in the Item Master first
      if (!targetItemId) {
        // Check if SKU already exists
        const existingItem = data.items.find(
          (i) => i.sku.toUpperCase() === purchaseRequestForm.sku.toUpperCase()
        );
        if (existingItem) {
          targetItemId = existingItem.id;
        } else {
          // Add new item
          const createdItem = InventoryCore.addItem({
            sku: purchaseRequestForm.sku.toUpperCase(),
            name: purchaseRequestForm.name,
            category: "Raw Materials",
            unitOfMeasure: purchaseRequestForm.unitOfMeasure,
            minStock: 50,
            maxStock: 500,
            unitCost: purchaseRequestForm.unitCost,
          });
          targetItemId = createdItem.id;
        }
      }

      // Determine default supplier ID
      let supplierId = "SUP-001";
      if (targetItemId === "ITEM-002") supplierId = "SUP-002";
      else if (targetItemId === "ITEM-003") supplierId = "SUP-003";
      else if (targetItemId === "ITEM-004") supplierId = "SUP-004";
      else if (targetItemId === "ITEM-007") supplierId = "SUP-005";
      else if (targetItemId === "ITEM-008") supplierId = "SUP-006";
      else if (targetItemId === "ITEM-009") supplierId = "SUP-007";

      // Calculate total amount
      const totalAmount = purchaseRequestForm.quantity * purchaseRequestForm.unitCost;

      // Create purchase order in Procurement Core
      ProcurementCore.createPurchaseOrder({
        supplierId,
        productId: targetItemId,
        productQuantity: purchaseRequestForm.quantity,
        totalAmount,
      });

      // Refresh state
      refreshData();
      alert(`Purchase request for ${purchaseRequestForm.name} (${purchaseRequestForm.quantity} ${purchaseRequestForm.unitOfMeasure}) submitted to Procurement Purchase Request list successfully!`);
      
      // Reset form
      setPurchaseRequestForm({
        itemId: "",
        sku: "",
        name: "",
        unitOfMeasure: "pcs",
        unitCost: 10.0,
        quantity: 100,
      });
      setIsSubmit(false);
      setIsPurchaseRequestModalOpen(false);
    }, 600);
  };

  const handleCreateWarehouse = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newWh.name || !newWh.code) return;
    setIsSubmit(true);
    setTimeout(() => {
      InventoryCore.addWarehouse(newWh);
      refreshData();
      setNewWh({ name: "", code: "", location: "" });
      setIsSubmit(false);
      setIsWarehouseModalOpen(false);
    }, 600);
  };

  const handleCreateLocation = (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedWhId || !newLocName) return;
    setIsSubmit(true);
    setTimeout(() => {
      InventoryCore.addLocation(selectedWhId, newLocName);
      refreshData();
      setNewLocName("");
      setIsSubmit(false);
      setIsLocationModalOpen(false);
    }, 600);
  };

  const handleCreateBin = (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedWhId || !selectedLocId || !newBinName) return;
    setIsSubmit(true);
    setTimeout(() => {
      InventoryCore.addBin(selectedWhId, selectedLocId, newBinName);
      refreshData();
      setNewBinName("");
      setIsSubmit(false);
      setIsBinModalOpen(false);
    }, 600);
  };

  const handleStockIn = (e: React.FormEvent) => {
    e.preventDefault();
    const qty = parseInt(stockInForm.quantity);
    if (!stockInForm.itemId || !stockInForm.binId || isNaN(qty) || qty <= 0)
      return;
    setIsSubmit(true);
    setTimeout(() => {
      const whName =
        data.warehouses.find((w) => w.id === stockInForm.warehouseId)?.name ||
        "";
      const item = data.items.find((i) => i.id === stockInForm.itemId);
      if (item) {
        const referenceType =
          stockInForm.source === "Purchase Receiving"
            ? "PO"
            : stockInForm.source === "Production Output"
              ? "WO"
              : "MANUAL";

        InventoryCore.recordStockIn({
          itemId: stockInForm.itemId,
          itemName: item.name,
          sku: item.sku,
          quantity: qty,
          warehouseId: stockInForm.warehouseId,
          warehouseName: whName,
          locationId: stockInForm.locationId,
          binId: stockInForm.binId,
          referenceType,
          referenceId: stockInForm.reference || "MANUAL",
          source: stockInForm.source,
          notes: stockInForm.notes,
        });
        refreshData();
        setStockInForm((f) => ({
          ...f,
          quantity: "",
          reference: "",
          notes: "",
        }));
      }
      setIsSubmit(false);
    }, 600);
  };

  const handleStockOut = (e: React.FormEvent) => {
    e.preventDefault();
    const qty = parseInt(stockOutForm.quantity);
    if (!stockOutForm.itemId || !stockOutForm.binId || isNaN(qty) || qty <= 0)
      return;

    // Check local stock in relational bin stock array
    const wh = data.warehouses.find((w) => w.id === stockOutForm.warehouseId);
    const loc = wh?.locations.find((l) => l.id === stockOutForm.locationId);
    const bin = loc?.bins.find((b) => b.id === stockOutForm.binId);
    const entry = bin?.stock.find((e) => e.itemId === stockOutForm.itemId);
    const available = entry?.quantity || 0;

    if (qty > available) {
      alert(`Insufficient stock! Only ${available} available in selected bin.`);
      return;
    }

    setIsSubmit(true);
    setTimeout(() => {
      const whName = wh?.name || "";
      const item = data.items.find((i) => i.id === stockOutForm.itemId);
      if (item) {
        const referenceType =
          stockOutForm.source === "Sales Delivery"
            ? "SO"
            : stockOutForm.source === "Material Issue"
              ? "WO"
              : "MANUAL";

        InventoryCore.recordStockOut({
          itemId: stockOutForm.itemId,
          itemName: item.name,
          sku: item.sku,
          quantity: qty,
          warehouseId: stockOutForm.warehouseId,
          warehouseName: whName,
          locationId: stockOutForm.locationId,
          binId: stockOutForm.binId,
          referenceType,
          referenceId: stockOutForm.reference || "MANUAL",
          source: stockOutForm.source,
          notes: stockOutForm.notes,
        });
        refreshData();
        setStockOutForm((f) => ({
          ...f,
          quantity: "",
          reference: "",
          notes: "",
        }));
      }
      setIsSubmit(false);
    }, 600);
  };

  const handleTransfer = (e: React.FormEvent) => {
    e.preventDefault();
    const qty = parseInt(transferForm.quantity);
    if (
      !transferForm.itemId ||
      !transferForm.fromBinId ||
      !transferForm.toBinId ||
      isNaN(qty) ||
      qty <= 0
    )
      return;

    // Verify stock from source relational bin array
    const fromWh = data.warehouses.find(
      (w) => w.id === transferForm.fromWarehouseId,
    );
    let available = 0;
    fromWh?.locations.forEach((l) => {
      l.bins.forEach((b) => {
        if (b.id === transferForm.fromBinId) {
          const entry = b.stock.find((e) => e.itemId === transferForm.itemId);
          available = entry?.quantity || 0;
        }
      });
    });

    if (qty > available) {
      alert(`Insufficient stock! Only ${available} available in source bin.`);
      return;
    }

    setIsSubmit(true);
    setTimeout(() => {
      const item = data.items.find((i) => i.id === transferForm.itemId);
      const fromWhName = fromWh?.name || "";
      const toWhName =
        data.warehouses.find((w) => w.id === transferForm.toWarehouseId)
          ?.name || "";
      if (item) {
        InventoryCore.createTransfer({
          fromWarehouseId: transferForm.fromWarehouseId,
          fromWarehouseName: fromWhName,
          fromBinId: transferForm.fromBinId,
          toWarehouseId: transferForm.toWarehouseId,
          toWarehouseName: toWhName,
          toBinId: transferForm.toBinId,
          itemId: transferForm.itemId,
          itemName: item.name,
          sku: item.sku,
          quantity: qty,
        });
        refreshData();
        setTransferForm((f) => ({ ...f, quantity: "" }));
      }
      setIsSubmit(false);
    }, 600);
  };

  const handleCompleteTransfer = (trfId: string) => {
    const success = InventoryCore.completeTransfer(trfId);
    if (success) {
      refreshData();
    } else {
      alert("Failed to complete transfer. Check stock availability.");
    }
  };

  // Aggregated Stats
  const totalStockCount = data.items.reduce(
    (sum, item) => sum + item.currentStock,
    0,
  );
  const totalStockValue = data.items.reduce(
    (sum, item) => sum + item.totalValue,
    0,
  );
  const lowStockItems = data.items.filter(
    (item) => item.currentStock <= item.minStock,
  );
  const overStockItems = data.items.filter(
    (item) => item.currentStock >= item.maxStock,
  );

  // Filters items catalog
  const filteredItems = data.items.filter((item) => {
    const matchesSearch =
      item.name.toLowerCase().includes(itemSearch.toLowerCase()) ||
      item.sku.toLowerCase().includes(itemSearch.toLowerCase());
    const matchesCategory =
      itemCategoryFilter === "All" || item.category === itemCategoryFilter;
    return matchesSearch && matchesCategory;
  });

  // Transaction Style Mapping
  const getTxTypeBadgeClass = (type: string) => {
    switch (type) {
      case "IN":
        return "bg-emerald-50 text-emerald-700 border-emerald-100";
      case "OUT":
        return "bg-rose-50 text-rose-700 border-rose-100";
      case "TRANSFER":
        return "bg-amber-50 text-amber-700 border-amber-100";
      case "ADJUSTMENT":
        return "bg-blue-50 text-blue-700 border-blue-100";
      default:
        return "bg-neutral-50 text-neutral-700 border-neutral-100";
    }
  };

  const tabNames: Record<string, string> = {
    dashboard: "Overview",
    items: "Item Master",
    warehouses: "Warehouses",
    stock_in: "Stock In",
    stock_out: "Stock Out",
    transfers: "Transfers",
  };
  const currentTabName = tabNames[activeTab] || "Inventory Control";

  return (
    <div className="space-y-8 max-w-7xl xl:max-w-[1400px] 2xl:max-w-[1600px] 3xl:max-w-[1800px] mx-auto w-full">
      {/* Module Title */}
      <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-4 border-b border-[color:var(--eco-border)] pb-5">
        <div>
          <p className="text-xs font-bold uppercase tracking-[0.25em] text-[color:var(--eco-primary)]">
            Inventory Control
          </p>
          <h2 className="text-3xl font-black tracking-tight text-neutral-900 mt-1">
            {currentTabName}
          </h2>
        </div>
      </div>

      {/* 1. Dashboard Tab */}
      {activeTab === "dashboard" && (
        <div className="space-y-8 animate-fadeIn">
          {/* Quick Stats Grid */}
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-5 gap-6">
            <div
              onClick={() => setActiveTab("items")}
              className="bg-white border border-[color:var(--eco-border)] rounded-3xl p-6 hover:shadow-md hover:border-[color:var(--eco-primary)] transition-all cursor-pointer"
            >
              <p className="text-xs font-bold text-neutral-400 uppercase tracking-wider">
                Catalog SKUs
              </p>
              <h3 className="text-3xl font-black text-neutral-900 mt-1">
                {data.items.length}
              </h3>
              <p className="text-[10px] font-semibold text-neutral-400 mt-2">
                Active items configured
              </p>
            </div>

            <div
              onClick={() => setActiveTab("warehouses")}
              className="bg-white border border-[color:var(--eco-border)] rounded-3xl p-6 hover:shadow-md hover:border-[color:var(--eco-primary)] transition-all cursor-pointer"
            >
              <p className="text-xs font-bold text-neutral-400 uppercase tracking-wider">
                Total Inventory Stock
              </p>
              <h3 className="text-3xl font-black text-neutral-900 mt-1">
                {totalStockCount.toLocaleString()}
              </h3>
              <p className="text-[10px] font-semibold text-neutral-400 mt-2">
                Aggregated across all bins
              </p>
            </div>

            <div
              onClick={() => setActiveTab("items")}
              className={`border rounded-3xl p-6 hover:shadow-md hover:border-rose-300 transition-all cursor-pointer ${
                lowStockItems.length > 0
                  ? "bg-rose-50 border-rose-200 text-rose-950"
                  : "bg-white border-[color:var(--eco-border)]"
              }`}
            >
              <p className="text-xs font-bold uppercase tracking-wider text-neutral-400">
                Low Stock items
              </p>
              <h3 className="text-3xl font-black mt-1 text-neutral-900">
                {lowStockItems.length}
              </h3>
              <p className="text-[10px] font-semibold mt-2 text-rose-600">
                Below warning threshold
              </p>
            </div>

            <div
              onClick={() => setActiveTab("items")}
              className="bg-white border border-[color:var(--eco-border)] rounded-3xl p-6 hover:shadow-md hover:border-[color:var(--eco-primary)] transition-all cursor-pointer"
            >
              <p className="text-xs font-bold text-neutral-400 uppercase tracking-wider">
                Overstock items
              </p>
              <h3 className="text-3xl font-black text-neutral-900 mt-1">
                {overStockItems.length}
              </h3>
              <p className="text-[10px] font-semibold text-neutral-400 mt-2">
                Exceeds max threshold
              </p>
            </div>

            <div className="bg-emerald-50 border border-emerald-200 rounded-3xl p-6 hover:shadow-md transition-shadow col-span-1 md:col-span-2 lg:col-span-1">
              <p className="text-xs font-bold text-emerald-800 uppercase tracking-wider">
                Active Asset Value
              </p>
              <h3 className="text-3xl font-black text-emerald-950 mt-1">
                RM{" "}
                {totalStockValue.toLocaleString(undefined, {
                  minimumFractionDigits: 2,
                  maximumFractionDigits: 2,
                })}
              </h3>
              <p className="text-[10px] font-semibold text-emerald-700 mt-2">
                Relational dynamic cost sum
              </p>
            </div>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-3 2xl:grid-cols-4 gap-8">
            {/* Low Stock Alerts */}
            <div className="bg-white border border-[color:var(--eco-border)] rounded-3xl p-6 lg:col-span-2 2xl:col-span-3 space-y-6">
              <div>
                <h4 className="text-lg font-black text-neutral-900 tracking-tight flex items-center gap-2">
                  <AlertCircle className="w-5 h-5 text-rose-500 animate-pulse" />
                  Critical Stock Alerts
                </h4>
                <p className="text-xs font-medium text-neutral-500 mt-0.5">
                  SKUs below minimum buffer threshold level
                </p>
              </div>

              {lowStockItems.length === 0 ? (
                <div className="flex flex-col items-center justify-center py-12 text-neutral-400 border border-dashed border-neutral-200 rounded-2xl bg-neutral-50/50">
                  <CheckCircle className="w-10 h-10 text-emerald-500 mb-2" />
                  <p className="text-sm font-semibold text-neutral-600">
                    All stock levels are optimal
                  </p>
                  <p className="text-xs text-neutral-400">
                    No low stock items detected
                  </p>
                </div>
              ) : (
                <div className="divide-y divide-neutral-100 max-h-[350px] overflow-y-auto pr-2">
                  {lowStockItems.map((item) => (
                    <div
                      key={item.id}
                      className="py-4 flex items-center justify-between first:pt-0 last:pb-0"
                    >
                      <div>
                        <h5 className="text-sm font-bold text-neutral-900">
                          {item.name}
                        </h5>
                        <p className="text-xs text-neutral-400 font-mono mt-0.5">
                          {item.sku} • {item.category}
                        </p>
                      </div>
                      <div className="text-right flex items-center gap-4">
                        <div>
                          <div className="flex items-center gap-1.5 justify-end">
                            <span className="text-xs font-black text-rose-600">
                              {item.currentStock} {item.unitOfMeasure}
                            </span>
                            <span className="text-xs text-neutral-400">
                              / min {item.minStock}
                            </span>
                          </div>
                        </div>
                        <button
                          onClick={() => {
                            setStockInForm((f) => ({
                              ...f,
                              itemId: item.id,
                              warehouseId: data.warehouses[0]?.id || "",
                              locationId:
                                data.warehouses[0]?.locations[0]?.id || "",
                              binId:
                                data.warehouses[0]?.locations[0]?.bins[0]?.id ||
                                "",
                            }));
                            setActiveTab("stock_in");
                          }}
                          className="px-2.5 py-1.5 bg-emerald-50 hover:bg-emerald-100 text-emerald-800 border border-emerald-200 rounded-xl font-bold text-[10px] transition-colors cursor-pointer flex items-center gap-1 shrink-0"
                        >
                          <TrendingUp className="w-3 h-3" /> Stock In
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>

            {/* Warehouse capacity stats */}
            <div className="bg-white border border-[color:var(--eco-border)] rounded-3xl p-6 space-y-6">
              <div>
                <h4 className="text-lg font-black text-neutral-900 tracking-tight flex items-center gap-2">
                  <WarehouseIcon className="w-5 h-5 text-[color:var(--eco-primary)]" />
                  Warehouse Space Capacities
                </h4>
                <p className="text-xs font-medium text-neutral-500 mt-0.5">
                  Physical storage capacity rates
                </p>
              </div>

              <div className="space-y-6">
                {data.warehouses.map((wh) => {
                  const fillCol =
                    wh.capacity > 85
                      ? "bg-rose-500"
                      : wh.capacity > 70
                        ? "bg-amber-500"
                        : "bg-[color:var(--eco-primary)]";
                  const fillBg =
                    wh.capacity > 85
                      ? "bg-rose-50"
                      : wh.capacity > 70
                        ? "bg-amber-50"
                        : "bg-emerald-50";
                  const textCol =
                    wh.capacity > 85
                      ? "text-rose-700"
                      : wh.capacity > 70
                        ? "text-amber-700"
                        : "text-emerald-700";
                  return (
                    <div
                      key={wh.id}
                      onClick={() => setActiveTab("warehouses")}
                      className="space-y-2 cursor-pointer p-2.5 rounded-2xl hover:bg-neutral-50/50 border border-transparent hover:border-neutral-200/40 transition-all"
                    >
                      <div className="flex justify-between items-center text-xs">
                        <div>
                          <p className="font-bold text-neutral-800">
                            {wh.name}
                          </p>
                          <p className="text-[10px] text-neutral-400 font-mono uppercase mt-0.5">
                            {wh.code}
                          </p>
                        </div>
                        <span
                          className={`px-2.5 py-0.5 rounded-full font-bold ${fillBg} ${textCol}`}
                        >
                          {wh.capacity}% Filled
                        </span>
                      </div>
                      <div className="w-full h-3 bg-neutral-100 rounded-full overflow-hidden border border-neutral-200/50">
                        <div
                          className={`h-full ${fillCol} rounded-full transition-all duration-500`}
                          style={{ width: `${wh.capacity}%` }}
                        ></div>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          </div>

          {/* Recent Operations log */}
          <div className="bg-white border border-[color:var(--eco-border)] rounded-3xl p-6 space-y-6">
            <div className="flex justify-between items-center">
              <div>
                <h4 className="text-lg font-black text-neutral-900 tracking-tight">
                  Audit Ledger Log
                </h4>
                <p className="text-xs font-medium text-neutral-500 mt-0.5">
                  Real-time auditable record of all stock transactions
                </p>
              </div>
              <button
                onClick={() => setActiveTab("stock_in")}
                className="text-xs font-bold text-[color:var(--eco-primary)] hover:underline flex items-center gap-1 cursor-pointer"
              >
                View all logs <ArrowUpRight className="w-3 h-3" />
              </button>
            </div>

            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse text-xs">
                <thead>
                  <tr className="border-b border-neutral-100 text-neutral-400 font-bold uppercase tracking-wider">
                    <th className="pb-3 font-semibold">Transaction ID</th>
                    <th className="pb-3 font-semibold">Type</th>
                    <th className="pb-3 font-semibold">Ledger Source</th>
                    <th className="pb-3 font-semibold">Item & SKU</th>
                    <th className="pb-3 font-semibold">Quantity</th>
                    <th className="pb-3 font-semibold">Warehouse / Bin</th>
                    <th className="pb-3 font-semibold">Reference Document</th>
                    <th className="pb-3 font-semibold">Timestamp</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-neutral-50">
                  {data.transactions.slice(0, 8).map((tx) => (
                    <tr
                      key={tx.id}
                      onClick={() => {
                        if (tx.type === "IN") setActiveTab("stock_in");
                        else if (tx.type === "OUT") setActiveTab("stock_out");
                        else if (tx.type === "TRANSFER")
                          setActiveTab("transfers");
                      }}
                      className="hover:bg-neutral-50/50 cursor-pointer transition-colors"
                      title={`Go to ${tx.type} ledger`}
                    >
                      <td className="py-4 font-mono font-bold text-neutral-500">
                        {tx.id}
                      </td>
                      <td className="py-4">
                        <span
                          className={`px-2 py-0.5 rounded font-bold text-[10px] border ${getTxTypeBadgeClass(tx.type)}`}
                        >
                          {tx.type}
                        </span>
                      </td>
                      <td className="py-4 font-semibold text-neutral-600">
                        {tx.source}
                      </td>
                      <td className="py-4">
                        <p className="font-bold text-neutral-800">
                          {tx.itemName}
                        </p>
                        <p className="text-[10px] text-neutral-400 font-mono mt-0.5">
                          {tx.sku}
                        </p>
                      </td>
                      <td className="py-4 font-black text-neutral-800">
                        {tx.quantity} units
                      </td>
                      <td className="py-4 text-neutral-600">
                        {tx.warehouseName}
                        {tx.binId && (
                          <span className="font-mono text-[10px] bg-neutral-100 px-1.5 py-0.5 rounded text-neutral-500 ml-1.5">
                            {tx.binId}
                          </span>
                        )}
                      </td>
                      <td className="py-4 font-semibold text-neutral-500">
                        {tx.referenceType}: {tx.referenceId}
                      </td>
                      <td className="py-4 text-neutral-400 font-medium">
                        {tx.timestamp}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {/* 2. Item Master Tab */}
      {activeTab === "items" && (
        <div className="space-y-6 animate-fadeIn">
          {/* Header Controls */}
          <div className="flex flex-wrap gap-4 items-center justify-between bg-white border border-[color:var(--eco-border)] rounded-3xl p-6">
            <div className="flex flex-wrap items-center gap-4 flex-1">
              <div className="relative w-full max-w-xs">
                <Search className="absolute left-3.5 top-1/2 -translate-y-1/2 w-4 h-4 text-neutral-400" />
                <input
                  type="text"
                  value={itemSearch}
                  onChange={(e) => setItemSearch(e.target.value)}
                  placeholder="Search item name or SKU..."
                  className="w-full text-xs pl-10 pr-4 py-2.5 rounded-xl border border-neutral-200 outline-none text-neutral-800 placeholder-neutral-400 focus:border-[color:var(--eco-primary)] transition-colors"
                />
              </div>

              <select
                value={itemCategoryFilter}
                onChange={(e) => setItemCategoryFilter(e.target.value)}
                className="text-xs px-3.5 py-2.5 rounded-xl border border-neutral-200 outline-none bg-white text-neutral-700 focus:border-[color:var(--eco-primary)] cursor-pointer"
              >
                <option value="All">All Categories</option>
                <option value="Raw Materials">Raw Materials</option>
                <option value="WIP">WIP (Work in Progress)</option>
                <option value="Finished Goods">Finished Goods</option>
                <option value="Packaging">Packaging</option>
                <option value="Consumables">Consumables</option>
              </select>
            </div>

            <div className="flex items-center gap-3">
              <button
                onClick={() => setIsPurchaseRequestModalOpen(true)}
                className="px-4 py-2.5 bg-blue-600 text-white text-xs font-bold rounded-xl flex items-center gap-1.5 cursor-pointer shadow-lg shadow-blue-950/15 hover:bg-blue-700 transition-colors"
              >
                <ShoppingCart className="w-3.5 h-3.5" />
                Request to Purchase
              </button>

              <button
                onClick={() => setIsItemModalOpen(true)}
                className="px-4 py-2.5 bg-[color:var(--eco-primary)] text-white text-xs font-bold rounded-xl flex items-center gap-1.5 cursor-pointer shadow-lg shadow-emerald-950/15 hover:bg-[color:var(--eco-primary-dark)] transition-colors"
              >
                <Plus className="w-3.5 h-3.5" />
                New Product Item
              </button>
            </div>
          </div>

          {/* Catalog grid */}
          <div className="bg-white border border-[color:var(--eco-border)] rounded-3xl p-6 overflow-hidden">
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse text-xs">
                <thead>
                  <tr className="border-b border-neutral-100 text-neutral-400 font-bold uppercase tracking-wider">
                    <th className="pb-3 font-semibold">SKU & Item ID</th>
                    <th className="pb-3 font-semibold">Product Name</th>
                    <th className="pb-3 font-semibold">Category</th>
                    <th className="pb-3 font-semibold">Unit of Measure</th>
                    <th className="pb-3 font-semibold">
                      Minimum / Maximum Stock
                    </th>
                    <th className="pb-3 font-semibold text-right">Unit Cost</th>
                    <th className="pb-3 font-semibold text-right">
                      Available Stock
                    </th>
                    <th className="pb-3 font-semibold text-right">Valuation</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-neutral-50">
                  {filteredItems.map((item) => {
                    const isLow = item.currentStock <= item.minStock;
                    const isHigh = item.currentStock >= item.maxStock;
                    return (
                      <tr key={item.id} className="hover:bg-neutral-50/50">
                        <td className="py-4">
                          <p className="font-mono font-bold text-neutral-800">
                            {item.sku}
                          </p>
                          <p className="text-[10px] text-neutral-400 font-mono mt-0.5">
                            {item.id}
                          </p>
                        </td>
                        <td className="py-4 font-bold text-neutral-900">
                          {item.name}
                        </td>
                        <td className="py-4">
                          <span className="px-2.5 py-1 rounded-full text-[10px] font-bold bg-emerald-50 text-emerald-800 border border-emerald-100">
                            {item.category}
                          </span>
                        </td>
                        <td className="py-4 font-medium text-neutral-500">
                          {item.unitOfMeasure}
                        </td>
                        <td className="py-4 font-semibold text-neutral-500">
                          {item.minStock} / {item.maxStock}
                        </td>
                        <td className="py-4 text-right font-semibold text-neutral-700">
                          RM {item.unitCost.toFixed(2)}
                        </td>
                        <td className="py-4 text-right">
                          <span
                            className={`font-black text-sm ${
                              isLow
                                ? "text-rose-600"
                                : isHigh
                                  ? "text-amber-600"
                                  : "text-neutral-950"
                            }`}
                          >
                            {item.currentStock.toLocaleString()}
                          </span>
                          {isLow && (
                            <span className="block text-[9px] font-bold text-rose-500 mt-0.5">
                              LOW STOCK
                            </span>
                          )}
                          {isHigh && (
                            <span className="block text-[9px] font-bold text-amber-500 mt-0.5">
                              OVERSTOCK
                            </span>
                          )}
                        </td>
                        <td className="py-4 text-right font-black text-neutral-900">
                          RM{" "}
                          {item.totalValue.toLocaleString(undefined, {
                            minimumFractionDigits: 2,
                            maximumFractionDigits: 2,
                          })}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {/* 3. Warehouses Tab */}
      {activeTab === "warehouses" && (
        <div className="space-y-6 animate-fadeIn">
          {/* Header Controls */}
          <div className="flex flex-wrap gap-4 items-center justify-between bg-white border border-[color:var(--eco-border)] rounded-3xl p-6">
            <div>
              <h4 className="text-lg font-black text-neutral-900 tracking-tight">
                Storage Topology
              </h4>
              <p className="text-xs font-medium text-neutral-500 mt-0.5">
                Physical layout structure mapping: Warehouses → Aisles → Bins
              </p>
            </div>

            <div className="flex gap-2">
              <button
                onClick={() => setIsWarehouseModalOpen(true)}
                className="px-4 py-2.5 bg-[color:var(--eco-primary)] text-white text-xs font-bold rounded-xl flex items-center gap-1.5 cursor-pointer shadow-lg hover:bg-[color:var(--eco-primary-dark)] transition-colors"
              >
                <Plus className="w-3.5 h-3.5" />
                Add Warehouse
              </button>
            </div>
          </div>

          {/* Warehouses list */}
          <div className="grid grid-cols-1 gap-8">
            {data.warehouses.map((wh) => (
              <div
                key={wh.id}
                className="bg-white border border-[color:var(--eco-border)] rounded-3xl p-6 md:p-8 space-y-6 hover:shadow-lg transition-shadow flex flex-col justify-between"
              >
                <div className="space-y-6">
                  {/* Warehouse Title */}
                  <div className="flex flex-col sm:flex-row justify-between sm:items-center border-b border-neutral-100 pb-4 gap-4">
                    <div className="space-y-1">
                      <h5 className="text-xl font-black text-neutral-900 tracking-tight">
                        {wh.name}
                      </h5>
                      <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-neutral-400 font-bold">
                        <span className="font-mono">
                          {wh.code} • {wh.id}
                        </span>
                        <span className="text-neutral-200 hidden sm:inline">
                          •
                        </span>
                        <span className="text-neutral-500 font-medium flex items-center gap-1">
                          <MapPin className="w-3.5 h-3.5 text-neutral-400" />{" "}
                          {wh.location}
                        </span>
                      </div>
                    </div>
                    <div>
                      <span className="text-xs font-black px-3.5 py-1.5 rounded-full bg-emerald-50 text-emerald-800 border border-emerald-100 shadow-sm block w-fit">
                        Capacity: {wh.capacity}%
                      </span>
                    </div>
                  </div>

                  {/* Topology Hierarchy */}
                  <div className="space-y-6">
                    <div className="flex justify-between items-center">
                      <h6 className="text-sm font-black text-neutral-800">
                        Storage Locations & Bins
                      </h6>
                      <button
                        onClick={() => {
                          setSelectedWhId(wh.id);
                          setIsLocationModalOpen(true);
                        }}
                        className="text-xs font-bold text-[color:var(--eco-primary)] hover:bg-emerald-50 border border-emerald-200/50 bg-white px-3 py-1.5 rounded-xl shadow-sm flex items-center gap-1.5 transition-colors cursor-pointer"
                      >
                        <Plus className="w-3.5 h-3.5" /> Add Location
                      </button>
                    </div>

                    {wh.locations.length === 0 ? (
                      <p className="text-xs text-neutral-400 italic py-4 text-center border border-dashed border-neutral-200 rounded-2xl">
                        No storage locations configured. Click Add Location to
                        start.
                      </p>
                    ) : (
                      <div className="space-y-6">
                        {wh.locations.map((loc) => (
                          <div
                            key={loc.id}
                            className="space-y-3 bg-neutral-50/50 border border-neutral-200/40 p-4 rounded-2xl"
                          >
                            <div className="flex justify-between items-center border-b border-neutral-100 pb-2">
                              <p className="font-black text-neutral-800 text-xs flex items-center gap-1.5">
                                <ChevronRight className="w-4 h-4 text-[color:var(--eco-primary)]" />
                                {loc.name}
                              </p>
                              <button
                                onClick={() => {
                                  setSelectedWhId(wh.id);
                                  setSelectedLocId(loc.id);
                                  setIsBinModalOpen(true);
                                }}
                                className="text-[10px] font-bold text-neutral-500 bg-white hover:bg-neutral-100 border border-neutral-200 px-2 py-1 rounded-lg flex items-center gap-1 transition-colors cursor-pointer shadow-sm"
                              >
                                <Plus className="w-3 h-3" /> Add Bin
                              </button>
                            </div>

                            {/* Bins Grid */}
                            {loc.bins.length === 0 ? (
                              <p className="text-xs text-neutral-400 italic py-2 pl-6">
                                No bins in location.
                              </p>
                            ) : (
                              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 3xl:grid-cols-5 gap-6">
                                {loc.bins.map((bin) => {
                                  return (
                                    <div
                                      key={bin.id}
                                      className="bg-white border border-neutral-200 rounded-2xl p-4 space-y-3 shadow-sm flex flex-col justify-between"
                                    >
                                      <div className="flex justify-between items-center border-b border-neutral-100 pb-1.5">
                                        <span className="font-mono font-black text-xs text-neutral-800 bg-neutral-100 px-2 py-0.5 rounded-lg">
                                          {bin.name}
                                        </span>
                                        <span className="text-[10px] font-mono text-neutral-400">
                                          {bin.id}
                                        </span>
                                      </div>

                                      {bin.stock.length === 0 ? (
                                        <p className="text-xs text-neutral-400 italic py-2 text-center">
                                          Empty Bin
                                        </p>
                                      ) : (
                                        <div className="space-y-2">
                                          {bin.stock.map((entry) => {
                                            const item = data.items.find(
                                              (i) => i.id === entry.itemId,
                                            );
                                            const avail =
                                              entry.quantity -
                                              entry.reservedQty;
                                            return (
                                              <div
                                                key={entry.itemId}
                                                className="flex flex-col text-xs bg-neutral-50/70 hover:bg-neutral-50 border border-neutral-100 p-2.5 rounded-xl space-y-1.5 transition-colors"
                                              >
                                                <div>
                                                  <span
                                                    className="font-bold text-neutral-900 block break-words whitespace-normal"
                                                    title={item?.name}
                                                  >
                                                    {item?.name || entry.itemId}
                                                  </span>
                                                  <span className="font-mono text-[9px] text-neutral-400 block">
                                                    {item?.sku}
                                                  </span>
                                                </div>

                                                <div className="grid grid-cols-3 gap-1 text-[9px] font-bold text-center">
                                                  <div className="bg-blue-50 border border-blue-100 rounded p-1 text-blue-800">
                                                    <span className="block text-[8px] uppercase text-blue-400 font-semibold leading-none">
                                                      Phys
                                                    </span>
                                                    <span className="block text-xs mt-0.5 leading-none">
                                                      {entry.quantity}
                                                    </span>
                                                  </div>
                                                  <div className="bg-amber-50 border border-amber-100 rounded p-1 text-amber-800">
                                                    <span className="block text-[8px] uppercase text-amber-400 font-semibold leading-none">
                                                      Res
                                                    </span>
                                                    <span className="block text-xs mt-0.5 leading-none">
                                                      {entry.reservedQty}
                                                    </span>
                                                  </div>
                                                  <div className="bg-emerald-50 border border-emerald-100 rounded p-1 text-emerald-800">
                                                    <span className="block text-[8px] uppercase text-emerald-400 font-semibold leading-none">
                                                      Avail
                                                    </span>
                                                    <span className="block text-xs mt-0.5 leading-none">
                                                      {avail}
                                                    </span>
                                                  </div>
                                                </div>

                                                <div className="flex justify-between text-[8px] text-neutral-400 font-mono pt-1 border-t border-neutral-100/50">
                                                  <span>Updated:</span>
                                                  <span>
                                                    {entry.lastUpdated}
                                                  </span>
                                                </div>
                                              </div>
                                            );
                                          })}
                                        </div>
                                      )}
                                    </div>
                                  );
                                })}
                              </div>
                            )}
                          </div>
                        ))}
                      </div>
                    )}
                  </div>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* 4. Stock In Tab */}
      {activeTab === "stock_in" && (
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-8 animate-fadeIn">
          {/* Form Section */}
          <div className="bg-white border border-[color:var(--eco-border)] rounded-3xl p-6 h-fit space-y-6">
            <div>
              <h4 className="text-lg font-black text-neutral-900 tracking-tight">
                Record Inbound Stock
              </h4>
              <p className="text-xs font-medium text-neutral-500 mt-0.5">
                Increments inventory quantities at the bin level
              </p>
            </div>

            <form onSubmit={handleStockIn} className="space-y-4">
              <div>
                <label className="block text-xs font-bold text-neutral-600 mb-1.5">
                  Inbound Operation Source
                </label>
                <select
                  value={stockInForm.source}
                  onChange={(e) =>
                    setStockInForm((f) => ({
                      ...f,
                      source: e.target.value as any,
                    }))
                  }
                  className="w-full text-xs px-3 py-2 rounded-xl border border-neutral-200 outline-none bg-white text-neutral-700 focus:border-[color:var(--eco-primary)] cursor-pointer"
                >
                  <option value="Purchase Receiving">
                    Purchase Receiving (PO)
                  </option>
                  <option value="Production Output">Production Output</option>
                  <option value="Stock Adjustment">
                    Manual Stock Adjustment (Surplus)
                  </option>
                </select>
              </div>

              <div>
                <label className="block text-xs font-bold text-neutral-600 mb-1.5">
                  Select Item
                </label>
                <select
                  value={stockInForm.itemId}
                  onChange={(e) =>
                    setStockInForm((f) => ({ ...f, itemId: e.target.value }))
                  }
                  className="w-full text-xs px-3 py-2 rounded-xl border border-neutral-200 outline-none bg-white text-neutral-700 focus:border-[color:var(--eco-primary)] cursor-pointer"
                >
                  {data.items.map((item) => (
                    <option key={item.id} value={item.id}>
                      {item.name} ({item.sku})
                    </option>
                  ))}
                </select>
              </div>

              <div className="grid grid-cols-3 gap-2">
                <div>
                  <label className="block text-xs font-bold text-neutral-600 mb-1.5">
                    Warehouse
                  </label>
                  <select
                    value={stockInForm.warehouseId}
                    onChange={(e) => {
                      const whId = e.target.value;
                      const wh = data.warehouses.find((w) => w.id === whId);
                      const loc = wh?.locations[0];
                      const bin = loc?.bins[0];
                      setStockInForm((f) => ({
                        ...f,
                        warehouseId: whId,
                        locationId: loc?.id || "",
                        binId: bin?.id || "",
                      }));
                    }}
                    className="w-full text-xs px-2 py-2 rounded-xl border border-neutral-200 outline-none bg-white text-neutral-700 focus:border-[color:var(--eco-primary)] cursor-pointer"
                  >
                    {data.warehouses.map((w) => (
                      <option key={w.id} value={w.id}>
                        {w.code}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-bold text-neutral-600 mb-1.5">
                    Location
                  </label>
                  <select
                    value={stockInForm.locationId}
                    onChange={(e) => {
                      const locId = e.target.value;
                      const wh = data.warehouses.find(
                        (w) => w.id === stockInForm.warehouseId,
                      );
                      const loc = wh?.locations.find((l) => l.id === locId);
                      const bin = loc?.bins[0];
                      setStockInForm((f) => ({
                        ...f,
                        locationId: locId,
                        binId: bin?.id || "",
                      }));
                    }}
                    className="w-full text-xs px-2 py-2 rounded-xl border border-neutral-200 outline-none bg-white text-neutral-700 focus:border-[color:var(--eco-primary)] cursor-pointer"
                  >
                    {data.warehouses
                      .find((w) => w.id === stockInForm.warehouseId)
                      ?.locations.map((l) => (
                        <option key={l.id} value={l.id}>
                          {l.name}
                        </option>
                      )) || <option value="">None</option>}
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-bold text-neutral-600 mb-1.5">
                    Bin
                  </label>
                  <select
                    value={stockInForm.binId}
                    onChange={(e) =>
                      setStockInForm((f) => ({ ...f, binId: e.target.value }))
                    }
                    className="w-full text-xs px-2 py-2 rounded-xl border border-neutral-200 outline-none bg-white text-neutral-700 focus:border-[color:var(--eco-primary)] cursor-pointer"
                  >
                    {data.warehouses
                      .find((w) => w.id === stockInForm.warehouseId)
                      ?.locations.find((l) => l.id === stockInForm.locationId)
                      ?.bins.map((b) => (
                        <option key={b.id} value={b.id}>
                          {b.name}
                        </option>
                      )) || <option value="">None</option>}
                  </select>
                </div>
              </div>

              <div>
                <label className="block text-xs font-bold text-neutral-600 mb-1.5">
                  Quantity to Add
                </label>
                <input
                  type="number"
                  min="1"
                  required
                  value={stockInForm.quantity}
                  onChange={(e) =>
                    setStockInForm((f) => ({ ...f, quantity: e.target.value }))
                  }
                  placeholder="e.g. 100"
                  className="w-full text-xs px-3 py-2 rounded-xl border border-neutral-200 outline-none text-neutral-800 focus:border-[color:var(--eco-primary)]"
                />
              </div>

              <div>
                <label className="block text-xs font-bold text-neutral-600 mb-1.5">
                  Reference Document
                </label>
                <input
                  type="text"
                  required
                  value={stockInForm.reference}
                  onChange={(e) =>
                    setStockInForm((f) => ({ ...f, reference: e.target.value }))
                  }
                  placeholder="e.g. PO-2026-03 or WO-90085"
                  className="w-full text-xs px-3 py-2 rounded-xl border border-neutral-200 outline-none text-neutral-800 focus:border-[color:var(--eco-primary)]"
                />
              </div>

              <div>
                <label className="block text-xs font-bold text-neutral-600 mb-1.5">
                  Notes
                </label>
                <textarea
                  value={stockInForm.notes}
                  onChange={(e) =>
                    setStockInForm((f) => ({ ...f, notes: e.target.value }))
                  }
                  placeholder="Additional inbound notes..."
                  rows={2}
                  className="w-full text-xs px-3 py-2 rounded-xl border border-neutral-200 outline-none text-neutral-800 focus:border-[color:var(--eco-primary)] resize-none"
                />
              </div>

              <button
                type="submit"
                disabled={isSubmit}
                className="w-full py-2.5 bg-[color:var(--eco-primary)] hover:bg-[color:var(--eco-primary-dark)] text-white text-xs font-bold rounded-xl flex items-center justify-center gap-1.5 cursor-pointer shadow-md transition-colors"
              >
                {isSubmit ? (
                  <>
                    <Loader2 className="w-3.5 h-3.5 animate-spin" />
                    Recording...
                  </>
                ) : (
                  <>
                    <Check className="w-3.5 h-3.5" />
                    Submit Stock In
                  </>
                )}
              </button>
            </form>
          </div>

          {/* Transactions List */}
          <div className="bg-white border border-[color:var(--eco-border)] rounded-3xl p-6 lg:col-span-2 space-y-6">
            <div>
              <h4 className="text-lg font-black text-neutral-900 tracking-tight">
                Recent Inbound History
              </h4>
              <p className="text-xs font-medium text-neutral-500 mt-0.5">
                Logs of purchase deliveries and production outputs
              </p>
            </div>

            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse text-xs">
                <thead>
                  <tr className="border-b border-neutral-100 text-neutral-400 font-bold uppercase tracking-wider">
                    <th className="pb-3 font-semibold">Transaction ID</th>
                    <th className="pb-3 font-semibold">Ledger Type</th>
                    <th className="pb-3 font-semibold">Item Details</th>
                    <th className="pb-3 font-semibold">Quantity Added</th>
                    <th className="pb-3 font-semibold">Target Storage</th>
                    <th className="pb-3 font-semibold">Reference Document</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-neutral-50">
                  {data.transactions
                    .filter((tx) => tx.type === "IN")
                    .map((tx) => (
                      <tr key={tx.id} className="hover:bg-neutral-50/50">
                        <td className="py-4 font-mono font-bold text-neutral-500">
                          {tx.id}
                        </td>
                        <td className="py-4">
                          <span
                            className={`px-2 py-0.5 rounded font-bold text-[10px] border ${getTxTypeBadgeClass(tx.type)}`}
                          >
                            {tx.type} ({tx.source})
                          </span>
                        </td>
                        <td className="py-4">
                          <p className="font-bold text-neutral-800">
                            {tx.itemName}
                          </p>
                          <p className="text-[10px] text-neutral-400 font-mono mt-0.5">
                            {tx.sku}
                          </p>
                        </td>
                        <td className="py-4 font-black text-emerald-600">
                          +{tx.quantity}
                        </td>
                        <td className="py-4 text-neutral-600">
                          {tx.warehouseName}
                          {tx.binId && (
                            <span className="font-mono text-[10px] bg-neutral-100 px-1.5 py-0.5 rounded text-neutral-500 ml-1">
                              {tx.binId}
                            </span>
                          )}
                        </td>
                        <td className="py-4 font-bold text-neutral-500">
                          {tx.referenceType}: {tx.referenceId}
                        </td>
                      </tr>
                    ))}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {/* 5. Stock Out Tab */}
      {activeTab === "stock_out" && (
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-8 animate-fadeIn">
          {/* Form Section */}
          <div className="bg-white border border-[color:var(--eco-border)] rounded-3xl p-6 h-fit space-y-6">
            <div>
              <h4 className="text-lg font-black text-neutral-900 tracking-tight">
                Record Outbound Stock
              </h4>
              <p className="text-xs font-medium text-neutral-500 mt-0.5">
                Deducts inventory quantities from specific bins
              </p>
            </div>

            <form onSubmit={handleStockOut} className="space-y-4">
              <div>
                <label className="block text-xs font-bold text-neutral-600 mb-1.5">
                  Outbound Operation Source
                </label>
                <select
                  value={stockOutForm.source}
                  onChange={(e) =>
                    setStockOutForm((f) => ({
                      ...f,
                      source: e.target.value as any,
                    }))
                  }
                  className="w-full text-xs px-3 py-2 rounded-xl border border-neutral-200 outline-none bg-white text-neutral-700 focus:border-[color:var(--eco-primary)] cursor-pointer"
                >
                  <option value="Sales Delivery">Sales Delivery (SO)</option>
                  <option value="Material Issue">
                    Material Issue (to Production)
                  </option>
                  <option value="Stock Adjustment">
                    Manual Stock Adjustment (Deficit)
                  </option>
                </select>
              </div>

              <div className="grid grid-cols-3 gap-2">
                <div>
                  <label className="block text-xs font-bold text-neutral-600 mb-1.5">
                    Warehouse
                  </label>
                  <select
                    value={stockOutForm.warehouseId}
                    onChange={(e) => {
                      const whId = e.target.value;
                      const wh = data.warehouses.find((w) => w.id === whId);
                      const loc = wh?.locations[0];
                      const bin = loc?.bins[0];
                      setStockOutForm((f) => ({
                        ...f,
                        warehouseId: whId,
                        locationId: loc?.id || "",
                        binId: bin?.id || "",
                      }));
                    }}
                    className="w-full text-xs px-2 py-2 rounded-xl border border-neutral-200 outline-none bg-white text-neutral-700 focus:border-[color:var(--eco-primary)] cursor-pointer"
                  >
                    {data.warehouses.map((w) => (
                      <option key={w.id} value={w.id}>
                        {w.code}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-bold text-neutral-600 mb-1.5">
                    Location
                  </label>
                  <select
                    value={stockOutForm.locationId}
                    onChange={(e) => {
                      const locId = e.target.value;
                      const wh = data.warehouses.find(
                        (w) => w.id === stockOutForm.warehouseId,
                      );
                      const loc = wh?.locations.find((l) => l.id === locId);
                      const bin = loc?.bins[0];
                      setStockOutForm((f) => ({
                        ...f,
                        locationId: locId,
                        binId: bin?.id || "",
                      }));
                    }}
                    className="w-full text-xs px-2 py-2 rounded-xl border border-neutral-200 outline-none bg-white text-neutral-700 focus:border-[color:var(--eco-primary)] cursor-pointer"
                  >
                    {data.warehouses
                      .find((w) => w.id === stockOutForm.warehouseId)
                      ?.locations.map((l) => (
                        <option key={l.id} value={l.id}>
                          {l.name}
                        </option>
                      )) || <option value="">None</option>}
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-bold text-neutral-600 mb-1.5">
                    Bin
                  </label>
                  <select
                    value={stockOutForm.binId}
                    onChange={(e) =>
                      setStockOutForm((f) => ({ ...f, binId: e.target.value }))
                    }
                    className="w-full text-xs px-2 py-2 rounded-xl border border-neutral-200 outline-none bg-white text-neutral-700 focus:border-[color:var(--eco-primary)] cursor-pointer"
                  >
                    {data.warehouses
                      .find((w) => w.id === stockOutForm.warehouseId)
                      ?.locations.find((l) => l.id === stockOutForm.locationId)
                      ?.bins.map((b) => (
                        <option key={b.id} value={b.id}>
                          {b.name}
                        </option>
                      )) || <option value="">None</option>}
                  </select>
                </div>
              </div>

              <div>
                <label className="block text-xs font-bold text-neutral-600 mb-1.5">
                  Select Item & Show Available
                </label>
                <select
                  value={stockOutForm.itemId}
                  onChange={(e) =>
                    setStockOutForm((f) => ({ ...f, itemId: e.target.value }))
                  }
                  className="w-full text-xs px-3 py-2 rounded-xl border border-neutral-200 outline-none bg-white text-neutral-700 focus:border-[color:var(--eco-primary)] cursor-pointer"
                >
                  <option value="">-- Choose Item --</option>
                  {data.items.map((item) => {
                    const bin = data.warehouses
                      .find((w) => w.id === stockOutForm.warehouseId)
                      ?.locations.find((l) => l.id === stockOutForm.locationId)
                      ?.bins.find((b) => b.id === stockOutForm.binId);
                    const entry = bin?.stock.find((e) => e.itemId === item.id);
                    const avail = entry?.quantity || 0;
                    return (
                      <option key={item.id} value={item.id}>
                        {item.name} (Avail: {avail} {item.unitOfMeasure})
                      </option>
                    );
                  })}
                </select>
              </div>

              <div>
                <label className="block text-xs font-bold text-neutral-600 mb-1.5">
                  Quantity to Deduct
                </label>
                <input
                  type="number"
                  min="1"
                  required
                  value={stockOutForm.quantity}
                  onChange={(e) =>
                    setStockOutForm((f) => ({ ...f, quantity: e.target.value }))
                  }
                  placeholder="e.g. 50"
                  className="w-full text-xs px-3 py-2 rounded-xl border border-neutral-200 outline-none text-neutral-800 focus:border-[color:var(--eco-primary)]"
                />
              </div>

              <div>
                <label className="block text-xs font-bold text-neutral-600 mb-1.5">
                  Reference Document
                </label>
                <input
                  type="text"
                  required
                  value={stockOutForm.reference}
                  onChange={(e) =>
                    setStockOutForm((f) => ({
                      ...f,
                      reference: e.target.value,
                    }))
                  }
                  placeholder="e.g. SO-5001 or MO-77210"
                  className="w-full text-xs px-3 py-2 rounded-xl border border-neutral-200 outline-none text-neutral-800 focus:border-[color:var(--eco-primary)]"
                />
              </div>

              <div>
                <label className="block text-xs font-bold text-neutral-600 mb-1.5">
                  Notes
                </label>
                <textarea
                  value={stockOutForm.notes}
                  onChange={(e) =>
                    setStockOutForm((f) => ({ ...f, notes: e.target.value }))
                  }
                  placeholder="Additional outbound notes..."
                  rows={2}
                  className="w-full text-xs px-3 py-2 rounded-xl border border-neutral-200 outline-none text-neutral-800 focus:border-[color:var(--eco-primary)] resize-none"
                />
              </div>

              <button
                type="submit"
                disabled={isSubmit}
                className="w-full py-2.5 bg-rose-600 hover:bg-rose-700 text-white text-xs font-bold rounded-xl flex items-center justify-center gap-1.5 cursor-pointer shadow-md transition-colors"
              >
                {isSubmit ? (
                  <>
                    <Loader2 className="w-3.5 h-3.5 animate-spin" />
                    Recording...
                  </>
                ) : (
                  <>
                    <TrendingDown className="w-3.5 h-3.5" />
                    Submit Stock Out
                  </>
                )}
              </button>
            </form>
          </div>

          {/* Outbound Logs */}
          <div className="bg-white border border-[color:var(--eco-border)] rounded-3xl p-6 lg:col-span-2 space-y-6">
            <div>
              <h4 className="text-lg font-black text-neutral-900 tracking-tight">
                Recent Outbound History
              </h4>
              <p className="text-xs font-medium text-neutral-500 mt-0.5">
                Logs of order shipments and production issues
              </p>
            </div>

            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse text-xs">
                <thead>
                  <tr className="border-b border-neutral-100 text-neutral-400 font-bold uppercase tracking-wider">
                    <th className="pb-3 font-semibold">Transaction ID</th>
                    <th className="pb-3 font-semibold">Ledger Type</th>
                    <th className="pb-3 font-semibold">Item Details</th>
                    <th className="pb-3 font-semibold">Quantity Deducted</th>
                    <th className="pb-3 font-semibold">Source Storage</th>
                    <th className="pb-3 font-semibold">Reference Document</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-neutral-50">
                  {data.transactions
                    .filter((tx) => tx.type === "OUT")
                    .map((tx) => (
                      <tr key={tx.id} className="hover:bg-neutral-50/50">
                        <td className="py-4 font-mono font-bold text-neutral-500">
                          {tx.id}
                        </td>
                        <td className="py-4">
                          <span
                            className={`px-2 py-0.5 rounded font-bold text-[10px] border ${getTxTypeBadgeClass(tx.type)}`}
                          >
                            {tx.type} ({tx.source})
                          </span>
                        </td>
                        <td className="py-4">
                          <p className="font-bold text-neutral-800">
                            {tx.itemName}
                          </p>
                          <p className="text-[10px] text-neutral-400 font-mono mt-0.5">
                            {tx.sku}
                          </p>
                        </td>
                        <td className="py-4 font-black text-rose-600">
                          -{tx.quantity}
                        </td>
                        <td className="py-4 text-neutral-600">
                          {tx.warehouseName}
                          {tx.binId && (
                            <span className="font-mono text-[10px] bg-neutral-100 px-1.5 py-0.5 rounded text-neutral-500 ml-1">
                              {tx.binId}
                            </span>
                          )}
                        </td>
                        <td className="py-4 font-bold text-neutral-500">
                          {tx.referenceType}: {tx.referenceId}
                        </td>
                      </tr>
                    ))}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {/* 6. Transfers Tab */}
      {activeTab === "transfers" && (
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-8 animate-fadeIn">
          {/* Transfer Form */}
          <div className="bg-white border border-[color:var(--eco-border)] rounded-3xl p-6 h-fit space-y-6">
            <div>
              <h4 className="text-lg font-black text-neutral-900 tracking-tight">
                Warehouse Stock Transfer
              </h4>
              <p className="text-xs font-medium text-neutral-500 mt-0.5">
                Move quantities between bins or warehouse buildings
              </p>
            </div>

            <form onSubmit={handleTransfer} className="space-y-4">
              <div>
                <label className="block text-xs font-bold text-neutral-600 mb-1.5">
                  Select Item
                </label>
                <select
                  value={transferForm.itemId}
                  onChange={(e) =>
                    setTransferForm((f) => ({ ...f, itemId: e.target.value }))
                  }
                  className="w-full text-xs px-3 py-2 rounded-xl border border-neutral-200 outline-none bg-white text-neutral-700 focus:border-[color:var(--eco-primary)] cursor-pointer"
                >
                  {data.items.map((item) => (
                    <option key={item.id} value={item.id}>
                      {item.name}
                    </option>
                  ))}
                </select>
              </div>

              <div className="border-t border-dashed border-neutral-100 pt-3 space-y-3">
                <p className="text-[10px] font-black uppercase text-rose-600 tracking-wider">
                  Source (From)
                </p>
                <div className="grid grid-cols-2 gap-2">
                  <div>
                    <label className="block text-[10px] font-bold text-neutral-500 mb-1">
                      Warehouse
                    </label>
                    <select
                      value={transferForm.fromWarehouseId}
                      onChange={(e) => {
                        const whId = e.target.value;
                        const wh = data.warehouses.find((w) => w.id === whId);
                        const bin = wh?.locations[0]?.bins[0];
                        setTransferForm((f) => ({
                          ...f,
                          fromWarehouseId: whId,
                          fromBinId: bin?.id || "",
                        }));
                      }}
                      className="w-full text-xs px-2 py-1.5 rounded-xl border border-neutral-200 outline-none bg-white focus:border-[color:var(--eco-primary)]"
                    >
                      {data.warehouses.map((w) => (
                        <option key={w.id} value={w.id}>
                          {w.code}
                        </option>
                      ))}
                    </select>
                  </div>

                  <div>
                    <label className="block text-[10px] font-bold text-neutral-500 mb-1">
                      Bin
                    </label>
                    <select
                      value={transferForm.fromBinId}
                      onChange={(e) =>
                        setTransferForm((f) => ({
                          ...f,
                          fromBinId: e.target.value,
                        }))
                      }
                      className="w-full text-xs px-2 py-1.5 rounded-xl border border-neutral-200 outline-none bg-white focus:border-[color:var(--eco-primary)]"
                    >
                      {data.warehouses
                        .find((w) => w.id === transferForm.fromWarehouseId)
                        ?.locations.flatMap((l) => l.bins)
                        .map((b) => {
                          const entry = b.stock.find(
                            (e) => e.itemId === transferForm.itemId,
                          );
                          const qty = entry?.quantity || 0;
                          return (
                            <option key={b.id} value={b.id}>
                              {b.name} (Avail: {qty})
                            </option>
                          );
                        }) || <option value="">None</option>}
                    </select>
                  </div>
                </div>
              </div>

              <div className="border-t border-dashed border-neutral-100 pt-3 space-y-3">
                <p className="text-[10px] font-black uppercase text-emerald-600 tracking-wider">
                  Destination (To)
                </p>
                <div className="grid grid-cols-2 gap-2">
                  <div>
                    <label className="block text-[10px] font-bold text-neutral-500 mb-1">
                      Warehouse
                    </label>
                    <select
                      value={transferForm.toWarehouseId}
                      onChange={(e) => {
                        const whId = e.target.value;
                        const wh = data.warehouses.find((w) => w.id === whId);
                        const bin = wh?.locations[0]?.bins[0];
                        setTransferForm((f) => ({
                          ...f,
                          toWarehouseId: whId,
                          toBinId: bin?.id || "",
                        }));
                      }}
                      className="w-full text-xs px-2 py-1.5 rounded-xl border border-neutral-200 outline-none bg-white focus:border-[color:var(--eco-primary)]"
                    >
                      {data.warehouses.map((w) => (
                        <option key={w.id} value={w.id}>
                          {w.code}
                        </option>
                      ))}
                    </select>
                  </div>

                  <div>
                    <label className="block text-[10px] font-bold text-neutral-500 mb-1">
                      Bin
                    </label>
                    <select
                      value={transferForm.toBinId}
                      onChange={(e) =>
                        setTransferForm((f) => ({
                          ...f,
                          toBinId: e.target.value,
                        }))
                      }
                      className="w-full text-xs px-2 py-1.5 rounded-xl border border-neutral-200 outline-none bg-white focus:border-[color:var(--eco-primary)]"
                    >
                      {data.warehouses
                        .find((w) => w.id === transferForm.toWarehouseId)
                        ?.locations.flatMap((l) => l.bins)
                        .map((b) => (
                          <option key={b.id} value={b.id}>
                            {b.name}
                          </option>
                        )) || <option value="">None</option>}
                    </select>
                  </div>
                </div>
              </div>

              <div>
                <label className="block text-xs font-bold text-neutral-600 mb-1.5">
                  Quantity to Transfer
                </label>
                <input
                  type="number"
                  min="1"
                  required
                  value={transferForm.quantity}
                  onChange={(e) =>
                    setTransferForm((f) => ({ ...f, quantity: e.target.value }))
                  }
                  placeholder="e.g. 20"
                  className="w-full text-xs px-3 py-2 rounded-xl border border-neutral-200 outline-none text-neutral-800 focus:border-[color:var(--eco-primary)]"
                />
              </div>

              <button
                type="submit"
                disabled={isSubmit}
                className="w-full py-2.5 bg-[color:var(--eco-primary)] hover:bg-[color:var(--eco-primary-dark)] text-white text-xs font-bold rounded-xl flex items-center justify-center gap-1.5 cursor-pointer shadow-md transition-colors"
              >
                {isSubmit ? (
                  <>
                    <Loader2 className="w-3.5 h-3.5 animate-spin" />
                    Processing...
                  </>
                ) : (
                  <>
                    <ArrowLeftRight className="w-3.5 h-3.5" />
                    Submit Transfer
                  </>
                )}
              </button>
            </form>
          </div>

          {/* Transfers History */}
          <div className="bg-white border border-[color:var(--eco-border)] rounded-3xl p-6 lg:col-span-2 space-y-6">
            <div>
              <h4 className="text-lg font-black text-neutral-900 tracking-tight">
                Stock Transfer History
              </h4>
              <p className="text-xs font-medium text-neutral-500 mt-0.5">
                Logs of internal inventory movements
              </p>
            </div>

            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse text-xs">
                <thead>
                  <tr className="border-b border-neutral-100 text-neutral-400 font-bold uppercase tracking-wider">
                    <th className="pb-3 font-semibold">Transfer ID</th>
                    <th className="pb-3 font-semibold">Item & SKU</th>
                    <th className="pb-3 font-semibold">Quantity</th>
                    <th className="pb-3 font-semibold">Source (From)</th>
                    <th className="pb-3 font-semibold">Destination (To)</th>
                    <th className="pb-3 font-semibold">Date</th>
                    <th className="pb-3 font-semibold text-center">Status</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-neutral-50">
                  {data.transfers.map((trf) => (
                    <tr key={trf.id} className="hover:bg-neutral-50/50">
                      <td className="py-4 font-mono font-bold text-neutral-500">
                        {trf.id}
                      </td>
                      <td className="py-4">
                        <p className="font-bold text-neutral-800">
                          {trf.itemName}
                        </p>
                        <p className="text-[10px] text-neutral-400 font-mono mt-0.5">
                          {trf.sku}
                        </p>
                      </td>
                      <td className="py-4 font-black text-neutral-800">
                        {trf.quantity}
                      </td>
                      <td className="py-4 text-neutral-500">
                        {trf.fromWarehouseName}{" "}
                        <span className="font-mono text-[9px] bg-neutral-100 px-1 py-0.5 rounded text-neutral-500">
                          {trf.fromBinId}
                        </span>
                      </td>
                      <td className="py-4 text-neutral-500">
                        {trf.toWarehouseName}{" "}
                        <span className="font-mono text-[9px] bg-neutral-100 px-1 py-0.5 rounded text-neutral-500">
                          {trf.toBinId}
                        </span>
                      </td>
                      <td className="py-4 text-neutral-400">{trf.date}</td>
                      <td className="py-4 text-center">
                        {trf.status === "Pending" ? (
                          <button
                            onClick={() => handleCompleteTransfer(trf.id)}
                            className="px-3 py-1 bg-amber-500 hover:bg-amber-600 text-white text-[10px] font-bold rounded-lg cursor-pointer flex items-center gap-1 mx-auto"
                          >
                            <Clock className="w-3 h-3" /> Complete
                          </button>
                        ) : (
                          <span className="px-2.5 py-1 rounded-full text-[10px] font-bold bg-emerald-50 text-emerald-800 border border-emerald-100 inline-block">
                            Completed
                          </span>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      

      {/* --- Dialog Modals --- */}

      {/* Purchase Request Modal */}
      {isPurchaseRequestModalOpen && (
        <div className="fixed inset-0 bg-neutral-900/40 backdrop-blur-sm z-50 flex items-center justify-center p-4">
          <div className="bg-white rounded-3xl border border-neutral-200 shadow-2xl max-w-md w-full p-6 space-y-4 animate-scaleUp">
            <div className="flex justify-between items-center border-b border-neutral-100 pb-3">
              <h5 className="text-md font-bold text-neutral-900 flex items-center gap-1.5">
                <ShoppingCart className="w-5 h-5 text-blue-600" />
                Request to Purchase
              </h5>
              <button
                onClick={() => setIsPurchaseRequestModalOpen(false)}
                className="p-1 hover:bg-neutral-100 rounded-lg text-neutral-400 cursor-pointer animate-none"
              >
                <XCircle className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleCreatePurchaseRequest} className="space-y-4 text-xs">
              <div>
                <label className="block font-bold text-neutral-600 mb-1">
                  Select Product / SKU
                </label>
                <select
                  value={purchaseRequestForm.itemId || "CUSTOM"}
                  onChange={(e) => {
                    const val = e.target.value;
                    if (val === "CUSTOM") {
                      setPurchaseRequestForm((f) => ({
                        ...f,
                        itemId: "",
                        sku: "",
                        name: "",
                        unitOfMeasure: "pcs",
                        unitCost: 10.0,
                      }));
                    } else {
                      const selectedItem = data.items.find((i) => i.id === val);
                      if (selectedItem) {
                        setPurchaseRequestForm((f) => ({
                          ...f,
                          itemId: selectedItem.id,
                          sku: selectedItem.sku,
                          name: selectedItem.name,
                          unitOfMeasure: selectedItem.unitOfMeasure,
                          unitCost: selectedItem.unitCost,
                        }));
                      }
                    }
                  }}
                  className="w-full px-3 py-2 rounded-xl border border-neutral-200 bg-white outline-none text-neutral-800 focus:border-[color:var(--eco-primary)] cursor-pointer"
                >
                  <option value="CUSTOM">-- Custom / Non-catalog Item --</option>
                  {data.items.map((item) => (
                    <option key={item.id} value={item.id}>
                      {item.sku} - {item.name}
                    </option>
                  ))}
                </select>
              </div>

              <div className="grid grid-cols-2 gap-2">
                <div>
                  <label className="block font-bold text-neutral-600 mb-1">
                    SKU Code
                  </label>
                  <input
                    type="text"
                    required
                    value={purchaseRequestForm.sku}
                    onChange={(e) =>
                      setPurchaseRequestForm((f) => ({
                        ...f,
                        sku: e.target.value.toUpperCase(),
                      }))
                    }
                    disabled={!!purchaseRequestForm.itemId}
                    placeholder="e.g. SKU-TIN-SHEET"
                    className="w-full px-3 py-2 rounded-xl border border-neutral-200 outline-none text-neutral-850 focus:border-[color:var(--eco-primary)] disabled:bg-neutral-50 disabled:text-neutral-400"
                  />
                </div>

                <div>
                  <label className="block font-bold text-neutral-600 mb-1">
                    Product Name
                  </label>
                  <input
                    type="text"
                    required
                    value={purchaseRequestForm.name}
                    onChange={(e) =>
                      setPurchaseRequestForm((f) => ({
                        ...f,
                        name: e.target.value,
                      }))
                    }
                    disabled={!!purchaseRequestForm.itemId}
                    placeholder="e.g. Titanium Sheet Metal"
                    className="w-full px-3 py-2 rounded-xl border border-neutral-200 outline-none text-neutral-850 focus:border-[color:var(--eco-primary)] disabled:bg-neutral-50 disabled:text-neutral-400"
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-2">
                <div>
                  <label className="block font-bold text-neutral-600 mb-1">
                    Unit of Measure
                  </label>
                  <input
                    type="text"
                    required
                    value={purchaseRequestForm.unitOfMeasure}
                    onChange={(e) =>
                      setPurchaseRequestForm((f) => ({
                        ...f,
                        unitOfMeasure: e.target.value,
                      }))
                    }
                    disabled={!!purchaseRequestForm.itemId}
                    placeholder="e.g. pcs, kg, roll"
                    className="w-full px-3 py-2 rounded-xl border border-neutral-200 outline-none text-neutral-850 focus:border-[color:var(--eco-primary)] disabled:bg-neutral-50 disabled:text-neutral-400"
                  />
                </div>

                <div>
                  <label className="block font-bold text-neutral-600 mb-1">
                    Estimated Unit Cost (RM)
                  </label>
                  <input
                    type="number"
                    step="0.01"
                    min="0.01"
                    required
                    value={purchaseRequestForm.unitCost}
                    onChange={(e) =>
                      setPurchaseRequestForm((f) => ({
                        ...f,
                        unitCost: parseFloat(e.target.value) || 0,
                      }))
                    }
                    disabled={!!purchaseRequestForm.itemId}
                    className="w-full px-3 py-2 rounded-xl border border-neutral-200 outline-none text-neutral-850 focus:border-[color:var(--eco-primary)] disabled:bg-neutral-50 disabled:text-neutral-400"
                  />
                </div>
              </div>

              <div>
                <label className="block font-bold text-neutral-600 mb-1 text-blue-700">
                  Quantity (Units to purchase) *
                </label>
                <input
                  type="number"
                  min="1"
                  required
                  value={purchaseRequestForm.quantity}
                  onChange={(e) =>
                    setPurchaseRequestForm((f) => ({
                      ...f,
                      quantity: parseInt(e.target.value) || 0,
                    }))
                  }
                  placeholder="e.g. 250"
                  className="w-full px-3 py-2 text-sm font-bold rounded-xl border-2 border-blue-200 outline-none text-neutral-850 focus:border-blue-500"
                />
              </div>

              <div className="bg-blue-50/80 rounded-2xl p-4 text-[11px] text-blue-900 border border-blue-100 flex items-center justify-between">
                <span className="font-semibold">Calculated Est. Total Cost:</span>
                <span className="text-sm font-black text-blue-950 font-mono">
                  RM {(purchaseRequestForm.quantity * purchaseRequestForm.unitCost).toLocaleString(undefined, { minimumFractionDigits: 2 })}
                </span>
              </div>

              <button
                type="submit"
                disabled={isSubmit}
                className="w-full py-2.5 bg-blue-600 hover:bg-blue-700 text-white text-xs font-bold rounded-xl flex items-center justify-center gap-1.5 cursor-pointer shadow-md transition-colors"
              >
                {isSubmit ? (
                  <Loader2 className="w-3.5 h-3.5 animate-spin" />
                ) : (
                  "Submit Purchase Request"
                )}
              </button>
            </form>
          </div>
        </div>
      )}

      {/* 1. Add Product Item Modal */}
      {isItemModalOpen && (
        <div className="fixed inset-0 bg-neutral-900/40 backdrop-blur-sm z-50 flex items-center justify-center p-4">
          <div className="bg-white rounded-3xl border border-neutral-200 shadow-2xl max-w-md w-full p-6 space-y-4 animate-scaleUp">
            <div className="flex justify-between items-center border-b border-neutral-100 pb-3">
              <h5 className="text-md font-bold text-neutral-900">
                Add New Product Item
              </h5>
              <button
                onClick={() => setIsItemModalOpen(false)}
                className="p-1 hover:bg-neutral-100 rounded-lg text-neutral-400 cursor-pointer animate-none"
              >
                <XCircle className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleCreateItem} className="space-y-4 text-xs">
              <div>
                <label className="block font-bold text-neutral-600 mb-1">
                  SKU Code
                </label>
                <input
                  type="text"
                  required
                  value={newItem.sku}
                  onChange={(e) =>
                    setNewItem((f) => ({
                      ...f,
                      sku: e.target.value.toUpperCase(),
                    }))
                  }
                  placeholder="e.g. SKU-AL-CASE-V3"
                  className="w-full px-3 py-2 rounded-xl border border-neutral-200 outline-none text-neutral-800 focus:border-[color:var(--eco-primary)]"
                />
              </div>

              <div>
                <label className="block font-bold text-neutral-600 mb-1">
                  Product Name
                </label>
                <input
                  type="text"
                  required
                  value={newItem.name}
                  onChange={(e) =>
                    setNewItem((f) => ({ ...f, name: e.target.value }))
                  }
                  placeholder="e.g. Aluminum Casing V3"
                  className="w-full px-3 py-2 rounded-xl border border-neutral-200 outline-none text-neutral-800 focus:border-[color:var(--eco-primary)]"
                />
              </div>

              <div className="grid grid-cols-2 gap-2">
                <div>
                  <label className="block font-bold text-neutral-600 mb-1">
                    Category
                  </label>
                  <select
                    value={newItem.category}
                    onChange={(e) =>
                      setNewItem((f) => ({
                        ...f,
                        category: e.target.value as any,
                      }))
                    }
                    className="w-full px-3 py-2 rounded-xl border border-neutral-200 outline-none bg-white text-neutral-800 focus:border-[color:var(--eco-primary)]"
                  >
                    <option value="Raw Materials">Raw Materials</option>
                    <option value="WIP">WIP</option>
                    <option value="Finished Goods">Finished Goods</option>
                    <option value="Packaging">Packaging</option>
                    <option value="Consumables">Consumables</option>
                  </select>
                </div>

                <div>
                  <label className="block font-bold text-neutral-600 mb-1">
                    Unit of Measure
                  </label>
                  <input
                    type="text"
                    required
                    value={newItem.unitOfMeasure}
                    onChange={(e) =>
                      setNewItem((f) => ({
                        ...f,
                        unitOfMeasure: e.target.value,
                      }))
                    }
                    placeholder="e.g. pcs, kg, roll"
                    className="w-full px-3 py-2 rounded-xl border border-neutral-200 outline-none text-neutral-800 focus:border-[color:var(--eco-primary)]"
                  />
                </div>
              </div>

              <div className="grid grid-cols-3 gap-2">
                <div>
                  <label className="block font-bold text-neutral-500 mb-1">
                    Min Threshold
                  </label>
                  <input
                    type="number"
                    min="1"
                    value={newItem.minStock}
                    onChange={(e) =>
                      setNewItem((f) => ({
                        ...f,
                        minStock: parseInt(e.target.value) || 0,
                      }))
                    }
                    className="w-full px-2 py-2 rounded-xl border border-neutral-200 outline-none text-neutral-800 text-center"
                  />
                </div>

                <div>
                  <label className="block font-bold text-neutral-500 mb-1">
                    Max Threshold
                  </label>
                  <input
                    type="number"
                    min="1"
                    value={newItem.maxStock}
                    onChange={(e) =>
                      setNewItem((f) => ({
                        ...f,
                        maxStock: parseInt(e.target.value) || 0,
                      }))
                    }
                    className="w-full px-2 py-2 rounded-xl border border-neutral-200 outline-none text-neutral-800 text-center"
                  />
                </div>

                <div>
                  <label className="block font-bold text-neutral-500 mb-1">
                    Unit Cost (RM)
                  </label>
                  <input
                    type="number"
                    step="0.01"
                    min="0.01"
                    value={newItem.unitCost}
                    onChange={(e) =>
                      setNewItem((f) => ({
                        ...f,
                        unitCost: parseFloat(e.target.value) || 0,
                      }))
                    }
                    className="w-full px-2 py-2 rounded-xl border border-neutral-200 outline-none text-neutral-800 text-center"
                  />
                </div>
              </div>

              <button
                type="submit"
                disabled={isSubmit}
                className="w-full py-2.5 bg-[color:var(--eco-primary)] hover:bg-[color:var(--eco-primary-dark)] text-white text-xs font-bold rounded-xl flex items-center justify-center gap-1.5 cursor-pointer shadow-md transition-colors"
              >
                {isSubmit ? (
                  <Loader2 className="w-3.5 h-3.5 animate-spin" />
                ) : (
                  "Save New Item"
                )}
              </button>
            </form>
          </div>
        </div>
      )}

      {/* 2. Add Warehouse Modal */}
      {isWarehouseModalOpen && (
        <div className="fixed inset-0 bg-neutral-900/40 backdrop-blur-sm z-50 flex items-center justify-center p-4">
          <div className="bg-white rounded-3xl border border-neutral-200 shadow-2xl max-w-sm w-full p-6 space-y-4">
            <div className="flex justify-between items-center border-b border-neutral-100 pb-3">
              <h5 className="text-md font-bold text-neutral-900">
                Add New Warehouse
              </h5>
              <button
                onClick={() => setIsWarehouseModalOpen(false)}
                className="p-1 hover:bg-neutral-100 rounded-lg text-neutral-400 cursor-pointer"
              >
                <XCircle className="w-5 h-5" />
              </button>
            </div>

            <form
              onSubmit={handleCreateWarehouse}
              className="space-y-4 text-xs"
            >
              <div>
                <label className="block font-bold text-neutral-600 mb-1">
                  Warehouse Name
                </label>
                <input
                  type="text"
                  required
                  value={newWh.name}
                  onChange={(e) =>
                    setNewWh((f) => ({ ...f, name: e.target.value }))
                  }
                  placeholder="e.g. Assembly Building D"
                  className="w-full px-3 py-2 rounded-xl border border-neutral-200 outline-none focus:border-[color:var(--eco-primary)]"
                />
              </div>

              <div>
                <label className="block font-bold text-neutral-600 mb-1">
                  Warehouse Code
                </label>
                <input
                  type="text"
                  required
                  value={newWh.code}
                  onChange={(e) =>
                    setNewWh((f) => ({
                      ...f,
                      code: e.target.value.toUpperCase(),
                    }))
                  }
                  placeholder="e.g. WH-ASY-D"
                  className="w-full px-3 py-2 rounded-xl border border-neutral-200 outline-none focus:border-[color:var(--eco-primary)]"
                />
              </div>

              <div>
                <label className="block font-bold text-neutral-600 mb-1">
                  Physical Location / Address
                </label>
                <input
                  type="text"
                  required
                  value={newWh.location}
                  onChange={(e) =>
                    setNewWh((f) => ({ ...f, location: e.target.value }))
                  }
                  placeholder="e.g. Detroit, MI - Building D"
                  className="w-full px-3 py-2 rounded-xl border border-neutral-200 outline-none focus:border-[color:var(--eco-primary)]"
                />
              </div>

              <button
                type="submit"
                disabled={isSubmit}
                className="w-full py-2.5 bg-[color:var(--eco-primary)] hover:bg-[color:var(--eco-primary-dark)] text-white text-xs font-bold rounded-xl flex items-center justify-center gap-1.5 cursor-pointer shadow-md transition-colors"
              >
                {isSubmit ? (
                  <Loader2 className="w-3.5 h-3.5 animate-spin" />
                ) : (
                  "Save Warehouse"
                )}
              </button>
            </form>
          </div>
        </div>
      )}

      {/* 3. Add Location Modal */}
      {isLocationModalOpen && (
        <div className="fixed inset-0 bg-neutral-900/40 backdrop-blur-sm z-50 flex items-center justify-center p-4">
          <div className="bg-white rounded-3xl border border-neutral-200 shadow-2xl max-w-sm w-full p-6 space-y-4">
            <div className="flex justify-between items-center border-b border-neutral-100 pb-3">
              <h5 className="text-md font-bold text-neutral-900">
                Add Storage Location
              </h5>
              <button
                onClick={() => setIsLocationModalOpen(false)}
                className="p-1 hover:bg-neutral-100 rounded-lg text-neutral-400 cursor-pointer"
              >
                <XCircle className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleCreateLocation} className="space-y-4 text-xs">
              <div>
                <label className="block font-bold text-neutral-600 mb-1">
                  Location Name / Code
                </label>
                <input
                  type="text"
                  required
                  value={newLocName}
                  onChange={(e) => setNewLocName(e.target.value)}
                  placeholder="e.g. Aisle C or Row 4"
                  className="w-full px-3 py-2 rounded-xl border border-neutral-200 outline-none focus:border-[color:var(--eco-primary)]"
                />
              </div>

              <button
                type="submit"
                disabled={isSubmit}
                className="w-full py-2.5 bg-[color:var(--eco-primary)] hover:bg-[color:var(--eco-primary-dark)] text-white text-xs font-bold rounded-xl flex items-center justify-center gap-1.5 cursor-pointer shadow-md transition-colors"
              >
                {isSubmit ? (
                  <Loader2 className="w-3.5 h-3.5 animate-spin" />
                ) : (
                  "Save Location"
                )}
              </button>
            </form>
          </div>
        </div>
      )}

      {/* 4. Add Bin Modal */}
      {isBinModalOpen && (
        <div className="fixed inset-0 bg-neutral-900/40 backdrop-blur-sm z-50 flex items-center justify-center p-4">
          <div className="bg-white rounded-3xl border border-neutral-200 shadow-2xl max-w-sm w-full p-6 space-y-4">
            <div className="flex justify-between items-center border-b border-neutral-100 pb-3">
              <h5 className="text-md font-bold text-neutral-900">
                Add Bin to Storage Location
              </h5>
              <button
                onClick={() => setIsBinModalOpen(false)}
                className="p-1 hover:bg-neutral-100 rounded-lg text-neutral-400 cursor-pointer"
              >
                <XCircle className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleCreateBin} className="space-y-4 text-xs">
              <div>
                <label className="block font-bold text-neutral-600 mb-1">
                  Bin Name
                </label>
                <input
                  type="text"
                  required
                  value={newBinName}
                  onChange={(e) => setNewBinName(e.target.value)}
                  placeholder="e.g. Bin C12"
                  className="w-full px-3 py-2 rounded-xl border border-neutral-200 outline-none focus:border-[color:var(--eco-primary)]"
                />
              </div>

              <button
                type="submit"
                disabled={isSubmit}
                className="w-full py-2.5 bg-[color:var(--eco-primary)] hover:bg-[color:var(--eco-primary-dark)] text-white text-xs font-bold rounded-xl flex items-center justify-center gap-1.5 cursor-pointer shadow-md transition-colors"
              >
                {isSubmit ? (
                  <Loader2 className="w-3.5 h-3.5 animate-spin" />
                ) : (
                  "Save Bin"
                )}
              </button>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}

export default function InventoryDashboard() {
  return (
    <Suspense
      fallback={
        <div className="flex items-center justify-center min-h-[400px]">
          <Loader2 className="w-8 h-8 animate-spin text-[color:var(--eco-primary)]" />
        </div>
      }
    >
      <InventoryDashboardContent />
    </Suspense>
  );
}
