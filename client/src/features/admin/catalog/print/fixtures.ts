import type { SheetProduct, SheetVariant } from "@/features/admin/api/catalogSheetApi";

// Des produits d'essai pour les tests de la feuille du catalogue.
export const variant = (over: Partial<SheetVariant> = {}): SheetVariant => ({
  id: 1,
  sku: "SKU-1",
  reference: null,
  options: {},
  condition: "new",
  grade: null,
  batteryHealth: null,
  price: 100000,
  purchasePrice: null,
  stock: 1,
  status: "published",
  warrantyMonths: null,
  origin: null,
  withBox: null,
  replacedParts: [],
  defects: [],
  limitations: [],
  details: null,
  ...over,
});

export const product = (over: Partial<SheetProduct> = {}): SheetProduct => ({
  id: 1,
  name: "iPhone 15 Pro",
  status: "published",
  category: { id: 1, name: "Smartphones" },
  brand: { id: 1, name: "iPhone" },
  maker: null,
  series: { id: 1, name: "iPhone 15" },
  model: { id: 1, name: "iPhone 15 Pro" },
  variants: [variant()],
  ...over,
});
