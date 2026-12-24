import bcrypt from "bcryptjs";
import { prisma } from "../../config/db.js";
import { Prisma } from "../../generated/prisma/client.js";
import { AppError } from "../../utils/AppError.js";
import type { CreateAccountInput, UpdateAccountInput } from "./account.schema.js";
import { staffName } from "./staffName.js";

const SALT_ROUNDS = 10;

// Ce qu'on montre d'un compte : jamais le hash du mot de passe.
const accountSelect = {
  id: true,
  firstName: true,
  lastName: true,
  email: true,
  phone: true,
  role: true,
  disabled: true,
  createdAt: true,
} satisfies Prisma.UserSelect;

// Un compte supprimé (24/12) reste en base, sous cette adresse : les ventes, les réparations et les traces montrent le nom
// de leur auteur en le relisant ici. Sans email ni téléphone, il ne se connecte plus et n'apparaît plus dans les comptes.
const DELETED_DOMAIN = "@compte-supprime.invalid";
const notDeleted = { email: { not: { endsWith: DELETED_DOMAIN } } } satisfies Prisma.UserWhereInput;

// Le personnel : tout compte qui n'est pas un client.
export function listAccounts() {
  return prisma.user.findMany({
    where: { role: { not: "customer" }, ...notDeleted },
    orderBy: { createdAt: "asc" },
    select: accountSelect,
  });
}

export async function createAccount(input: CreateAccountInput) {
  const { password, phone, firstName, lastName, ...rest } = input;
  try {
    return await prisma.user.create({
      // La colonne du téléphone n'accepte pas null : un compte sans numéro en garde un vide.
      data: { ...rest, ...staffName(firstName, lastName, rest.role), phone: phone ?? "", passwordHash: await bcrypt.hash(password, SALT_ROUNDS) },
      select: accountSelect,
    });
  } catch (error) {
    throw emailTaken(error);
  }
}

// Un email déjà pris : l'index unique de la base décide (même email écrit autrement, ou deux demandes en même temps).
const emailTaken = (error: unknown) =>
  error instanceof Prisma.PrismaClientKnownRequestError && error.code === "P2002" ? new AppError(409, "Un compte existe déjà avec cet email") : error;

// Modifier un compte : ses informations, son rôle, son accès. Deux protections : on ne se retire pas ses propres droits, et
// il reste toujours un administrateur actif. La seconde est lue sous verrou : deux admins qui se désactivent
// l'un l'autre au même instant ne peuvent pas réussir tous les deux.
export async function updateAccount(actorId: number, id: number, input: UpdateAccountInput) {
  // Un changement de rôle ne mène jamais à « admin » (voir le schéma) : pour un admin, c'est toujours une perte.
  const losesAdmin = input.role !== undefined || input.disabled === true;
  if (id === actorId && losesAdmin) {
    throw new AppError(409, "Vous ne pouvez pas retirer vos propres droits ni désactiver votre propre compte");
  }
  const { firstName, lastName, ...fields } = input;
  const editsIdentity = [firstName, lastName, input.email, input.phone].some((value) => value !== undefined);
  return prisma.$transaction(async (tx) => {
    // Les administrateurs actifs, verrouillés dans un ordre fixe : une seule modification à la fois les touche.
    const activeAdmins = await tx.$queryRaw<{ id: number }[]>`
      SELECT id FROM users WHERE role = 'admin'::"Role" AND disabled = false ORDER BY id FOR UPDATE`;
    const target = await tx.user.findFirst({ where: { id, role: { not: "customer" }, ...notDeleted }, select: { id: true, role: true, disabled: true } });
    if (!target) {
      throw new AppError(404, "Compte introuvable");
    }
    const wasActiveAdmin = activeAdmins.some((admin) => admin.id === target.id);
    if (wasActiveAdmin && losesAdmin && !activeAdmins.some((admin) => admin.id !== target.id)) {
      throw new AppError(409, "Il doit rester au moins un administrateur actif");
    }
    // Comme pour le mot de passe : changer l'email d'un autre administrateur permettrait de prendre son compte.
    if (editsIdentity && target.role === "admin") {
      throw new AppError(409, "Un administrateur modifie ses informations lui-même, dans « Mon compte »");
    }
    const name = firstName !== undefined || lastName !== undefined ? staffName(firstName ?? "", lastName ?? "", input.role ?? target.role) : {};
    // Désactiver coupe aussi les sessions ouvertes : sans cela, réactiver le compte ferait revivre un ancien
    // cookie. Un simple changement de rôle les garde : le rôle est relu en base à chaque requête.
    const revoke = input.disabled === true ? { tokenVersion: { increment: 1 } } : {};
    return tx.user.update({ where: { id }, data: { ...fields, ...name, ...revoke }, select: accountSelect }).catch((error) => {
      throw emailTaken(error);
    });
  });
}

// Supprimer un compte du personnel. Pas le sien : il reste ainsi toujours un administrateur. L'email redevient libre.
export async function deleteAccount(actorId: number, id: number) {
  if (id === actorId) {
    throw new AppError(409, "Vous ne pouvez pas supprimer votre propre compte");
  }
  await prisma.$transaction(async (tx) => {
    const { count } = await tx.user.updateMany({
      where: { id, role: { not: "customer" }, ...notDeleted },
      // « ! » n'est pas une empreinte : aucun mot de passe ne lui correspond.
      data: { email: `supprime-${id}${DELETED_DOMAIN}`, phone: "", passwordHash: "!", disabled: true, tokenVersion: { increment: 1 } },
    });
    if (count === 0) {
      throw new AppError(404, "Compte introuvable");
    }
    await tx.adminLoginCode.deleteMany({ where: { userId: id } });
  });
}

// Un nouveau mot de passe pour un vendeur ou un responsable. Jamais pour un client (il a sa route) ni pour un
// administrateur : un administrateur change le sien dans « Mon compte », et cette route ne doit pas permettre
// de prendre un autre compte administrateur. Dans ces deux cas, le compte répond comme un compte inconnu.
export async function resetStaffPassword(id: number, newPassword: string) {
  const account = await prisma.user.findFirst({
    where: { id, role: { in: ["seller", "order_manager", "technician", "store_manager"] }, ...notDeleted },
    select: { id: true },
  });
  if (!account) {
    throw new AppError(404, "Compte introuvable");
  }
  // Les sessions déjà ouvertes avec l'ancien mot de passe sont coupées.
  await prisma.user.update({
    where: { id },
    data: { passwordHash: await bcrypt.hash(newPassword, SALT_ROUNDS), tokenVersion: { increment: 1 } },
  });
}
