import bcrypt from "bcryptjs";
import { prisma } from "../../config/db.js";
import { Prisma } from "../../generated/prisma/client.js";
import { AppError } from "../../utils/AppError.js";
import { staffName } from "../accounts/staffName.js";

export const SALT_ROUNDS = 10;
const WRONG_CREDENTIALS = "Email ou mot de passe incorrect";

// Un hash calculé une fois, comparé quand l'email n'existe pas : la réponse prend
// le même temps, on ne devine pas qu'un compte existe en chronométrant.
const DUMMY_HASH = bcrypt.hashSync("dropzone-dummy-password", SALT_ROUNDS);

export async function getProfile(id: number) {
  const user = await prisma.user.findUnique({ where: { id } });
  if (!user) {
    throw new AppError(401, "Connexion requise");
  }
  return user;
}

// Un client garde son prénom et son nom ; un compte de travail peut les laisser vides (staffName.ts).
export async function updateProfile(id: number, data: Prisma.UserUpdateInput) {
  const { firstName, lastName } = data;
  if (typeof firstName !== "string" && typeof lastName !== "string") {
    return prisma.user.update({ where: { id }, data });
  }
  const user = await prisma.user.findUniqueOrThrow({ where: { id }, select: { role: true, firstName: true, lastName: true } });
  const first = typeof firstName === "string" ? firstName : user.firstName;
  const last = typeof lastName === "string" ? lastName : user.lastName;
  if (user.role === "customer" && (first.length < 2 || last.length < 2)) {
    throw new AppError(400, "Le prénom et le nom : 2 caractères au minimum.");
  }
  return prisma.user.update({ where: { id }, data: { ...data, ...staffName(first, last, user.role) } });
}

// Vérifie le mot de passe actuel de celui qui demande un changement sensible (email, mot de passe). Un
// mauvais mot de passe est une erreur 400, pas 401 : le client n'est pas déconnecté, il se corrige.
async function requireCurrentPassword(id: number, password: string) {
  const user = await prisma.user.findUnique({ where: { id }, omit: { passwordHash: false } });
  if (!user) {
    throw new AppError(401, "Connexion requise");
  }
  if (!(await bcrypt.compare(password, user.passwordHash))) {
    throw new AppError(400, "Le mot de passe actuel est incorrect");
  }
  return user;
}

export async function changePassword(id: number, currentPassword: string, newPassword: string) {
  const user = await requireCurrentPassword(id, currentPassword);
  if (await bcrypt.compare(newPassword, user.passwordHash)) {
    throw new AppError(400, "Choisissez un mot de passe différent de l'actuel");
  }
  await prisma.user.update({ where: { id }, data: { passwordHash: await bcrypt.hash(newPassword, SALT_ROUNDS) } });
}

export async function changeEmail(id: number, currentPassword: string, email: string) {
  const user = await requireCurrentPassword(id, currentPassword);
  if (user.email === email) {
    throw new AppError(400, "C'est déjà l'email de ce compte");
  }
  try {
    return await prisma.user.update({ where: { id }, data: { email } });
  } catch (error) {
    // L'index unique de la base décide : même email écrit autrement, ou deux demandes en même temps.
    if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === "P2002") {
      throw new AppError(409, "Un compte existe déjà avec cet email");
    }
    throw error;
  }
}

// Supprimer son compte (02/12). Les commandes restent, avec le nom, le téléphone et l'adresse saisis : la base les
// détache du compte (`onDelete: SetNull`). Les demandes en attente de cet email partent avec lui.
export async function deleteAccount(id: number, password: string) {
  const { email } = await requireCurrentPassword(id, password);
  await prisma.$transaction([
    prisma.pendingRegistration.deleteMany({ where: { email } }),
    prisma.passwordReset.deleteMany({ where: { email } }),
    prisma.user.delete({ where: { id } }),
  ]);
}

export async function login(email: string, password: string) {
  const user = await prisma.user.findUnique({
    where: { email },
    omit: { passwordHash: false, tokenVersion: false },
  });
  const valid = await bcrypt.compare(password, user?.passwordHash ?? DUMMY_HASH);
  // Un compte désactivé répond comme un mauvais mot de passe : rien n'indique qu'il existe.
  if (!user || !valid || user.disabled) {
    // Le même message que l'email ou le mot de passe soit faux.
    throw new AppError(401, WRONG_CREDENTIALS);
  }
  const { passwordHash: _hash, ...safeUser } = user;
  return safeUser;
}
