import type { Request, Response } from "express";
import { changeEmail, changePassword, deleteAccount, getProfile, login, updateProfile } from "./auth.service.js";
import { resendResetCode, resetPassword, startPasswordReset } from "./passwordReset.service.js";
import { resendRegistrationCode, startRegistration, verifyRegistration } from "./registration.service.js";
import { clearTokenCookie, setTokenCookie } from "./token.js";
import { resendAdminCode, startAdminLogin, verifyAdminCode } from "./adminLogin.service.js";
import { env } from "../../config/env.js";

// Le numéro de version des sessions va dans le cookie, jamais dans la réponse.
export async function postRegister(req: Request, res: Response) {
  // 202 « reçu, pas encore fait » : aucun compte et aucun cookie avant la saisie du code.
  res.status(202).json({ data: await startRegistration(req.body) });
}

export async function postResendCode(req: Request, res: Response) {
  res.json({ data: await resendRegistrationCode(req.body.registrationId) });
}

export async function postVerifyCode(req: Request, res: Response) {
  const { tokenVersion, ...user } = await verifyRegistration(req.body.registrationId, req.body.code);
  setTokenCookie(res, user.id, user.role, tokenVersion);
  res.status(201).json({ data: user });
}

export async function postForgotPassword(req: Request, res: Response) {
  res.status(202).json({ data: await startPasswordReset(req.body.email) });
}

export async function postResendReset(req: Request, res: Response) {
  res.json({ data: await resendResetCode(req.body.resetId) });
}

// Un cookie neuf : les anciens viennent d'être refusés par le changement.
export async function postResetPassword(req: Request, res: Response) {
  const { tokenVersion, ...user } = await resetPassword(req.body.resetId, req.body.code, req.body.newPassword);
  setTokenCookie(res, user.id, user.role, tokenVersion);
  res.json({ data: user });
}

export async function postLogin(req: Request, res: Response) {
  const { tokenVersion, ...user } = await login(req.body.email, req.body.password);
  // L'administrateur n'a pas encore de cookie : 202 « reçu, pas fini », le code part par email.
  if (user.role === "admin" && env.ADMIN_EMAIL_CODE === "on") {
    res.status(202).json({ data: await startAdminLogin({ id: user.id, email: user.email, tokenVersion }) });
    return;
  }
  setTokenCookie(res, user.id, user.role, tokenVersion);
  res.json({ data: user });
}

export async function postResendLogin(req: Request, res: Response) {
  res.json({ data: await resendAdminCode(req.body.loginId) });
}

export async function postVerifyLogin(req: Request, res: Response) {
  const { tokenVersion, ...user } = await verifyAdminCode(req.body.loginId, req.body.code);
  setTokenCookie(res, user.id, user.role, tokenVersion);
  res.json({ data: user });
}

export function postLogout(_req: Request, res: Response) {
  clearTokenCookie(res);
  res.status(204).end();
}

export async function getMe(_req: Request, res: Response) {
  res.json({ data: await getProfile(res.locals.user!.id) });
}

export async function patchMe(req: Request, res: Response) {
  res.json({ data: await updateProfile(res.locals.user!.id, req.body) });
}

export async function deleteMe(req: Request, res: Response) {
  await deleteAccount(res.locals.user!.id, req.body.password);
  clearTokenCookie(res);
  res.status(204).end();
}

// Mon compte : le mot de passe et l'email, avec le mot de passe actuel. Pas de nouveau cookie : la session
// ouverte reste valable (elle ne porte ni l'email ni le mot de passe).
export async function patchPassword(req: Request, res: Response) {
  await changePassword(res.locals.user!.id, req.body.currentPassword, req.body.newPassword);
  res.json({ data: { changed: true } });
}

export async function patchEmail(req: Request, res: Response) {
  res.json({ data: await changeEmail(res.locals.user!.id, req.body.currentPassword, req.body.email) });
}
