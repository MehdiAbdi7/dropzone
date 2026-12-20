import { Router } from "express";
import { uploadImage, uploadMedia } from "../../middlewares/upload.js";
import { validate } from "../../middlewares/validate.js";
import { idParamsSchema } from "../../utils/idParams.js";
import {
  deleteVariantMedia,
  getGiftOptions,
  getProduct,
  getProducts,
  getProductSummary,
  getVariantArrivals,
  getVariants,
  patchProduct,
  postImage,
  postProduct,
  postVariantArrival,
  postVariantMedia,
  postVariantStory,
  putMainImage,
  putVariantMediaOrder,
  removeProduct,
  removeProductImage,
} from "./productAdmin.controller.js";
import {
  adminProductListQuerySchema,
  arrivalBodySchema,
  imageParamsSchema,
  mediaOrderBodySchema,
  mediaParamsSchema,
  productBodySchema,
  storyBodySchema,
  variantSearchQuerySchema,
} from "./product.schema.js";

// Monté sous /admin, déjà protégé par requireAuth et requireRole("admin").
export const productAdminRouter = Router();

productAdminRouter.get("/gift-options", getGiftOptions);
// Les photos et la vidéo d'une variante (26/11) : admin seulement, comme tout ce qui n'est pas dans la table des droits.
productAdminRouter.post("/variants/:id/media", validate({ params: idParamsSchema }), uploadMedia, postVariantMedia);
// La vidéo (27/11) : le lien Instagram, rien à envoyer.
productAdminRouter.post("/variants/:id/media/story", validate({ params: idParamsSchema, body: storyBodySchema }), postVariantStory);
productAdminRouter.put(
  "/variants/:id/media/order",
  validate({ params: idParamsSchema, body: mediaOrderBodySchema }),
  putVariantMediaOrder,
);
productAdminRouter.delete("/variants/:id/media/:mediaId", validate({ params: mediaParamsSchema }), deleteVariantMedia);
// Un arrivage de neuf (27/11) et son journal : admin seulement (aucune règle dans la table des droits). Un neuf acheté à un
// autre prix reste une seule variante, dont le prix d'achat devient la moyenne pondérée.
productAdminRouter.post("/variants/:id/arrivals", validate({ params: idParamsSchema, body: arrivalBodySchema }), postVariantArrival);
productAdminRouter.get("/variants/:id/arrivals", validate({ params: idParamsSchema }), getVariantArrivals);
// Le sélecteur de variantes du comptoir : vente au magasin et fenêtre « Modifier » (lot 3).
productAdminRouter.get("/variants", validate({ query: variantSearchQuerySchema }), getVariants);
productAdminRouter.get("/products", validate({ query: adminProductListQuerySchema }), getProducts);
// Les compteurs et la valeur du stock de la page « Stock ». Avant `/products/:id`, qui prendrait « summary » pour un numéro.
productAdminRouter.get("/products/summary", validate({ query: adminProductListQuerySchema }), getProductSummary);
productAdminRouter.post("/products", validate({ body: productBodySchema }), postProduct);
productAdminRouter.get("/products/:id", validate({ params: idParamsSchema }), getProduct);
productAdminRouter.patch(
  "/products/:id",
  validate({ params: idParamsSchema, body: productBodySchema }),
  patchProduct,
);
productAdminRouter.delete("/products/:id", validate({ params: idParamsSchema }), removeProduct);
productAdminRouter.post(
  "/products/:id/images",
  validate({ params: idParamsSchema }),
  uploadImage,
  postImage,
);
// Changer la photo principale d'un clic (24/11) : remplace la première photo, sans toucher aux autres.
productAdminRouter.put(
  "/products/:id/main-image",
  validate({ params: idParamsSchema }),
  uploadImage,
  putMainImage,
);
productAdminRouter.delete(
  "/products/:id/images/:imageId",
  validate({ params: imageParamsSchema }),
  removeProductImage,
);
