// Ce que la marchandise a coûté au magasin et ce qu'il gagne dessus : jamais montré au vendeur ni au
// responsable commande (lot 7). On retire ces clés, à n'importe quelle profondeur d'une réponse.
// `partsCost` : ce que les pièces d'une réparation ont coûté (atelier, étape 3). `repairCost` : la remise en état d'un
// téléphone repris (04/12, les reprises sont consultables). `purchaseValue`, `unitsWithoutCost` : la valeur d'achat du
// stock (20/12).
const COST_KEYS = new Set(["unitCost", "purchasePrice", "profit", "margin", "partsCost", "repairCost", "dismantleLoss", "purchaseValue", "unitsWithoutCost"]);

// Les dépenses du magasin ne sortent pas non plus du compte du Gérant.
const OWNER_KEYS = ["expenses"];

const isPlainObject = (value: unknown): value is Record<string, unknown> =>
  typeof value === "object" && value !== null && Object.getPrototypeOf(value) === Object.prototype;

// Retire des clés, à n'importe quelle profondeur. Les dates et les autres objets (Buffer…) restent tels quels : seuls
// les tableaux et les objets simples sont parcourus.
function withoutKeys<T>(payload: T, keys: ReadonlySet<string>): T {
  if (Array.isArray(payload)) {
    return payload.map((item) => withoutKeys(item, keys)) as T;
  }
  if (isPlainObject(payload)) {
    return Object.fromEntries(
      Object.entries(payload)
        .filter(([key]) => !keys.has(key))
        .map(([key, value]) => [key, withoutKeys(value, keys)]),
    ) as T;
  }
  return payload;
}

const HIDDEN: ReadonlySet<string> = new Set([...COST_KEYS, ...OWNER_KEYS]);

// Retire les coûts, les bénéfices et les dépenses.
export function withoutCosts<T>(payload: T): T {
  return withoutKeys(payload, HIDDEN);
}
