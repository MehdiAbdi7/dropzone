// Le ménage de Cloudinary : les fichiers du dossier dropzone/ que plus rien ne montre.
//   npm run cloudinary:clean              → liste seulement, dans cloudinary-menage/ (liste.html à regarder, liste.json)
//   npm run cloudinary:clean -- --apply   → efface les fichiers de cette liste encore inutiles, après en avoir gardé une copie
import { mkdir, readFile, writeFile } from "node:fs/promises";
import path from "node:path";
import { v2 as cloudinary } from "cloudinary";
import { deleteFromCloudinary, isCloudinaryReady } from "../config/cloudinary.js";
import { prisma } from "../config/db.js";
import { env } from "../config/env.js";
import { type CloudFile, SITE_FOLDER, byFolder, megabytes, reportPage, textsWithPhotos, unusedFiles } from "./lib/unusedPhotos.js";

const OUT = "cloudinary-menage";
const LIST = path.join(OUT, "liste.json");
// Ces deux scripts recréent des produits avec des photos déjà en ligne : elles comptent comme utilisées.
const SOURCES = ["src/scripts/import/catalog.ts", "src/scripts/seed-data.ts"];

type Page = { resources: { public_id: string; secure_url: string; bytes: number; created_at: string }[]; next_cursor?: string };

async function listFiles(kind: CloudFile["kind"]): Promise<CloudFile[]> {
  const files: CloudFile[] = [];
  let cursor: string | undefined;
  do {
    const page: Page = await cloudinary.api.resources({ type: "upload", resource_type: kind === "photo" ? "image" : "video", prefix: SITE_FOLDER, max_results: 500, next_cursor: cursor });
    files.push(...page.resources.map((file) => ({ publicId: file.public_id, url: file.secure_url, bytes: file.bytes, createdAt: file.created_at, kind })));
    cursor = page.next_cursor;
  } while (cursor);
  return files;
}

// Une copie sur le PC, puis l'effacement : sans copie, le fichier reste.
async function removeOne(file: CloudFile): Promise<void> {
  const response = await fetch(file.url);
  if (!response.ok) {
    throw new Error(`copie impossible (${response.status})`);
  }
  const target = path.join(OUT, "copies", `${file.publicId}${path.extname(new URL(file.url).pathname)}`);
  await mkdir(path.dirname(target), { recursive: true });
  await writeFile(target, Buffer.from(await response.arrayBuffer()));
  await deleteFromCloudinary(file.publicId, file.kind);
}

async function main() {
  if (!isCloudinaryReady()) {
    throw new Error("Les clés Cloudinary ne sont pas réglées sur ce PC (CLOUDINARY_* dans server/.env).");
  }
  // La base du PC ne connaît pas les photos du site : tout y paraîtrait inutile.
  if (["localhost", "127.0.0.1", "::1"].includes(new URL(env.DATABASE_URL).hostname)) {
    throw new Error("Cette base est celle du PC, pas celle du site : ménage refusé.");
  }
  // Les fichiers d'abord, la base ensuite : une photo enregistrée entre les deux est vue comme utilisée.
  const files = [...(await listFiles("photo")), ...(await listFiles("video"))];
  const texts = [await textsWithPhotos(prisma), ...(await Promise.all(SOURCES.map((source) => readFile(source, "utf8"))))].join("\n");
  const unused = unusedFiles(files, texts);
  console.log(`${files.length} fichiers du site sur Cloudinary (${megabytes(files)}), dont ${unused.length} inutiles (${megabytes(unused)}).`);

  if (!process.argv.includes("--apply")) {
    for (const [folder, inside] of byFolder(unused)) {
      console.log(`  ${folder} : ${inside.length} (${megabytes(inside)})`);
    }
    await mkdir(OUT, { recursive: true });
    await writeFile(LIST, JSON.stringify(unused, null, 2));
    await writeFile(path.join(OUT, "liste.html"), reportPage(unused));
    console.log(`Rien n'est effacé. À regarder : ${path.resolve(OUT, "liste.html")}`);
    return;
  }

  // Seulement ce qui a été vu dans la liste, et qui est toujours inutile.
  const seen = new Set((JSON.parse(await readFile(LIST, "utf8")) as CloudFile[]).map(({ publicId }) => publicId));
  const approved = unused.filter(({ publicId }) => seen.has(publicId));
  let failed = 0;
  for (let at = 0; at < approved.length; at += 10) {
    const batch = approved.slice(at, at + 10);
    for (const [index, result] of (await Promise.allSettled(batch.map(removeOne))).entries()) {
      if (result.status === "rejected") {
        failed += 1;
        console.error(`  gardé : ${batch[index].publicId} (${result.reason})`);
      }
    }
  }
  console.log(`${approved.length - failed} fichiers effacés, ${failed} gardés. Copies dans ${path.resolve(OUT, "copies")}`);
}

try {
  await main();
} catch (error) {
  console.error(error instanceof Error ? error.message : error);
  process.exitCode = 1;
} finally {
  await prisma.$disconnect();
}
