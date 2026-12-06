import { createApi, fetchBaseQuery } from "@reduxjs/toolkit/query/react";
import { refreshShop } from "./refreshShop";
import { changesShop } from "./shopCache";

const send = fetchBaseQuery({ baseUrl: "/api", credentials: "include" });

// Après une écriture réussie du back-office, les pages de la boutique sont refaites (04/12). Sans attendre : l'écran du
// personnel ne ralentit pas, et si l'appel échoue, le renouvellement des 60 s prend le relais.
const baseQuery: typeof send = async (args, store, extra) => {
  const result = await send(args, store, extra);
  if (!result.error && changesShop(args)) {
    refreshShop().catch((error) => console.error("[boutique] rafraîchissement impossible :", error));
  }
  return result;
};

// L'API RTK Query de base. Le navigateur appelle /api/… : le front relaie vers
// l'API (rewrites de next.config.ts), donc même origine et cookie envoyé tout seul.
// Chaque fonctionnalité ajoute ses routes avec `api.injectEndpoints` (features/*/…Api.ts).
export const api = createApi({
  reducerPath: "api",
  baseQuery,
  // Les étiquettes : une écriture « invalide » une étiquette, et les lectures qui
  // la portent se rechargent toutes seules.
  tagTypes: ["Me", "MyOrders", "Products", "Categories", "Brands", "Makers", "Models", "Choices", "Orders", "Stats", "Customers", "Series", "Stage", "Cash", "StoreHours", "History", "TradeIns", "InvoiceSettings", "Accounts", "Parts", "Repairs", "CostPin", "Expenses"],
  endpoints: () => ({}),
});
