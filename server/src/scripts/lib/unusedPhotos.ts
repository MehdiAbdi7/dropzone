import type { Tx } from "../../config/db.js";

// Le ménage de Cloudinary (26/12, demande de Mehdi) : retrouver les fichiers que plus rien ne montre. Tout ce qui fait un doute
// compte comme utilisé : mieux vaut laisser un fichier de trop que casser une photo du site.

export type CloudFile = { publicId: string; url: string; bytes: number; createdAt: string; kind: "photo" | "video" };

// Le seul dossier du compte où le site range ses fichiers : le reste appartient à d'autres projets.
export const SITE_FOLDER = "dropzone/";

// Tous les textes de la base qui citent un fichier du site, quelle que soit la table : une liste de colonnes écrite à la main en
// oublierait une un jour, et ses photos seraient effacées. `media_orphans` nomme des fichiers à supprimer, pas des photos utilisées.
export async function textsWithPhotos(db: Tx): Promise<string> {
  const columns = await db.$queryRaw<{ table: string; column: string }[]>`
    SELECT table_name AS "table", column_name AS "column"
    FROM information_schema.columns JOIN information_schema.tables USING (table_schema, table_name)
    WHERE table_schema = current_schema() AND table_type = 'BASE TABLE' AND table_name <> 'media_orphans'
      AND data_type IN ('text', 'character varying', 'json', 'jsonb', 'ARRAY')`;
  const texts: string[] = [];
  for (const { table, column } of columns) {
    // Les noms viennent de la base elle-même, pas d'une saisie.
    const rows = await db.$queryRawUnsafe<{ text: string }[]>(`SELECT "${column}"::text AS text FROM "${table}" WHERE "${column}"::text LIKE '%${SITE_FOLDER}%'`);
    texts.push(...rows.map(({ text }) => text));
  }
  return texts.join("\n");
}

const ONE_DAY = 86_400_000;

// Un fichier de moins d'un jour reste : sa fiche est peut-être en train d'être enregistrée.
export function unusedFiles(files: CloudFile[], texts: string, now = Date.now()): CloudFile[] {
  return files.filter(
    ({ publicId, createdAt }) =>
      publicId.startsWith(SITE_FOLDER) && now - Date.parse(createdAt) > ONE_DAY && !texts.includes(publicId) && !texts.includes(encodeURI(publicId)),
  );
}

// Rangés par dossier : dropzone/products, dropzone/brands…
export function byFolder(files: CloudFile[]): [string, CloudFile[]][] {
  const folderOf = ({ publicId }: CloudFile) => publicId.slice(0, publicId.lastIndexOf("/"));
  return [...new Set(files.map(folderOf))].sort().map((folder) => [folder, files.filter((file) => folderOf(file) === folder)]);
}
export const megabytes = (files: CloudFile[]) => `${(files.reduce((sum, file) => sum + file.bytes, 0) / 1_048_576).toFixed(1).replace(".", ",")} Mo`;

const escape = (text: string) => text.replace(/[&<>"]/g, (char) => `&#${char.charCodeAt(0)};`);

// La page à regarder avant d'effacer : chaque fichier avec son image, rangé par dossier.
export function reportPage(files: CloudFile[]): string {
  const sections = byFolder(files).map(
    ([folder, inside]) => `<h2>${escape(folder)} <small>${inside.length} fichiers, ${megabytes(inside)}</small></h2><div>${inside
      .map(({ publicId, url, bytes, createdAt, kind }) => {
        const view = kind === "photo" ? `<img loading="lazy" src="${escape(url)}" alt="">` : "<b>Vidéo</b>";
        return `<a href="${escape(url)}" target="_blank" rel="noreferrer">${view}<span>${escape(publicId.slice(folder.length + 1))}<br>${Math.round(bytes / 1024)} Ko, ${createdAt.slice(0, 10)}</span></a>`;
      })
      .join("")}</div>`,
  );
  return `<!doctype html><html lang="fr"><meta charset="utf-8"><title>Fichiers inutiles sur Cloudinary</title><style>
body{font:15px system-ui;margin:2rem;background:#f4f6fb;color:#0a0b14}small{font-weight:400;color:#4a5268}
div{display:grid;grid-template-columns:repeat(auto-fill,minmax(150px,1fr));gap:12px}
a{display:grid;gap:6px;padding:8px;border:1px solid #d0d8ea;border-radius:10px;background:#fff;color:inherit;text-decoration:none;font-size:12px;overflow-wrap:anywhere}
img{width:100%;height:120px;object-fit:contain;background:#e4e8f2;border-radius:6px}
</style><h1>${files.length} fichiers inutiles, ${megabytes(files)}</h1><p>Rien n'est effacé. Aucune page du site et aucune ligne de la base ne citent ces fichiers.</p>${sections.join("")}</html>
`;
}
