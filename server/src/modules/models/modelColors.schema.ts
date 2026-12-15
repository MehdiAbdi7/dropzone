import { z } from "zod";
import { idParamsSchema } from "../../utils/idParams.js";
import { variantSchema } from "../products/product.schema.js";

// Express décode déjà l'adresse : « Orange%20cosmique » arrive en « Orange cosmique ».
export const colorParamsSchema = idParamsSchema.extend({ color: z.string().trim().min(1).max(60) });

// Un exemplaire ajouté depuis la page d'une couleur : la variante du formulaire produit,
// plus sa couleur (imposée à l'option « Couleur »). Les articles offerts s'ajoutent ensuite
// dans le formulaire produit : ils sont retirés ici.
// Une variante ajoutée ici est neuve dans la base : une occasion dit donc toujours si elle a sa boîte.
export const unitBodySchema = variantSchema
  .and(z.object({ color: z.string().trim().min(1).max(60) }))
  .refine((unit) => unit.condition !== "refurbished" || unit.withBox !== null, { path: ["withBox"], error: "Dites si l'occasion a sa boîte d'origine" });
export type UnitBody = z.infer<typeof unitBodySchema>;
