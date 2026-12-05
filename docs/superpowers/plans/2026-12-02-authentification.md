# Authentification : œil et inscription par code, plan d'implémentation

**Goal:** un compte client n'existe qu'après la saisie du code reçu par email, et chaque champ mot de passe masqué a un œil.

**Architecture:** l'inscription écrit une ligne `pending_registrations` et envoie un code par l'API Gmail ; la vérification crée le compte et pose le cookie.

**Tech Stack:** Express 5, Prisma 7, PostgreSQL, Zod 4, `fetch` natif (aucune dépendance ajoutée), Next 16, RTK Query, Vitest.

**Spec:** `docs/superpowers/specs/2026-12-02-authentification-design.md`

## Global Constraints

- Aucune nouvelle dépendance. Commentaires et textes en français. Pas de commit sans demande.
- Ne jamais lire `server/.env`. Tests sur `.env.test`, essais à l'écran sur une base locale jetable avec toutes les variables imposées.
- Valeurs : code 6 chiffres, 10 min, 5 essais, 60 s entre deux envois, 5 envois/h/email, 400 envois/24 h, pending gardé 24 h.
- Limites IP : inscription 10/h, renvoi 10/h, vérification 20/15 min.

## Review Focus

- Envoi en échec : aucune ligne ni délai restant, le client peut réessayer ; au renvoi, l'ancien code reste valable.
- Deux vérifications simultanées du bon code : un seul compte, une seule réussite.
- Variable vide (`MAIL_TRANSPORT=` dans Docker) : l'API démarre, l'inscription répond 503.
- Code collé avec espaces ou texte autour : seuls les chiffres restent.
- `sessionStorage` abîmé ou interdit : le formulaire d'inscription s'affiche normalement.

### Task 1: envoi d'email

**Files:** `server/src/config/env.ts`, `server/src/config/mail.ts`, `server/tests/mail.test.ts`

**Interfaces (produces):** `type Mail = { to; subject; text }` ; `type MailConfig = { transport?: "gmail" | "console"; from?; clientId?; clientSecret?; refreshToken? }` ;
`buildMime(from: string, mail: Mail): string` ; `deliver(config: MailConfig, mail: Mail, request?: typeof fetch): Promise<void>` ; `sendMail(mail: Mail): Promise<void>`.
Toute erreur : `AppError(503, "Impossible d'envoyer l'email, réessayez dans un instant")`.

- [ ] Tests : transport absent → 503 ; gmail incomplet → 503 ; gmail : appel du jeton puis de `messages/send` avec `raw` base64url ; réponse en échec → 503 ; sujet accentué encodé ; retour à la ligne dans le destinataire refusé ; variable vide lue comme absente.
- [ ] Échec, implémentation, réussite : `npx vitest run tests/mail.test.ts`.

### Task 2: données, routes d'inscription, email réservé au personnel

**Files:** `server/prisma/schema.prisma`, nouvelle migration, `server/src/modules/auth/{registrationCode.ts,registration.service.ts,registrationMails.ts,auth.schema.ts,auth.controller.ts,auth.routes.ts,auth.service.ts}`, `server/src/middlewares/rateLimiters.ts`, `server/tests/{registration.test.ts,auth.test.ts,sessionRevocation.test.ts,accountSecurity.test.ts,helpers.ts}`

**Interfaces:** consomme `sendMail`. Produit `startRegistration(input): { registrationId, resendIn }`, `resendRegistrationCode(id): { resendIn }`, `verifyRegistration(id, code)` (l'utilisateur avec `tokenVersion`).
Modèles : `PendingRegistration(id uuid, firstName, lastName, email, phone, passwordHash, codeHash?, expiresAt, attempts, createdAt)`, `EmailSend(id, email, sentAt)`.
Erreurs : 400 « Code incorrect ou expiré. Vérifiez-le ou demandez un nouveau code. » ; 400 « Inscription expirée, recommencez. » (renvoi d'un id inconnu) ; 429 « Patientez N secondes avant de redemander un code » ; 429 « Trop de codes demandés, réessayez dans une heure » ; 503 pour le plafond et l'envoi.

- [ ] Tests (`vi.mock` de `config/mail.js`) : la liste « Tests » de la spec et la partie serveur de « Review Focus ».
- [ ] Échec, migration (`prisma migrate dev --create-only` sur une base locale imposée par variable), implémentation, réussite : `npx vitest run`.

### Task 3: front

**Files:** `client/src/components/ui/{PasswordInput.tsx,icons.tsx}`, `client/src/features/auth/{registration.ts,registration.test.ts,CodeForm.tsx,RegisterForm.tsx,LoginForm.tsx,authApi.ts}`, `client/src/features/admin/account/AccountSettings.tsx`, `client/src/features/admin/costs/CostPinDialog.tsx`, `client/src/app/(account)/inscription/page.tsx`

**Interfaces:** `cleanCode(text: string): string` ; `secondsLeft(until: number, now: number): number` ; `type PendingSignup = { registrationId; email; resendAt: number }` ; `parsePending(raw: string | null): PendingSignup | null` ; `PasswordInput` accepte les props d'un `<input>` (sauf `type`), `ref` compris.

- [ ] Tests purs, échec, implémentation, réussite : `npx vitest run`.
- [ ] Composants.

### Task 4: configuration et guide

**Files:** `server/src/scripts/gmailToken.ts`, `server/package.json` (`gmail:token`), `server/.env.example`, `deploy/GMAIL.md`, `deploy/README.md`, `deploy/env.production.example`, `docker-compose.prod.yml`, `docker-compose.yml`, `README.md`

- [ ] Le script ouvre un retour local sur `127.0.0.1`, vérifie `state`, utilise PKCE, demande `gmail.send` seul et affiche le jeton.

### Task 5: vérifications

- [ ] `server` : `npx tsc`, `npx vitest run`, `npm run build`. `client` : `npx tsc --noEmit`, `npx eslint .`, `npx vitest run`, `npm run build`.
- [ ] Relecture de la différence complète.
- [ ] À l'écran, API locale (`MAIL_TRANSPORT=console`) et front local : inscription complète, mauvais code, renvoi, rechargement, œil sur chaque champ, 375 px et ordinateur.
