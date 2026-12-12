import { api } from "@/lib/api";
import type { OrderDetail, OrderSummary, User } from "@/types/api";

export type RegisterInput = {
  firstName: string;
  lastName: string;
  email: string;
  password: string;
  phone: string;
};

// La connexion administrateur en attente du code reçu par email.
export type AdminChallenge = { loginId: string; email: string; resendIn: number };

type ProfileInput = Partial<
  Pick<User, "firstName" | "lastName" | "phone" | "addressWilaya" | "addressCommune" | "addressLine">
> & { theme?: "light" | "dark" };

export const authApi = api.injectEndpoints({
  endpoints: (build) => ({
    me: build.query<User, void>({
      query: () => "/auth/me",
      transformResponse: (body: { data: User }) => body.data,
      providesTags: ["Me"],
    }),
    // L'administrateur n'est pas connecté par son seul mot de passe (12/12) : la réponse est alors une demande de code.
    login: build.mutation<User | AdminChallenge, { email: string; password: string }>({
      query: (body) => ({ url: "/auth/login", method: "POST", body }),
      transformResponse: (body: { data: User | AdminChallenge }) => body.data,
      invalidatesTags: ["Me", "MyOrders"],
    }),
    resendLoginCode: build.mutation<{ resendIn: number }, { loginId: string }>({
      query: (body) => ({ url: "/auth/login/resend", method: "POST", body }),
      transformResponse: (body: { data: { resendIn: number } }) => body.data,
    }),
    verifyLogin: build.mutation<User, { loginId: string; code: string }>({
      query: (body) => ({ url: "/auth/login/verify", method: "POST", body }),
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
    // Mot de passe oublié : la demande, le renvoi, puis le code avec le nouveau mot de passe.
    forgotPassword: build.mutation<{ resetId: string; resendIn: number }, { email: string }>({
      query: (body) => ({ url: "/auth/password/forgot", method: "POST", body }),
      transformResponse: (body: { data: { resetId: string; resendIn: number } }) => body.data,
    }),
    resendResetCode: build.mutation<{ resendIn: number }, { resetId: string }>({
      query: (body) => ({ url: "/auth/password/forgot/resend", method: "POST", body }),
      transformResponse: (body: { data: { resendIn: number } }) => body.data,
    }),
    resetPassword: build.mutation<User, { resetId: string; code: string; newPassword: string }>({
      query: (body) => ({ url: "/auth/password/reset", method: "POST", body }),
      transformResponse: (body: { data: User }) => body.data,
      invalidatesTags: ["Me", "MyOrders"],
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
    // Supprimer son compte (client), avec son mot de passe.
    deleteMe: build.mutation<void, { password: string }>({
      query: (body) => ({ url: "/auth/me", method: "DELETE", body }),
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
  useResendLoginCodeMutation,
  useVerifyLoginMutation,
  useRegisterMutation,
  useResendCodeMutation,
  useVerifyRegistrationMutation,
  useForgotPasswordMutation,
  useResendResetCodeMutation,
  useResetPasswordMutation,
  useLogoutMutation,
  useUpdateMeMutation,
  useDeleteMeMutation,
  useChangePasswordMutation,
  useChangeEmailMutation,
  useMyOrdersQuery,
  useMyOrderQuery,
} = authApi;
