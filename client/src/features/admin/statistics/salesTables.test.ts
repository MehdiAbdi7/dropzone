import { describe, expect, it } from "vitest";
import type { HistoryOrder, HistoryRepair } from "@/features/admin/api/historyApi";
import type { SoldItem } from "@/features/admin/api/statisticsApi";
import { product, variant } from "@/features/admin/catalog/export/fixtures";
import { salesWorkbook } from "./salesExcel";
import { salesDocument, type SalesInput } from "./salesTables";

const order = (over: Partial<HistoryOrder> = {}): HistoryOrder => ({
  id: 1, number: 1001, dailyNumber: 1, reference: "101226-01", businessDate: "2026-12-09", type: "in_store", status: "picked_up", fullName: "Karim B.", phone: "0555123456",
  total: 95_000, shippingFee: 0, paid: 95_000, cashedOn: ["2026-12-10"], saleDate: "2026-12-10", profit: 20_000, discount: 0, methods: ["cash"], payments: [{ method: "cash", amount: 95_000 }],
  products: [], reservationMode: null, advanceAmount: null, ...over,
});
const item = (over: Partial<SoldItem> = {}): SoldItem => ({
  orderId: 1, reference: "SMART0002", name: "iPhone 15 Pro", options: { Couleur: "Noir", Stockage: "128 Go" }, condition: "refurbished", conditionReport: "Note 9/10", warrantyMonths: 6,
  quantity: 1, unitPrice: 90_000, listPrice: 95_000, unitCost: 70_000, isGift: false,
  product: { ...product(), specs: { Écran: "6,1 pouces" } },
  variant: variant({ reference: "SMART0002", grade: 9, batteryHealth: 88, replacedParts: ["Écran", "Batterie"], compatibleParts: ["Écran"], defects: ["Rayure légère"], serialNumber: "356789012345678" }), ...over,
});
const cable = item({ reference: "ACC1", name: "Câble", options: {}, condition: "new", warrantyMonths: null, quantity: 2, unitPrice: 2_500, listPrice: 2_500, unitCost: null, product: null, variant: null, conditionReport: null });
const repair: HistoryRepair = { id: 1, number: 1, reference: "R-1", fullName: "Lina", phone: "0555", deviceName: "iPhone 12", underWarranty: false, replacement: false, returnedOn: "2026-12-11", paidAmount: 8_000, partsCost: 3_000, profit: 5_000, payMethod: "cash" };
const input: SalesInput = { period: "Décembre 2026", choices: "Tous les canaux", orders: [order()], items: [item(), cable], repairs: [], withProfit: false };

const read = (over: Partial<SalesInput> = {}, name = "Occasions") => {
  const found = salesDocument({ ...input, ...over }).pages.find((one) => one.name === name);
  const at = (row: number, head: string) => found?.rows[row]?.[found.columns.findIndex((column) => column.head === head)];
  const total = (head: string) => found?.total?.[found.columns.findIndex((column) => column.head === head)];
  return { at, total, heads: found?.columns.map((column) => column.head), rows: found?.rows, notes: found?.notes };
};

describe("salesDocument", () => {
  it("les occasions et les neufs dans deux tableaux, chacun avec son total", () => {
    expect(salesDocument(input).pages.map((one) => one.name)).toEqual(["Occasions", "Neufs", "Fiches techniques"]);
    expect([read().rows?.length, read().total("Total")]).toEqual([1, 90_000]);
    const sealed = read({}, "Neufs");
    expect([sealed.at(0, "Produit"), sealed.total("Quantité"), sealed.total("Total")]).toEqual(["Câble", 2, 5_000]);
    expect(sealed.heads).not.toContain("Défauts visibles");
  });

  it("une occasion : le client, la date de la vente, toute la fiche d'état et les prix", () => {
    const { at } = read();
    const heads = ["Date", "Client", "Téléphone", "Marque", "Produit", "Stockage", "Couleur", "État", "Note", "Batterie", "Pièces changées", "Défauts visibles", "IMEI / N° de série", "Garantie", "Quantité", "Prix avant remise", "Prix de vente"];
    expect(heads.map((head) => at(0, head))).toEqual([
      new Date("2026-12-10T00:00:00Z"), "Karim B.", "0555123456", "iPhone", "iPhone 15 Pro", "128 Go", "Noir", "Occasion", "9/10", "88 %", "Écran (compatible), Batterie (d'origine)", "Rayure légère", "356789012345678", "6 mois", 1, 95_000, 90_000,
    ]);
  });

  it("une occasion sans rien à signaler le dit, avec toutes les colonnes de l'état", () => {
    const { at, heads } = read({ items: [item({ variant: variant({ condition: "refurbished" }) })] });
    expect([at(0, "Pièces changées"), at(0, "Défauts visibles"), at(0, "Limitations")]).toEqual(["Aucune", "Aucun", "Aucune"]);
    expect(heads).toEqual(expect.arrayContaining(["Note", "Batterie", "Boîte", "Remarque", "IMEI / N° de série"]));
  });

  it("n'écrit ni prix d'achat ni bénéfice sans la case", () => {
    expect(read().heads?.filter((head) => /achat|bénéfice/i.test(head))).toEqual([]);
  });

  it("avec la case : achat et bénéfice, vides quand l'achat est inconnu, et le dit", () => {
    const { at, total } = read({ withProfit: true });
    expect([at(0, "Prix d'achat"), at(0, "Bénéfice"), total("Bénéfice")]).toEqual([70_000, 20_000, 20_000]);
    const sealed = read({ withProfit: true }, "Neufs");
    expect(sealed.at(0, "Bénéfice")).toBeNull();
    expect(sealed.notes).toEqual(["1 ligne sans prix d'achat : leur bénéfice n'est pas compté."]);
  });

  it("une vente à cheval sur les deux tableaux : les frais comptés une fois, le paiement dit dans chacun", () => {
    const orders = [order({ type: "delivery", shippingFee: 600, wilaya: "16 - Alger" })];
    const [used, sealed] = [read({ orders }), read({ orders }, "Neufs")];
    expect([used.total("Frais de livraison"), sealed.total("Frais de livraison"), used.at(0, "Wilaya")]).toEqual([600, undefined, "16 - Alger"]);
    expect(used.at(0, "Paiement")).toBeTruthy();
    expect(sealed.at(0, "Paiement")).toBe(used.at(0, "Paiement"));
  });

  it("le paiement dit qu'il couvre toute la vente, et l'addition est écrite", () => {
    const flat = (value: unknown) => String(value).replace(/\s/g, " ");
    const { at } = read();
    expect(flat(at(0, "Paiement"))).toBe("Espèces 95 000 DA (toute la vente, 3 articles)");
    expect(flat(at(0, "Détail de la vente"))).toBe("iPhone 15 Pro : 90 000 DA + 2 × Câble : 5 000 DA = 95 000 DA");
    expect(read({}, "Neufs").at(0, "Détail de la vente")).toBe(at(0, "Détail de la vente"));
    const whole = { shippingFee: 600, tradeIns: [{ modelName: "iPhone 12", price: 40_000 }] };
    expect(flat(read({ orders: [order(whole)], items: [item()] }).at(0, "Détail de la vente"))).toBe("iPhone 15 Pro : 90 000 DA + Livraison : 600 DA − Reprise : 40 000 DA = 50 600 DA");
    expect(read({ items: [item()] }).heads).not.toContain("Détail de la vente");
  });

  it("le prix avant remise n'est écrit que s'il y a eu une remise", () => {
    expect(read({ items: [item({ listPrice: 90_000 })] }).heads).not.toContain("Prix avant remise");
  });

  it("ne garde que les ventes montrées à l'écran", () => {
    expect(read({ items: [item(), item({ orderId: 2 })] }).rows).toHaveLength(1);
  });

  it("un produit supprimé garde ce que la vente a recopié", () => {
    expect(read({ items: [item({ product: null, variant: null })] }).at(0, "État à la vente")).toBe("Note 9/10");
  });

  it("la fiche technique : une ligne par produit, même vendu deux fois", () => {
    const { rows, at } = read({ items: [item(), item({ reference: "SMART0003" })] }, "Fiches techniques");
    expect(rows).toHaveLength(1);
    expect(at(0, "Écran")).toBe("6,1 pouces");
  });

  it("les réparations ont leur page, seules quand il n'y a pas de vente", () => {
    expect(salesDocument({ ...input, repairs: [repair] }).pages.map((one) => one.name)).toEqual(["Occasions", "Neufs", "Réparations", "Fiches techniques"]);
    expect(salesDocument({ ...input, orders: [], repairs: [repair] }).pages.map((one) => one.name)).toEqual(["Réparations"]);
    expect(read({ repairs: [repair] }, "Réparations").heads).not.toContain("Bénéfice");
    expect(read({ repairs: [repair], withProfit: true }, "Réparations").at(0, "Bénéfice")).toBe(5_000);
  });

  it("dit quand il n'y a rien", () => {
    const { overview, pages } = salesDocument({ ...input, orders: [] });
    expect([overview.notes, pages]).toEqual([["Aucune vente sur cette période."], []]);
  });

  it("le bilan : les chiffres clés, les réparations comprises, et le bénéfice seulement avec la case", () => {
    const { overview } = salesDocument({ ...input, repairs: [repair], withProfit: true });
    expect(overview).toMatchObject({ sales: 1, units: 3, revenue: 103_000, profit: 25_000 });
    expect(overview.kinds.map(({ label, revenue }) => [label, revenue])).toEqual([["Occasions", 90_000], ["Neufs", 5_000], ["Réparations", 8_000]]);
    expect(overview.best.map(({ label }) => label)).toEqual(["iPhone 15 Pro", "Câble"]);
    const without = salesDocument({ ...input, repairs: [repair] }).overview;
    expect([without.profit, ...without.kinds.map(({ profit }) => profit)]).toEqual([null, null, null, null]);
  });
});

describe("salesWorkbook", () => {
  const texts = (row: ({ value?: unknown } | null)[]) => row.flatMap((cell) => (cell?.value === undefined ? [] : [cell.value]));

  it("le bilan d'abord, puis une page par tableau, avec des lignes toutes de la même largeur", () => {
    const sheets = salesWorkbook(salesDocument({ ...input, repairs: [repair] }), null);
    expect(sheets.map(({ sheet }) => sheet)).toEqual(["Bilan", "Occasions", "Neufs", "Réparations", "Fiches techniques"]);
    for (const { data, columns } of sheets.slice(1)) expect(new Set(data.map((row) => row.length))).toEqual(new Set([columns.length]));
  });

  it("une page : le titre, les groupes, les en-têtes, puis le filtre sur les seules lignes vendues", () => {
    const used = salesWorkbook(salesDocument(input), null)[1];
    expect(texts(used.data[0])).toEqual(["Occasions · Décembre 2026"]);
    expect(texts(used.data[2])).toEqual(["VENTE ET CLIENT", "PRODUIT", "FICHE DE L'OCCASION", "PRIX", "RÈGLEMENT"]);
    expect(texts(used.data[3]).slice(0, 2)).toEqual(["Date", "Client"]);
    expect(used.autoFilter).toEqual({ from: { row: 4, column: 1 }, to: { row: 5, column: used.columns.length } });
  });

  it("n'écrit jamais le mot bénéfice sans la case, bilan compris", () => {
    const words = salesWorkbook(salesDocument({ ...input, repairs: [repair] }), null).flatMap(({ data }) => data.flatMap(texts)).join(" ");
    expect(words).not.toMatch(/bénéfice|achat|coût/i);
  });
});
