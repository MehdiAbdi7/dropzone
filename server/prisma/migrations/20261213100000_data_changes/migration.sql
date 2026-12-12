-- « Qu'est-ce qui a changé ? » pour le hors ligne : chaque écriture dans une table écrit une ligne ici, par zone
-- (catalog, orders, repairs, data). Le téléphone compare le dernier numéro de chaque zone à celui de son dernier
-- téléchargement et ne refait que les zones qui ont bougé. Un déclencheur dans la base voit TOUT : l'API, les scripts
-- d'import, le SQL à la main. Insérer ne verrouille rien (pas d'attente entre deux ventes) ; une écriture annulée n'écrit rien.
CREATE TABLE "data_changes" (
    "id" SERIAL NOT NULL,
    "area" TEXT NOT NULL,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "data_changes_pkey" PRIMARY KEY ("id")
);

CREATE INDEX "data_changes_area_id_idx" ON "data_changes"("area", "id");

-- Les zones sont les arguments du déclencheur : une ligne par zone, une fois par instruction (pas par ligne touchée).
CREATE FUNCTION note_data_change() RETURNS trigger AS $$
DECLARE
    zone text;
BEGIN
    FOREACH zone IN ARRAY TG_ARGV LOOP
        INSERT INTO data_changes (area) VALUES (zone);
    END LOOP;
    RETURN NULL;
END;
$$ LANGUAGE plpgsql;

CREATE TRIGGER note_change AFTER INSERT OR UPDATE OR DELETE OR TRUNCATE ON categories FOR EACH STATEMENT EXECUTE FUNCTION note_data_change('catalog', 'data');
CREATE TRIGGER note_change AFTER INSERT OR UPDATE OR DELETE OR TRUNCATE ON brands FOR EACH STATEMENT EXECUTE FUNCTION note_data_change('catalog', 'data');
CREATE TRIGGER note_change AFTER INSERT OR UPDATE OR DELETE OR TRUNCATE ON accessory_makers FOR EACH STATEMENT EXECUTE FUNCTION note_data_change('catalog', 'data');
CREATE TRIGGER note_change AFTER INSERT OR UPDATE OR DELETE OR TRUNCATE ON series FOR EACH STATEMENT EXECUTE FUNCTION note_data_change('catalog', 'data');
CREATE TRIGGER note_change AFTER INSERT OR UPDATE OR DELETE OR TRUNCATE ON device_models FOR EACH STATEMENT EXECUTE FUNCTION note_data_change('catalog', 'data', 'repairs');
CREATE TRIGGER note_change AFTER INSERT OR UPDATE OR DELETE OR TRUNCATE ON model_color_photos FOR EACH STATEMENT EXECUTE FUNCTION note_data_change('catalog', 'data');
CREATE TRIGGER note_change AFTER INSERT OR UPDATE OR DELETE OR TRUNCATE ON choices FOR EACH STATEMENT EXECUTE FUNCTION note_data_change('catalog', 'data');
CREATE TRIGGER note_change AFTER INSERT OR UPDATE OR DELETE OR TRUNCATE ON choice_lists FOR EACH STATEMENT EXECUTE FUNCTION note_data_change('catalog', 'data');
CREATE TRIGGER note_change AFTER INSERT OR UPDATE OR DELETE OR TRUNCATE ON products FOR EACH STATEMENT EXECUTE FUNCTION note_data_change('catalog', 'data');
CREATE TRIGGER note_change AFTER INSERT OR UPDATE OR DELETE OR TRUNCATE ON product_variants FOR EACH STATEMENT EXECUTE FUNCTION note_data_change('catalog', 'data');
CREATE TRIGGER note_change AFTER INSERT OR UPDATE OR DELETE OR TRUNCATE ON variant_arrivals FOR EACH STATEMENT EXECUTE FUNCTION note_data_change('catalog', 'data');
CREATE TRIGGER note_change AFTER INSERT OR UPDATE OR DELETE OR TRUNCATE ON variant_media FOR EACH STATEMENT EXECUTE FUNCTION note_data_change('catalog', 'data');
CREATE TRIGGER note_change AFTER INSERT OR UPDATE OR DELETE OR TRUNCATE ON variant_gifts FOR EACH STATEMENT EXECUTE FUNCTION note_data_change('catalog', 'data');
CREATE TRIGGER note_change AFTER INSERT OR UPDATE OR DELETE OR TRUNCATE ON product_images FOR EACH STATEMENT EXECUTE FUNCTION note_data_change('catalog', 'data');
CREATE TRIGGER note_change AFTER INSERT OR UPDATE OR DELETE OR TRUNCATE ON users FOR EACH STATEMENT EXECUTE FUNCTION note_data_change('data');
CREATE TRIGGER note_change AFTER INSERT OR UPDATE OR DELETE OR TRUNCATE ON orders FOR EACH STATEMENT EXECUTE FUNCTION note_data_change('data', 'orders');
CREATE TRIGGER note_change AFTER INSERT OR UPDATE OR DELETE OR TRUNCATE ON trade_ins FOR EACH STATEMENT EXECUTE FUNCTION note_data_change('data', 'orders');
CREATE TRIGGER note_change AFTER INSERT OR UPDATE OR DELETE OR TRUNCATE ON order_items FOR EACH STATEMENT EXECUTE FUNCTION note_data_change('data', 'orders');
CREATE TRIGGER note_change AFTER INSERT OR UPDATE OR DELETE OR TRUNCATE ON stage_slots FOR EACH STATEMENT EXECUTE FUNCTION note_data_change('data');
CREATE TRIGGER note_change AFTER INSERT OR UPDATE OR DELETE OR TRUNCATE ON cash_days FOR EACH STATEMENT EXECUTE FUNCTION note_data_change('data', 'orders');
CREATE TRIGGER note_change AFTER INSERT OR UPDATE OR DELETE OR TRUNCATE ON cash_reopenings FOR EACH STATEMENT EXECUTE FUNCTION note_data_change('data', 'orders');
CREATE TRIGGER note_change AFTER INSERT OR UPDATE OR DELETE OR TRUNCATE ON money_movements FOR EACH STATEMENT EXECUTE FUNCTION note_data_change('data', 'orders');
CREATE TRIGGER note_change AFTER INSERT OR UPDATE OR DELETE OR TRUNCATE ON order_events FOR EACH STATEMENT EXECUTE FUNCTION note_data_change('data', 'orders');
CREATE TRIGGER note_change AFTER INSERT OR UPDATE OR DELETE OR TRUNCATE ON store_settings FOR EACH STATEMENT EXECUTE FUNCTION note_data_change('data', 'orders');
CREATE TRIGGER note_change AFTER INSERT OR UPDATE OR DELETE OR TRUNCATE ON store_day_hours FOR EACH STATEMENT EXECUTE FUNCTION note_data_change('data', 'orders');
CREATE TRIGGER note_change AFTER INSERT OR UPDATE OR DELETE OR TRUNCATE ON invoice_settings FOR EACH STATEMENT EXECUTE FUNCTION note_data_change('data', 'orders');
CREATE TRIGGER note_change AFTER INSERT OR UPDATE OR DELETE OR TRUNCATE ON part_categories FOR EACH STATEMENT EXECUTE FUNCTION note_data_change('data', 'repairs');
CREATE TRIGGER note_change AFTER INSERT OR UPDATE OR DELETE OR TRUNCATE ON parts FOR EACH STATEMENT EXECUTE FUNCTION note_data_change('data', 'repairs');
CREATE TRIGGER note_change AFTER INSERT OR UPDATE OR DELETE OR TRUNCATE ON part_movements FOR EACH STATEMENT EXECUTE FUNCTION note_data_change('data', 'repairs');
CREATE TRIGGER note_change AFTER INSERT OR UPDATE OR DELETE OR TRUNCATE ON repairs FOR EACH STATEMENT EXECUTE FUNCTION note_data_change('data', 'repairs');
CREATE TRIGGER note_change AFTER INSERT OR UPDATE OR DELETE OR TRUNCATE ON repair_parts FOR EACH STATEMENT EXECUTE FUNCTION note_data_change('data', 'repairs');
CREATE TRIGGER note_change AFTER INSERT OR UPDATE OR DELETE OR TRUNCATE ON repair_events FOR EACH STATEMENT EXECUTE FUNCTION note_data_change('data', 'repairs');
CREATE TRIGGER note_change AFTER INSERT OR UPDATE OR DELETE OR TRUNCATE ON expense_categories FOR EACH STATEMENT EXECUTE FUNCTION note_data_change('data');
CREATE TRIGGER note_change AFTER INSERT OR UPDATE OR DELETE OR TRUNCATE ON expenses FOR EACH STATEMENT EXECUTE FUNCTION note_data_change('data');
CREATE TRIGGER note_change AFTER INSERT OR UPDATE OR DELETE OR TRUNCATE ON expense_changes FOR EACH STATEMENT EXECUTE FUNCTION note_data_change('data');
CREATE TRIGGER note_change AFTER INSERT OR UPDATE OR DELETE OR TRUNCATE ON order_receipts FOR EACH STATEMENT EXECUTE FUNCTION note_data_change('data', 'orders');
CREATE TRIGGER note_change AFTER INSERT OR UPDATE OR DELETE OR TRUNCATE ON "_ProductCompatibleModels" FOR EACH STATEMENT EXECUTE FUNCTION note_data_change('catalog', 'data');
CREATE TRIGGER note_change AFTER INSERT OR UPDATE OR DELETE OR TRUNCATE ON "_VariantCompatibleModels" FOR EACH STATEMENT EXECUTE FUNCTION note_data_change('catalog', 'data');
