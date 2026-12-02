-- Le theme garde sur le compte (02/12). Migration additive : une colonne facultative.
-- CreateEnum
CREATE TYPE "Theme" AS ENUM ('light', 'dark');

-- AlterTable
ALTER TABLE "users" ADD COLUMN     "theme" "Theme";
