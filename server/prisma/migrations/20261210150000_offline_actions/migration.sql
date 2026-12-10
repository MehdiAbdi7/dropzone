-- Les gestes faits sans réseau déjà appliqués (10/12) : un renvoi du même identifiant ne fait rien de plus.
CREATE TABLE "offline_actions" (
    "id" UUID NOT NULL,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "offline_actions_pkey" PRIMARY KEY ("id")
);
