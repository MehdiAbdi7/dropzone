-- Le rôle « Vendeur » disparaît (27/12) : quatre comptes, Gérant, Magasin, Commandes, Technicien.
-- Un ancien compte Vendeur devient « Magasin », désactivé et déconnecté : le Gérant le réactive s'il le veut.
UPDATE "users" SET "role" = 'store_manager', "disabled" = true, "token_version" = "token_version" + 1 WHERE "role" = 'seller';

-- PostgreSQL ne sait pas retirer une valeur d'un type : on recrée le type sans elle.
ALTER TYPE "Role" RENAME TO "Role_old";
CREATE TYPE "Role" AS ENUM ('customer', 'admin', 'order_manager', 'technician', 'store_manager');
ALTER TABLE "users" ALTER COLUMN "role" DROP DEFAULT;
ALTER TABLE "users" ALTER COLUMN "role" TYPE "Role" USING ("role"::text::"Role");
ALTER TABLE "users" ALTER COLUMN "role" SET DEFAULT 'customer';
DROP TYPE "Role_old";
