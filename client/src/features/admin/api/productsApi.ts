import { api } from "@/lib/api";
import type { Condition, DiagramMarks, Options, Page, ProductKind, ProductStatus } from "@/types/api";
import { data, imageForm, mediaForm } from "./shared";

// Les produits du back-office : la liste, la fiche, les photos et les articles offerts.

export type AdminProductRow = {
  id: number;
  name: string;
  slug: string;
  status: ProductStatus;
  minPrice: number;
  newPrice: number | null;
  // Le prix par état (20/12) : le moins cher et s'il y en a d'autres ; null sans exemplaire. Absent d'une API plus ancienne.
  prices?: Record<Condition, { from: number; several: boolean } | null>;
  // Le moins cher des occasions en stock : absent d'une API pas encore déployée.
  usedPrice?: number | null;
  image: string | null;
  category: { name: string; slug: string };
  // La marque de la Boutique, ou le type d'un accessoire. Absent d'une API pas encore déployée.
  brandId?: number | null;
  // La marque d'un accessoire (Anker dans Chargeurs), null sans marque.
  maker: { id: number; name: string } | null;
  variantCount: number;
  // Ce qui manque à la vitrine (20/12) : « photo », « description », « caractéristiques ». Absent d'une API pas encore déployée.
  missing?: string[];
  newStock: number;
  refurbishedAvailable: number;
  // La dernière entrée en stock (20/12) : absente d'une API pas encore déployée.
  stockedAt?: string;
};

// Les filtres de la page « Stock ».
export type AdminProductFilters = {
  q?: string;
  category?: string;
  brand?: number;
  series?: number;
  condition?: Condition;
  status?: string;
  stock?: "in" | "out";
  incomplete?: "1";
  // L'onglet Vitrine (20/12) : les fiches à compléter ou les complètes.
  showcase?: "incomplete" | "complete";
  sort?: "recent" | "name-asc" | "name-desc" | "price-asc" | "price-desc" | "stocked-desc" | "range";
};

export type AdminVariant = {
  id: number;
  reference: string;
  options: Options;
  price: number;
  // Le prix d'achat (14/11), admin seulement ; null = inconnu.
  purchasePrice: number | null;
  stock: number;
  condition: Condition;
  grade: number | null;
  batteryHealth: number | null;
  batteryHealthMax?: number | null;
  featured?: boolean;
  // Les appareils encore en stock, un par référence (absent d'un accessoire).
  units?: { reference: string; origin?: string | null }[];
  // Envoyé seulement : la répartition d'un lot venu de plusieurs pays (28/12).
  origins?: { origin: string; quantity: number }[];
  removedReferences?: string[];
  included?: string[];
  replacedParts: string[];
  compatibleParts: string[];
  defects: string[];
  // Les points posés à la main sur le dessin (27/11) : absent d'une API pas encore déployée.
  diagramMarks?: DiagramMarks;
  limitations: string[];
  withBox: boolean | null;
  details: string | null;
  usage?: string | null;
  runs?: string | null;
  // La garantie en mois, l'origine (« Europe ») et la référence du magasin (« 51057 »).
  warrantyMonths: number | null;
  origin: string | null;
  // L'IMEI ou le numéro de série d'une occasion (11/12) : absent d'une API pas encore déployée.
  serialNumber?: string | null;
  gifts: { giftVariantId: number; quantity: number }[];
  // Les téléphones de la variante d'un accessoire (une taille de verre, refonte du 12/11).
  compatibleModelIds: number[];
  // Brouillon ou publiée (23/11) : absent d'une API pas encore déployée (= publiée).
  status?: ProductStatus;
  // Les photos et la vidéo de cet exemplaire (26/11), dans l'ordre : absent d'une API pas encore déployée.
  media?: AdminMedia[];
};

// Ce que dit l'API d'un arrivage réussi (27/11) : le stock et le prix d'achat moyen de la variante, juste après.
export type VariantArrivalResult = { id: number; stock: number; purchasePrice: number | null };

// Une ligne du journal des arrivages d'une variante neuve (27/11) : ce qui est arrivé, et ce qu'il en est sorti.
export type VariantArrival = { id: number; createdAt: string; quantity: number; unitCost: number; stockAfter: number; costAfter: number };

export type AdminMedia ={ id: number; kind: "photo" | "video"; url: string; posterUrl: string | null; position: number };

export type AdminProduct = {
  id: number;
  name: string;
  slug: string;
  description: string;
  status: ProductStatus;
  minPrice: number;
  specs: Options;
  categoryId: number;
  // `slug` : le lien de la catégorie dans le chemin de la fiche (Vitrine filtrée). Absent d'une API plus ancienne.
  category: { id: number; name: string; slug?: string; kind: ProductKind };
  deviceModelId: number | null;
  // La série du modèle (24/11) : le chemin de la fiche. Absente d'une API pas encore déployée.
  deviceModel: { id: number; brand: string; name: string; series?: { id: number; name: string } | null } | null;
  brandId: number | null;
  // La marque de la Boutique d'un appareil (« iPhone »), ou le type d'un accessoire (« Chargeurs »).
  brand?: { id: number; name: string } | null;
  maker?: { id: number; name: string } | null;
  // La marque d'un accessoire dans son type (Anker dans Chargeurs), null sans marque.
  makerId?: number | null;
  compatibleModels: { id: number; brand: string; name: string }[];
  images: { id: number; url: string; publicId: string | null; position: number }[];
  variants: AdminVariant[];
};

export type ProductBody = {
  name: string;
  description: string;
  categoryId: number;
  deviceModelId: number | null;
  brandId: number | null;
  makerId: number | null;
  compatibleModelIds: number[];
  specs: Options;
  status: ProductStatus;
  variants: (Omit<AdminVariant, "id"> & { id?: number; loadedStock?: number })[];
};

// Une variante qu'on peut offrir. Avec son produit, son type (Coques, Verres incassables…) et sa marque dans le type
// (29/11) : la fenêtre du choix du cadeau les trie comme la Boutique. null : accessoire rangé sans type ou sans marque.
export type GiftOption = {
  id: number;
  reference: string;
  label: string;
  price: number;
  stock: number;
  productId: number;
  productName: string;
  // Les options de la variante, « iPhone 15, Noir » ; vide pour un accessoire sans option.
  details: string;
  usage?: string;
  runs?: string;
  image: string | null;
  type: { name: string; slug: string } | null;
  maker: { name: string; slug: string; logoUrl: string | null } | null;
};

const productsApi = api.injectEndpoints({
  endpoints: (build) => ({
    // `brand` : les produits d'une marque ou d'un type d'accessoires (page d'un type, 06/11).
    adminProducts: build.query<
      Page<AdminProductRow>,
      AdminProductFilters & { limit?: number; page: number }
    >({
      query: (params) => ({ url: "/admin/products", params }),
      providesTags: ["Products"],
    }),
    adminProduct: build.query<AdminProduct, number>({
      query: (id) => `/admin/products/${id}`,
      transformResponse: data<AdminProduct>,
      providesTags: (_result, _error, id) => [{ type: "Products", id }],
    }),
    createProduct: build.mutation<{ id: number; slug: string }, ProductBody>({
      query: (body) => ({ url: "/admin/products", method: "POST", body }),
      transformResponse: data<{ id: number; slug: string }>,
      invalidatesTags: ["Products", "Stats"],
    }),
    updateProduct: build.mutation<{ id: number }, { id: number; body: ProductBody }>({
      query: ({ id, body }) => ({ url: `/admin/products/${id}`, method: "PATCH", body }),
      transformResponse: data<{ id: number }>,
      invalidatesTags: (_result, _error, { id }) => ["Products", { type: "Products", id }, "Stats"],
    }),
    deleteProduct: build.mutation<void, number>({
      query: (id) => ({ url: `/admin/products/${id}`, method: "DELETE" }),
      invalidatesTags: ["Products", "Stats"],
    }),
    uploadImage: build.mutation<unknown, { id: number; file: File }>({
      query: ({ id, file }) => ({ url: `/admin/products/${id}/images`, method: "POST", body: imageForm(file) }),
      invalidatesTags: (_result, _error, { id }) => [{ type: "Products", id }, "Products"],
    }),
    // Changer la photo principale d'un clic (24/11) : la nouvelle photo remplace la première, les autres ne bougent pas.
    replaceMainImage: build.mutation<unknown, { id: number; file: File }>({
      query: ({ id, file }) => ({ url: `/admin/products/${id}/main-image`, method: "PUT", body: imageForm(file) }),
      invalidatesTags: (_result, _error, { id }) => [{ type: "Products", id }, "Products"],
    }),
    deleteImage: build.mutation<void, { id: number; imageId: number }>({
      query: ({ id, imageId }) => ({ url: `/admin/products/${id}/images/${imageId}`, method: "DELETE" }),
      invalidatesTags: (_result, _error, { id }) => [{ type: "Products", id }, "Products"],
    }),
    // Les photos et la vidéo d'une variante (26/11) : l'envoi part tout de suite, sans attendre « Enregistrer ».
    // `productId` sert à relire la fiche du produit, qui porte la liste des médias.
    addVariantMedia: build.mutation<AdminMedia, { productId: number; variantId: number; file: File }>({
      query: ({ variantId, file }) => ({ url: `/admin/variants/${variantId}/media`, method: "POST", body: mediaForm(file) }),
      transformResponse: data<AdminMedia>,
      invalidatesTags: (_result, _error, { productId }) => [{ type: "Products", id: productId }],
    }),
    // La vidéo (27/11) : le lien de la story Instagram. Rien à envoyer : l'API vérifie le lien et n'en garde que l'adresse propre.
    addVariantStory: build.mutation<AdminMedia, { productId: number; variantId: number; url: string }>({
      query: ({ variantId, url }) => ({ url: `/admin/variants/${variantId}/media/story`, method: "POST", body: { url } }),
      transformResponse: data<AdminMedia>,
      invalidatesTags: (_result, _error, { productId }) => [{ type: "Products", id: productId }],
    }),
    removeVariantMedia: build.mutation<void, { productId: number; variantId: number; mediaId: number }>({
      query: ({ variantId, mediaId }) => ({ url: `/admin/variants/${variantId}/media/${mediaId}`, method: "DELETE" }),
      invalidatesTags: (_result, _error, { productId }) => [{ type: "Products", id: productId }],
    }),
    reorderVariantMedia: build.mutation<unknown, { productId: number; variantId: number; ids: number[] }>({
      query: ({ variantId, ids }) => ({ url: `/admin/variants/${variantId}/media/order`, method: "PUT", body: { ids } }),
      invalidatesTags: (_result, _error, { productId }) => [{ type: "Products", id: productId }],
    }),
    // Un arrivage de neuf (27/11) : du stock reçu à un autre prix d'achat. Le stock et le prix d'achat moyen de la variante
    // changent tout de suite côté API, sans attendre « Enregistrer » ; la réponse dit le nouvel état.
    addVariantArrival: build.mutation<
      VariantArrivalResult,
      { productId: number; variantId: number; quantity: number; unitCost: number; currentUnitCost?: number }
    >({
      query: ({ variantId, quantity, unitCost, currentUnitCost }) => ({
        url: `/admin/variants/${variantId}/arrivals`,
        method: "POST",
        body: { quantity, unitCost, ...(currentUnitCost === undefined ? {} : { currentUnitCost }) },
      }),
      transformResponse: data<VariantArrivalResult>,
      invalidatesTags: (_result, _error, { productId }) => [{ type: "Products", id: productId }, "Products"],
    }),
    variantArrivals: build.query<VariantArrival[], number>({
      query: (variantId) => `/admin/variants/${variantId}/arrivals`,
      transformResponse: data<VariantArrival[]>,
      providesTags: ["Products"],
    }),
    giftOptions: build.query<GiftOption[], void>({
      query: () => "/admin/gift-options",
      transformResponse: data<GiftOption[]>,
      providesTags: ["Products"],
    }),
  }),
});

export const {
  useAdminProductsQuery,
  useAdminProductQuery,
  useLazyAdminProductQuery,
  useCreateProductMutation,
  useUpdateProductMutation,
  useDeleteProductMutation,
  useUploadImageMutation,
  useDeleteImageMutation,
  useReplaceMainImageMutation,
  useAddVariantMediaMutation,
  useAddVariantStoryMutation,
  useAddVariantArrivalMutation,
  useVariantArrivalsQuery,
  useRemoveVariantMediaMutation,
  useReorderVariantMediaMutation,
  useGiftOptionsQuery,
} = productsApi;
