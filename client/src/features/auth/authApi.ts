import { api } from "@/lib/api";
import type { OrderDetail, OrderSummary, User } from "@/types/api";

export type RegisterInput = {
  firstName: string;
  lastName: string;
  email: string;
  password: string;
  phone: string;
};

type ProfileInput = Partial<
  Pick<User, "firstName" | "lastName" | "phone" | "addressWilaya" | "addressCommune" | "addressLine">
>;

const authApi = api.injectEndpoints({
  endpoints: (build) => ({
    me: build.query<User, void>({
      query: () => "/auth/me",
      transformResponse: (body: { data: User }) => body.data,
      providesTags: ["Me"],
    }),
    login: build.mutation<User, { email: string; password: string }>({
      query: (body) => ({ url: "/auth/login", method: "POST", body }),
      transformResponse: (body: { data: User }) => body.data,
      invalidatesTags: ["Me", "MyOrders"],
    }),
    // L'inscription en deux temps (02/12) : la demande envoie un code, le compte naît à sa vérification.
    register: build.mutation<{ registrationId: string; resendIn: number }, RegisterInput>({
      query: (body) => ({ url: "/auth/register", method: "POST", body }),
      transformResponse: (body: { data: { registrationId: string; resendIn: number } }) => body.data,
    }),
    resendCode: build.mutation<{ resendIn: number }, { registrationId: string }>({
      query: (body) => ({ url: "/auth/register/resend", method: "POST", body }),
      transformResponse: (body: { data: { resendIn: number } }) => body.data,
    }),
    verifyRegistration: build.mutation<User, { registrationId: string; code: string }>({
      query: (body) => ({ url: "/auth/register/verify", method: "POST", body }),
      transformResponse: (body: { data: User }) => body.data,
      invalidatesTags: ["Me", "MyOrders"],
    }),
    logout: build.mutation<void, void>({
      query: () => ({ url: "/auth/logout", method: "POST" }),
    }),
    updateMe: build.mutation<User, ProfileInput>({
      query: (body) => ({ url: "/auth/me", method: "PATCH", body }),
      transformResponse: (body: { data: User }) => body.data,
      invalidatesTags: ["Me"],
    }),
    // Mon compte du back-office : le mot de passe et l'email se changent en redonnant le mot de passe actuel.
    changePassword: build.mutation<{ changed: true }, { currentPassword: string; newPassword: string }>({
      query: (body) => ({ url: "/auth/password", method: "PATCH", body }),
      transformResponse: (body: { data: { changed: true } }) => body.data,
    }),
    changeEmail: build.mutation<User, { currentPassword: string; email: string }>({
      query: (body) => ({ url: "/auth/email", method: "PATCH", body }),
      transformResponse: (body: { data: User }) => body.data,
      invalidatesTags: ["Me"],
    }),
    myOrders: build.query<OrderSummary[], void>({
      query: () => "/orders/mine",
      transformResponse: (body: { data: OrderSummary[] }) => body.data,
      providesTags: ["MyOrders"],
    }),
    myOrder: build.query<OrderDetail, number>({
      query: (number) => `/orders/mine/${number}`,
      transformResponse: (body: { data: OrderDetail }) => body.data,
      providesTags: ["MyOrders"],
    }),
  }),
});

export const {
  useMeQuery,
  useLoginMutation,
  useRegisterMutation,
  useResendCodeMutation,
  useVerifyRegistrationMutation,
  useLogoutMutation,
  useUpdateMeMutation,
  useChangePasswordMutation,
  useChangeEmailMutation,
  useMyOrdersQuery,
  useMyOrderQuery,
} = authApi;
