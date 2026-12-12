-- La connexion de l'administrateur avec un code envoyé par email (12/12). Table nouvelle : rien d'existant ne change.
CREATE TABLE "admin_login_codes" (
    "id" UUID NOT NULL,
    "user_id" INTEGER NOT NULL,
    "token_version" INTEGER NOT NULL,
    "code_hash" TEXT NOT NULL,
    "expires_at" TIMESTAMP(3) NOT NULL,
    "attempts" INTEGER NOT NULL DEFAULT 0,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "admin_login_codes_pkey" PRIMARY KEY ("id")
);

CREATE INDEX "admin_login_codes_user_id_idx" ON "admin_login_codes"("user_id");

CREATE INDEX "admin_login_codes_created_at_idx" ON "admin_login_codes"("created_at");

ALTER TABLE "admin_login_codes" ADD CONSTRAINT "admin_login_codes_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;
