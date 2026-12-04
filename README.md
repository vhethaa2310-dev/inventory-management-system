# Inventory Management System

A real-time inventory management module built with Next.js and TypeScript. Developed as a personal prototype to explore ERP-style inventory workflows.

## Features

- **Dashboard** — live overview of stock levels, low-stock alerts, and recent transactions
- **Items Management** — add and manage inventory items with SKU, unit of measure, and cost
- **Warehouse & Locations** — manage multiple warehouses, storage locations, and bin-level tracking
- **Stock In / Stock Out** — record incoming and outgoing stock movements with full transaction history
- **Stock Transfers** — transfer stock between warehouses and locations
- **Purchase Requests** — raise purchase requests directly from low-stock items

## Tech Stack

- **Framework:** Next.js 14 (App Router)
- **Language:** TypeScript
- **UI:** Tailwind CSS + Lucide Icons
- **State:** React hooks with modular core logic
- **Architecture:** Monorepo structure with separated module packages

## Getting Started

```bash
# Install dependencies
npm install

# Run the development server
npm run dev
```

Open [http://localhost:3000/inventory](http://localhost:3000/inventory) in your browser.

## Project Structure

```
app/
└── inventory/
    └── page.tsx       # Main inventory dashboard (tabs: dashboard, items, warehouses, stock in/out, transfers)

packages/
└── module-inventory/
    └── src/
        ├── core.ts    # Inventory business logic
        ├── types.ts   # TypeScript type definitions
        └── index.ts   # Module exports
```

## Screenshots

> Dashboard with real-time stock overview, warehouse management, and transaction tracking.

## Author

Vhethaashini Thangaraju  
[LinkedIn](https://linkedin.com/in/vhethaashini-thangaraju) · [GitHub](https://github.com/vhethaa2310-dev)
