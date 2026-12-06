import { api } from "@/lib/api";
import { data } from "./shared";

// Les dépenses du patron (06/12) : des catégories libres, des dépenses saisies à la main, les charges fixes cochées chaque
// mois. Tout est réservé à l'admin (le serveur refuse les autres rôles).

export type ExpenseCategory = {
  id: number;
  name: string;
  // Un achat de marchandise : compté à part, il ne diminue pas le bénéfice net (le prix d'achat est déjà retranché à la vente).
  isGoods: boolean;
  // Une charge fixe : son montant habituel, qui revient chaque mois avec une case à cocher. null : une catégorie ordinaire.
  monthlyAmount: number | null;
  archivedAt: string | null;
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
  // « 2026-12 » : cette dépense est la charge fixe de ce mois (créée en cochant sa case).
  chargeMonth: string | null;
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
  expenses: Expense[];
  // total : tout l'argent sorti ; operating : les charges, retranchées du bénéfice ; stock : les achats de marchandise.
  totals: { total: number; operating: number; stock: number; byCategory: CategoryTotal[] };
};

// Une charge fixe d'un mois : cochée quand `expense` existe.
export type MonthlyCharge = {
  categoryId: number;
  name: string;
  usualAmount: number;
  expense: { id: number; amount: number; spentOn: string } | null;
};

export type ExpenseInput = { categoryId: number; description: string; amount: number; spentOn: string; note: string | null };
export type CategoryInput = { name: string; isGoods: boolean; monthlyAmount: number | null };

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
    expenses: build.query<ExpensesPeriod, { from: string; to: string }>({
      query: (params) => ({ url: "/admin/expenses", params }),
      transformResponse: data<ExpensesPeriod>,
      providesTags: ["Expenses"],
    }),
    monthlyCharges: build.query<MonthlyCharge[], string>({
      query: (month) => ({ url: "/admin/expenses/charges", params: { month } }),
      transformResponse: data<MonthlyCharge[]>,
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
    tickCharge: build.mutation<Expense, { categoryId: number; month: string; amount?: number }>({
      query: (body) => ({ url: "/admin/expenses/charges/tick", method: "POST", body }),
      invalidatesTags: ["Expenses", "History"],
    }),
  }),
});

export const {
  useExpenseCategoriesQuery,
  useCreateExpenseCategoryMutation,
  useUpdateExpenseCategoryMutation,
  useExpensesQuery,
  useMonthlyChargesQuery,
  useCreateExpenseMutation,
  useUpdateExpenseMutation,
  useVoidExpenseMutation,
  useTickChargeMutation,
} = expensesApi;
