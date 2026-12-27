-- La liste part avec ses usages ; le gérant en ajoute et change leurs textes dans Listes.
INSERT INTO choice_lists (name, "group", kinds, multiple)
VALUES ('Usage', 'usage', ARRAY['laptop']::"ProductKind"[], true)
ON CONFLICT DO NOTHING;

INSERT INTO choices ("group", list_id, label, description)
SELECT 'usage', list.id, value.label, value.description
FROM choice_lists list
CROSS JOIN (VALUES
  (0, 'Web et famille', E'Pour qui : Naviguer, regarder des films, les démarches et l’école des enfants.\nFait tourner : Chrome, YouTube, Netflix, visioconférences, Word.\nÀ viser : Core i3 ou Ryzen 3, 8 Go de RAM, SSD 256 Go.\nEntrée de gamme : Le web, les vidéos Full HD et Word, une chose à la fois.\nMilieu de gamme : Beaucoup d’onglets, visioconférences et petite retouche en même temps.\nHaut de gamme : Très fluide pendant des années, avec un bel écran et une finition soignée.'),
  (1, 'Études et bureautique', E'Pour qui : Étudiants, employés, commerçants, comptables.\nFait tourner : Word, Excel, PowerPoint, logiciels de gestion et de caisse, beaucoup d’onglets.\nÀ viser : Core i5 ou Ryzen 5, 8 à 16 Go de RAM, SSD 256 à 512 Go.\nEntrée de gamme : Word, PowerPoint et le web (Core i3 ou Ryzen 3, 8 Go).\nMilieu de gamme : Gros fichiers Excel et plusieurs logiciels ouverts (Core i5 ou Ryzen 5, 16 Go).\nHaut de gamme : Power BI, très gros classeurs, deux écrans (Core i7 ou Ryzen 7, 16 à 32 Go).'),
  (2, 'Gaming', E'Pour qui : Jouer aux jeux récents.\nFait tourner : FIFA, Fortnite, Valorant, GTA V, Call of Duty ; les réglages dépendent de la carte graphique.\nÀ viser : Carte graphique dédiée (RTX), 16 Go de RAM, écran 120 Hz ou plus.\nEntrée de gamme : Valorant, FIFA, Fortnite, CS2 en réglages moyens (GTX 1650, RTX 2050).\nMilieu de gamme : GTA V, Call of Duty et les jeux récents en Full HD, réglages élevés (RTX 3050 à 4060).\nHaut de gamme : Les derniers jeux au maximum et le streaming (RTX 4070 et plus).'),
  (3, 'Montage vidéo et photo', E'Pour qui : Créateurs de contenu, vidéastes, photographes.\nFait tourner : Premiere Pro, CapCut, DaVinci Resolve, Lightroom, Photoshop.\nÀ viser : Core i7 ou Ryzen 7, 16 Go de RAM, carte graphique dédiée, SSD 512 Go ou plus.\nEntrée de gamme : Retouche photo et vidéos courtes en 1080p avec CapCut.\nMilieu de gamme : Premiere Pro et DaVinci Resolve en 1080p, courts montages 4K.\nHaut de gamme : Longs montages 4K, effets et exports rapides.'),
  (4, 'Graphisme et design', E'Pour qui : Graphistes, designers, community managers.\nFait tourner : Photoshop, Illustrator, InDesign, Figma, Canva.\nÀ viser : 16 Go de RAM et un écran net, aux couleurs fidèles.\nEntrée de gamme : Canva et les retouches simples sur Photoshop.\nMilieu de gamme : Photoshop, Illustrator et Figma avec de gros fichiers.\nHaut de gamme : Très gros fichiers et animation avec After Effects.'),
  (5, 'Développement', E'Pour qui : Développeurs et étudiants en informatique.\nFait tourner : VS Code, IntelliJ, Docker, bases de données, machines virtuelles.\nÀ viser : Core i5 ou Ryzen 5 au minimum, 16 Go de RAM, SSD 512 Go.\nEntrée de gamme : Apprendre à coder : web, Python, Java.\nMilieu de gamme : Docker, bases de données et gros projets.\nHaut de gamme : Plusieurs machines virtuelles, émulateurs Android, petits modèles d’IA.'),
  (6, '3D et architecture', E'Pour qui : Architectes, ingénieurs, étudiants en génie civil et mécanique.\nFait tourner : AutoCAD, Revit, SketchUp, SolidWorks, Blender, calculs lourds.\nÀ viser : Core i7 ou Ryzen 7, 16 à 32 Go de RAM, carte graphique dédiée ou professionnelle.\nEntrée de gamme : AutoCAD en 2D et petits projets SketchUp.\nMilieu de gamme : Revit, SolidWorks et Blender sur des projets moyens.\nHaut de gamme : Grandes maquettes, rendus 3D et simulations.'),
  (7, 'Léger et autonome', E'Pour qui : Toujours en déplacement, en cours ou en clientèle.\nFait tourner : La bureautique et le web toute la journée, loin d’une prise.\nÀ viser : Moins de 1,5 kg et une grande autonomie.\nEntrée de gamme : Moins de 1,8 kg, pour la bureautique en déplacement.\nMilieu de gamme : Environ 1,4 kg et une journée loin d’une prise.\nHaut de gamme : Très fin, moins de 1,3 kg, puissant et endurant.'),
  (8, 'Tactile et 2-en-1', E'Pour qui : Prendre des notes, dessiner, présenter à un client.\nFait tourner : OneNote, dessin au stylet, signature de documents, mode tablette.\nÀ viser : Écran tactile qui pivote ; stylet selon le modèle.\nEntrée de gamme : Prise de notes et signature de documents.\nMilieu de gamme : Dessin au stylet et présentations.\nHaut de gamme : Dessin avancé sur un écran haute définition.')
) AS value(position, label, description)
WHERE list."group" = 'usage'
ORDER BY value.position
ON CONFLICT DO NOTHING;

-- Les textes libres déjà sur les PC passent aux valeurs de la liste.
UPDATE products
SET specs = jsonb_set(specs, '{Usage}', to_jsonb((CASE specs ->> 'Usage'
  WHEN 'Bureautique professionnelle' THEN 'Études et bureautique'
  WHEN 'Bureautique et usage familial' THEN 'Web et famille · Études et bureautique'
  WHEN 'Création et multimédia' THEN 'Montage vidéo et photo · Graphisme et design'
  WHEN 'Création et usage professionnel' THEN 'Montage vidéo et photo · Graphisme et design'
  WHEN 'Station de travail' THEN '3D et architecture'
  WHEN 'Ultraportable' THEN 'Léger et autonome'
  WHEN '2-en-1 tactile' THEN 'Tactile et 2-en-1'
END)::text))
WHERE specs ->> 'Usage' IN ('Bureautique professionnelle', 'Bureautique et usage familial', 'Création et multimédia', 'Création et usage professionnel', 'Station de travail', 'Ultraportable', '2-en-1 tactile');
