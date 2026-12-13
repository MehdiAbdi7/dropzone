import type { Role } from "../../generated/prisma/client.js";

// Le nom d'un compte de travail est facultatif (11/12, demande de Mehdi : il avait dû mettre un point) et tient dans un
// seul champ, rangé dans `firstName`. Laissé vide, le compte porte le nom de son rôle : aucun écran n'affiche un blanc.
const ROLE_NAMES: Record<Role, string> = {
  admin: "Administrateur",
  order_manager: "Responsable commandes",
  store_manager: "Responsable magasin",
  seller: "Vendeur",
  technician: "Technicien",
  customer: "Client",
};

export const staffName = (firstName: string, lastName: string, role: Role) =>
  firstName || lastName ? { firstName, lastName } : { firstName: ROLE_NAMES[role], lastName: "" };
