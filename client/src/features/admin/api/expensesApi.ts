import { api } from "@/lib/api";
import { data } from "./shared";

// Les dépenses du patron (06/12) : des catégories libres, des dépenses saisies à la main, les charges fixes payées à
// leur échéance. Tout est réservé à l'admin (le serveur refuse les autres rôles).

export type ExpenseCategory = {
  id: number;
  name: string;
  // Un achat de marchandise : compté à part, il ne diminue pas le bénéfice net (le prix d'achat est déjà retranché à la vente).
  isGoods: boolean;
  // Une charge fixe (loyer, salaire) : son montant habituel, son rythme (tous les `fixedEvery` mois ou ans) et sa première
  // échéance. Les quatre ensemble, ou null : une catégorie ordinaire.
  fixedAmount: number | null;
  fixedPeriod: "month" | "year" | null;
  fixedEvery: number | null;
  fixedStart: string | null;
  archivedAt: string | null;
  // Combien de dépenses (annulées comprises) la catégorie porte : sa suppression les emporte (13/12).
  expenseCount: number;
};

export type ExpenseChange = { id: number; createdAt: string; kind: "edited" | "voided"; summary: string; userName: string | null };

export type Expense = {
  id: number;
  categoryId: number;
  categoryName: string;
  isGoods: boolean;
  description: string;
  amount: number;
  spentOn: string;
  note: string | null;
  // L'échéance (« 2026-12-15 ») d'une charge fixe que cette dépense paie.
  chargePeriod: string | null;
  createdAt: string;
  voidedAt: string | null;
  voidReason: string | null;
  voidedByName: string | null;
  changes: ExpenseChange[];
};

export type CategoryTotal = { categoryId: number; name: string; isGoods: boolean; total: number; count: number };

export type ExpensesPeriod = {
  from: string;
  to: string;
  // Les charges qui pèsent sur le résultat de la période (les fixes réparties sur les mois qu'elles couvrent), et la part de
  // chaque charge fixe.
  counted: number;
  shares: { name: string; amount: number }[];
  expenses: Expense[];
  // total : tout l'argent sorti ; operating : les charges, retranchées du bénéfice ; stock : les achats de marchandise.
  totals: { total: number; operating: number; stock: number; byCategory: CategoryTotal[] };
};

// Une charge fixe : sa prochaine échéance (la première pas encore payée) et son dernier paiement.
export type FixedCharge = {
  categoryId: number;
  name: string;
  usualAmount: number;
  every: number;
  unit: "month" | "year";
  nextDue: string;
  overdue: boolean;
  lastPayment: { id: number; amount: number; paidOn: string; dueOn: string } | null;
};

export type ExpenseInput = { categoryId: number; description: string; amount: number; spentOn: string; note: string | null };
export type CategoryInput = Pick<ExpenseCategory, "name" | "isGoods" | "fixedAmount" | "fixedPeriod" | "fixedEvery" | "fixedStart">;

const expensesApi = api.injectEndpoints({
  endpoints: (build) => ({
    expenseCategories: build.query<ExpenseCategory[], void>({
      query: () => "/admin/expense-categories",
      transformResponse: data<ExpenseCategory[]>,
      providesTags: ["Expenses"],
    }),
    createExpenseCategory: build.mutation<ExpenseCategory, CategoryInput>({
      query: (body) => ({ url: "/admin/expense-categories", method: "POST", body }),
      invalidatesTags: ["Expenses"],
    }),
    updateExpenseCategory: build.mutation<ExpenseCategory, { id: number } & Partial<CategoryInput & { archived: boolean }>>({
      query: ({ id, ...body }) => ({ url: `/admin/expense-categories/${id}`, method: "PATCH", body }),
      invalidatesTags: ["Expenses"],
    }),
    // Supprime pour de bon une catégorie (12/12). `force` (13/12) : avec toutes ses dépenses, l'historique est recalculé.
    deleteExpenseCategory: build.mutation<{ id: number; deletedExpenses: number }, { id: number; force?: boolean }>({
      query: ({ id, force }) => ({ url: `/admin/expense-categories/${id}`, method: "DELETE", params: force ? { force: 1 } : undefined }),
      invalidatesTags: ["Expenses", "History"],
    }),
    // Vide les dépenses d'une période d'un coup (13/12), les mêmes dates que la liste.
    clearExpenses: build.mutation<{ deleted: number }, { from: string; to: string }>({
      query: (params) => ({ url: "/admin/expenses", method: "DELETE", params }),
      invalidatesTags: ["Expenses", "History"],
    }),
    // Supprime une dépense pour de bon, annulée ou non (13/12) : l'admin a la main totale sur la page.
    deleteExpense: build.mutation<{ id: number }, number>({
      query: (id) => ({ url: `/admin/expenses/${id}`, method: "DELETE" }),
      invalidatesTags: ["Expenses", "History"],
    }),
    expenses: build.query<ExpensesPeriod, { from: string; to: string }>({
      query: (params) => ({ url: "/admin/expenses", params }),
      transformResponse: data<ExpensesPeriod>,
      providesTags: ["Expenses"],
    }),
    fixedCharges: build.query<FixedCharge[], void>({
      query: () => "/admin/expenses/charges",
      transformResponse: data<FixedCharge[]>,
      providesTags: ["Expenses"],
    }),
    // Une dépense change le bénéfice net de l'Historique : il se recharge avec elle.
    createExpense: build.mutation<Expense, ExpenseInput>({
      query: (body) => ({ url: "/admin/expenses", method: "POST", body }),
      invalidatesTags: ["Expenses", "History"],
    }),
    updateExpense: build.mutation<Expense, { id: number } & Partial<ExpenseInput>>({
      query: ({ id, ...body }) => ({ url: `/admin/expenses/${id}`, method: "PATCH", body }),
      invalidatesTags: ["Expenses", "History"],
    }),
    voidExpense: build.mutation<Expense, { id: number; reason: string }>({
      query: ({ id, reason }) => ({ url: `/admin/expenses/${id}/void`, method: "POST", body: { reason } }),
      invalidatesTags: ["Expenses", "History"],
    }),
    payCharge: build.mutation<Expense, { categoryId: number; dueOn: string; paidOn: string; amount: number }>({
      query: (body) => ({ url: "/admin/expenses/charges/pay", method: "POST", body }),
      invalidatesTags: ["Expenses", "History"],
    }),
  }),
});

export const {
  useExpenseCategoriesQuery,
  useCreateExpenseCategoryMutation,
  useUpdateExpenseCategoryMutation,
  useDeleteExpenseCategoryMutation,
  useDeleteExpenseMutation,
  useClearExpensesMutation,
  useExpensesQuery,
  useFixedChargesQuery,
  useCreateExpenseMutation,
  useUpdateExpenseMutation,
  useVoidExpenseMutation,
  usePayChargeMutation,
} = expensesApi;
