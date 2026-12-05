# Mot de passe oublié, plan d'implémentation

**Goal:** choisir un nouveau mot de passe avec un code reçu par email.

**Spec:** `docs/superpowers/specs/2026-12-02-mot-de-passe-oublie-design.md` (valeurs et messages : s'y référer).

## Global Constraints
Aucune dépendance ajoutée. Pas de commit sans demande. Tests sur `.env.test`, écran sur base locale jetable.

## Review Focus
- Compte désactivé ou promu admin entre la demande et le changement : refusé.
- Email de confirmation en échec : le changement reste fait, réponse 200.
- Un identifiant d'inscription envoyé à la route de réinitialisation (et l'inverse) : refusé.
- Bon code envoyé deux fois en même temps : un seul changement.
- Mot de passe refusé (trop court) : l'essai du code n'est pas consommé.

## Task 1: API
`modules/auth/emailQuota.ts` (`RESEND_DELAY_SECONDS`, `sendLimited(email: string, mail: Mail): Promise<void>`, `forgetOldSends()`),
`emailCode.ts` (ancien `registrationCode.ts`), `passwordReset.service.ts` (`startPasswordReset(email)`, `resendResetCode(id)`,
`resetPassword(id, code, newPassword)`), `passwordResetMails.ts`, schémas, contrôleur, routes, limiteurs, modèle `PasswordReset`, migration.
- [ ] `tests/passwordReset.test.ts` en échec, implémentation, `npx vitest run`.

## Task 2: front
`features/auth/pendingCode.ts` (ancien `registration.ts`, `createPendingStore(key)`), `CodeInput.tsx`, `ResendCode.tsx` partagés,
`ForgotPasswordFlow.tsx`, `ResetPasswordForm.tsx`, page `/mot-de-passe-oublie`, lien dans `LoginForm`, `authApi`.
- [ ] Tests purs, types, lint, build.

## Task 3: vérification à l'écran, 375 px et ordinateur.
