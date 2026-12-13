-- Le Responsable magasin (13/12). Migration additive. La valeur n'est pas utilisée dans cette migration (PostgreSQL
-- l'interdit dans la même transaction).
ALTER TYPE "Role" ADD VALUE 'store_manager';
