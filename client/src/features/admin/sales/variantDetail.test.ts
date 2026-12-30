import { describe, expect, it } from "vitest";
import { formatPrice } from "@/lib/format";
import type { AdminProduct, GiftOption } from "@/features/admin/api/productsApi";
import { hitOfVariant, variantDetailRows } from "./variantDetail";
import { makeHit } from "./variantHit.fixture";

// Ce que le bouton « Détail » de la vente (18/11) montre : une ligne par information, rien d'inventé.
const valueOf = (rows: { label: string; value: string }[], label: string) => rows.find((row) => row.label === label)?.value;

const deal = makeHit({
  condition: "refurbished",
  grade: 8,
  batteryHealth: 95,
  replacedParts: ["Écran", "Batterie"],
  compatibleParts: ["Écran"],
  defects: ["Rayure sur le dos"],
  limitations: ["Face ID absent"],
  withBox: false,
  details: "Comme neuf",
  warrantyMonths: 6,
  origin: "Europe",
  reference: "51057",
  purchasePrice: 180_000,
  gifts: [{ name: "Chargeur 20W", quantity: 1 }],
});

describe("variantDetailRows : une occasion", () => {
  const rows = variantDetailRows(deal);

  it("dit l'état de l'appareil : note, batterie, pièces changées, défauts, limitations, boîte", () => {
    expect(valueOf(rows, "Note")).toBe("8/10");
    expect(valueOf(rows, "Batterie")).toBe("95 %");
    expect(valueOf(rows, "Pièces changées")).toBe("Écran (compatible), Batterie (d'origine)");
    expect(valueOf(rows, "Défauts")).toBe("Rayure sur le dos");
    expect(valueOf(rows, "Limitations")).toBe("Face ID absent");
    expect(valueOf(rows, "Boîte")).toBe("Sans sa boîte d'origine");
  });

  it("donne la garantie, l'origine, la référence, les détails du gérant et les cadeaux", () => {
    expect(valueOf(rows, "Garantie")).toBe("6 mois");
    expect(valueOf(rows, "Origine")).toBe("Europe");
    expect(valueOf(rows, "Référence")).toBe("51057");
    expect(valueOf(rows, "Détails")).toBe("Comme neuf");
    expect(valueOf(rows, "Cadeaux offerts")).toBe("1 × Chargeur 20W");
  });

  it("donne le stock, le prix de vente et le prix d'achat", () => {
    expect(valueOf(rows, "Stock")).toBe("3 en stock");
    expect(valueOf(rows, "Prix de vente")).toBe(formatPrice(245_000));
    expect(valueOf(rows, "Prix d'achat")).toBe(formatPrice(180_000));
  });
});

// Le prix d'achat est une ligne « secrète » (27/11) : la fenêtre la cache derrière le code des prix d'achat. La fonction rend
// toujours le vrai prix et le drapeau ; c'est l'écran qui décide de le montrer.
describe("variantDetailRows : la ligne du prix d'achat est secrète", () => {
  it("marque le prix d'achat comme secret, et lui seul", () => {
    const rows = variantDetailRows(deal);
    expect(rows.filter((row) => row.secret).map((row) => row.label)).toEqual(["Prix d'achat"]);
  });

  it("garde le prix de vente et le reste de la fiche en clair", () => {
    const rows = variantDetailRows(deal);
    expect(rows.find((row) => row.label === "Prix de vente")?.secret).toBeUndefined();
    expect(rows.find((row) => row.label === "Garantie")?.secret).toBeUndefined();
  });

  it("un prix d'achat inconnu n'est pas secret : « non renseigné » ne révèle rien", () => {
    const row = variantDetailRows(makeHit({ purchasePrice: null })).find((r) => r.label === "Prix d'achat");
    expect(row).toEqual({ label: "Prix d'achat", value: "non renseigné" });
  });
});

// Le stockage et les numéros ont leur ligne (11/12) : avant, ils tenaient sur une seule ligne grise sous la photo.
describe("variantDetailRows : stockage, couleur et numéros", () => {
  const phone = makeHit({
    condition: "refurbished",
    reference: "IPHONE15PRO-128GO-BLANC-UNESIM-R1",
    options: { SIM: "Une SIM", Couleur: "Titane blanc", Stockage: "128 Go" },
    serialNumber: "356938035643809",
  });
  const rows = variantDetailRows(phone);
  const labels = rows.map((row) => row.label);

  it("donne une ligne par choix, le stockage et la couleur d'abord, le reste ensuite", () => {
    expect(labels.slice(0, 3)).toEqual(["Stockage", "Couleur", "SIM"]);
    expect(valueOf(rows, "Stockage")).toBe("128 Go");
    expect(valueOf(rows, "Couleur")).toBe("Titane blanc");
    expect(valueOf(rows, "SIM")).toBe("Une SIM");
  });

  it("donne la référence (le code-barres de l'étiquette) et l'IMEI d'une occasion", () => {
    expect(valueOf(rows, "Référence")).toBe("IPHONE15PRO-128GO-BLANC-UNESIM-R1");
    expect(valueOf(rows, "IMEI / N° de série")).toBe("356938035643809");
  });

  it("une occasion sans numéro saisi dit « non renseigné »", () => {
    expect(valueOf(variantDetailRows({ ...phone, serialNumber: null }), "IMEI / N° de série")).toBe("non renseigné");
  });

  it("un neuf scellé a une référence mais pas de ligne IMEI", () => {
    const fresh = variantDetailRows(makeHit());
    expect(valueOf(fresh, "Référence")).toBe("IP-NEW-256");
    expect(valueOf(fresh, "IMEI / N° de série")).toBeUndefined();
  });

  it("un appareil sans choix n'a pas de ligne de choix", () => {
    expect(variantDetailRows(makeHit({ options: {} }))[0].label).toBe("État");
  });
});

describe("variantDetailRows : un neuf scellé", () => {
  it("dit « Neuf scellé » et n'a ni note ni batterie", () => {
    const rows = variantDetailRows(makeHit({ warrantyMonths: 12 }));
    expect(valueOf(rows, "État")).toBe("Neuf scellé");
    expect(valueOf(rows, "Note")).toBeUndefined();
    expect(valueOf(rows, "Batterie")).toBeUndefined();
    expect(valueOf(rows, "Garantie")).toBe("12 mois");
  });
});

describe("variantDetailRows : les cas où l'information manque", () => {
  it("une boîte non précisée, des listes vides, une note et une batterie absentes se lisent bien", () => {
    const rows = variantDetailRows(makeHit({ condition: "refurbished" }));
    expect(valueOf(rows, "Boîte")).toBe("Boîte non précisée");
    expect(valueOf(rows, "Pièces changées")).toBe("aucune");
    expect(valueOf(rows, "Défauts")).toBe("aucun");
    expect(valueOf(rows, "Limitations")).toBe("aucune");
    expect(valueOf(rows, "Note")).toBe("non précisée");
    expect(valueOf(rows, "Batterie")).toBe("non mesurée");
  });

  it("un prix d'achat inconnu dit « non renseigné », jamais NaN", () => {
    const rows = variantDetailRows(makeHit({ purchasePrice: null }));
    expect(valueOf(rows, "Prix d'achat")).toBe("non renseigné");
    expect(JSON.stringify(rows)).not.toContain("NaN");
  });

  // Le client peut passer en ligne avant l'API : une réponse sans les nouveaux champs ne doit ni planter ni dire NaN.
  it("une réponse d'une ancienne API (sans la fiche ni le prix d'achat) ne plante pas et ne dit pas NaN", () => {
    const old = { ...makeHit({ condition: "refurbished" }) } as Partial<ReturnType<typeof makeHit>>;
    for (const key of ["purchasePrice", "gifts", "replacedParts", "compatibleParts", "defects", "limitations"] as const) delete old[key];
    const rows = variantDetailRows(old as ReturnType<typeof makeHit>);
    expect(valueOf(rows, "Prix d'achat")).toBe("non renseigné");
    expect(valueOf(rows, "Pièces changées")).toBe("aucune");
    expect(JSON.stringify(rows)).not.toContain("NaN");
  });

  it("une garantie absente dit « aucune » ; sans origine, détails ni cadeaux, ces lignes n'existent pas", () => {
    const rows = variantDetailRows(makeHit());
    expect(valueOf(rows, "Garantie")).toBe("aucune");
    for (const label of ["Origine", "Détails", "Cadeaux offerts"]) {
      expect(valueOf(rows, label), label).toBeUndefined();
    }
  });
});

describe("hitOfVariant", () => {
  const variant = { ...makeHit({ options: { Couleur: "Bleu" } }), id: 7, units: [{ reference: "51302" }, { reference: "51303" }], gifts: [{ giftVariantId: 3, quantity: 2 }], compatibleModelIds: [] };
  const product = { id: 1, name: "iPhone 15", images: [{ url: "/fiche.webp" }] } as AdminProduct;

  it("prend la photo de sa couleur, le nom de ses cadeaux et la référence de chaque appareil", () => {
    const hit = hitOfVariant(product, variant, [{ name: "bleu", photoUrl: "/bleu.webp" }], [{ id: 3, label: "Coque" } as GiftOption]);
    expect(hit).toMatchObject({ productName: "iPhone 15", image: "/bleu.webp", reference: "51302, 51303", gifts: [{ name: "Coque", quantity: 2 }] });
  });

  it("sans photo de sa couleur : celle du produit ; un seul appareil : sa référence", () => {
    expect(hitOfVariant(product, { ...variant, units: undefined, gifts: [] }, [], [])).toMatchObject({ image: "/fiche.webp", reference: "IP-NEW-256" });
  });
});
