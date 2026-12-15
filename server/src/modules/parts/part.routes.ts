import { Router } from "express";
import { validate } from "../../middlewares/validate.js";
import { idParamsSchema } from "../../utils/idParams.js";
import {
  deletePartCategory,
  getMovements,
  getPartCategories,
  getPartDevices,
  getParts,
  patchPart,
  patchPartCategory,
  postArrival,
  postCorrection,
  postPart,
  postPartCategory,
  removePart,
} from "./part.controller.js";
import {
  arrivalBodySchema,
  correctionBodySchema,
  partBodySchema,
  partCategoryBodySchema,
  partPatchSchema,
  partSearchQuerySchema,
} from "./part.schema.js";

// Monté sous /admin. La table des droits (middlewares/access.ts) ouvre au technicien la liste, la création, la
// modification, les arrivages et le journal (le vendeur et le responsable lisent la liste) ; corriger un stock n'y
// figure pas : admin seul. Supprimer une pièce : Gérant et responsable magasin (15/12).
export const partAdminRouter = Router();

// Les catégories (21/11) : la liste est lue par les rôles qui lisent les pièces ; créer, renommer et supprimer
// n'ont pas de règle dans la table des droits : admin seul.
partAdminRouter.get("/part-categories", getPartCategories);
partAdminRouter.post("/part-categories", validate({ body: partCategoryBodySchema }), postPartCategory);
partAdminRouter.patch("/part-categories/:id", validate({ params: idParamsSchema, body: partCategoryBodySchema }), patchPartCategory);
partAdminRouter.delete("/part-categories/:id", validate({ params: idParamsSchema }), deletePartCategory);

// L'arbre marque, série, modèle (03/12), lu par les rôles qui lisent les pièces.
partAdminRouter.get("/part-devices", getPartDevices);

partAdminRouter.get("/parts", validate({ query: partSearchQuerySchema }), getParts);
partAdminRouter.post("/parts", validate({ body: partBodySchema }), postPart);
partAdminRouter.patch("/parts/:id", validate({ params: idParamsSchema, body: partPatchSchema }), patchPart);
partAdminRouter.delete("/parts/:id", validate({ params: idParamsSchema }), removePart);
partAdminRouter.post("/parts/:id/arrivals", validate({ params: idParamsSchema, body: arrivalBodySchema }), postArrival);
partAdminRouter.post("/parts/:id/corrections", validate({ params: idParamsSchema, body: correctionBodySchema }), postCorrection);
partAdminRouter.get("/parts/:id/movements", validate({ params: idParamsSchema }), getMovements);
