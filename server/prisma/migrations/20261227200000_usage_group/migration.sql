-- La liste « Usage » des PC portables (27/12), chaque valeur avec son explication pour le client. La valeur d'énumération
-- seule ne sert qu'une fois cette migration validée (la suivante).
ALTER TYPE "ChoiceGroup" ADD VALUE 'usage';

ALTER TABLE "choices" ADD COLUMN "description" TEXT;
