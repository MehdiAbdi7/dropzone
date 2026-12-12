import { config } from "dotenv";

// Les tests utilisent leur propre base (`dropzone_complet_test`), décrite dans
// `.env.test` (ignoré par Git). `override` passe devant le `.env` de développement.
config({ path: ".env.test", override: true, quiet: true });
process.env.NODE_ENV = "test";
// Le code de la connexion admin est coupé pour les tests qui ne portent pas sur lui : ils se connectent en un geste.
process.env.ADMIN_EMAIL_CODE = "off";
