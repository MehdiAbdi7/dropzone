-- « Chercher les nouveautés » ciblé (15/12) : le journal note aussi QUEL produit a changé. Une ligne du catalogue sans
-- produit veut dire « tout revérifier » : le défaut reste le prudent. Colonne facultative, rien d'existant ne change.
ALTER TABLE "data_changes" ADD COLUMN "product_id" INTEGER;

-- Une ligne par ligne écrite (et non plus par instruction) : une instruction qui ne touche rien ne laisse plus de trace.
CREATE FUNCTION note_catalog_change() RETURNS trigger AS $$
DECLARE
    target integer;
    line record;
BEGIN
    IF TG_OP = 'DELETE' THEN line := OLD; ELSE line := NEW; END IF;

    IF TG_TABLE_NAME = 'product_variants' OR TG_TABLE_NAME = 'product_images' THEN
        target := line.product_id;
    ELSIF TG_TABLE_NAME = 'variant_media' OR TG_TABLE_NAME = 'variant_arrivals' THEN
        -- La variante déjà supprimée : produit inconnu, donc tout revérifier.
        SELECT v.product_id INTO target FROM product_variants v WHERE v.id = line.variant_id;
    ELSIF TG_TABLE_NAME = 'products' THEN
        -- Un produit supprimé, ou rangé ailleurs (nom, catégorie, modèle, marque) : les anciennes pages ne se devinent
        -- plus, tout est revérifié.
        IF TG_OP = 'INSERT' THEN
            target := NEW.id;
        ELSIF TG_OP = 'UPDATE' THEN
            IF (NEW.name, NEW.category_id, NEW.device_model_id, NEW.brand_id, NEW.maker_id)
               IS NOT DISTINCT FROM (OLD.name, OLD.category_id, OLD.device_model_id, OLD.brand_id, OLD.maker_id) THEN
                target := NEW.id;
            END IF;
        END IF;
    END IF;

    INSERT INTO data_changes (area, product_id) VALUES ('catalog', target);
    INSERT INTO data_changes (area) SELECT unnest(TG_ARGV);
    RETURN NULL;
END;
$$ LANGUAGE plpgsql;

DO $$
DECLARE
    one text;
    others text;
BEGIN
    -- Toutes les tables du catalogue passent à la nouvelle fonction. `others` : leurs autres zones, comme avant.
    FOREACH one IN ARRAY ARRAY['categories', 'brands', 'accessory_makers', 'series', 'device_models', 'model_color_photos',
        'choices', 'choice_lists', 'products', 'product_variants', 'variant_arrivals', 'variant_media', 'variant_gifts',
        'product_images', '_ProductCompatibleModels', '_VariantCompatibleModels']
    LOOP
        others := CASE WHEN one = 'device_models' THEN '''data'', ''repairs''' ELSE '''data''' END;
        EXECUTE format('DROP TRIGGER note_change ON %I', one);
        EXECUTE format('CREATE TRIGGER note_change AFTER INSERT OR UPDATE OR DELETE ON %I FOR EACH ROW EXECUTE FUNCTION note_catalog_change(%s)', one, others);
        EXECUTE format('CREATE TRIGGER note_truncate AFTER TRUNCATE ON %I FOR EACH STATEMENT EXECUTE FUNCTION note_data_change(''catalog'', %s)', one, others);
    END LOOP;
END $$;
