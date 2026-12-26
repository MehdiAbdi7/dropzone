import { uploadToCloudinary } from "../../config/cloudinary.js";
import { prisma } from "../../config/db.js";
import { AppError } from "../../utils/AppError.js";
import { destroyPhotos } from "../products/soldMedia.service.js";
import type { StageLayout } from "./stage.schema.js";
import {
  COVER_SLOT,
  EXTRA_SLOT,
  MAX_EXTRA_SLOTS,
  STAGE_SLOTS,
  compositionOf,
  compositionStageName,
  type CompositionKind,
  type StageName,
} from "./stage.slots.js";

// Une photo et sa place (x, y, w, z en % du cadre ; null : la place de départ, 06/11).
type StagePhoto = { url: string; label: string | null; x: number | null; y: number | null; w: number | null; z: number | null };
type StagePhotos = {
  hero: Record<string, StagePhoto | null>;
  deal: Record<string, StagePhoto | null>;
  labels: Record<StageName, Record<string, string | null>>;
};

// Le numéro d'un emplacement en plus (« extra-12 » → 12), pour les ranger dans l'ordre.
const extraNumber = (slot: string) => Number(slot.slice("extra-".length));

// Les photos des deux socles : chaque emplacement nommé (null : vide, le front garde
// l'illustration de départ), puis les emplacements en plus qui ont une photo, dans l'ordre.
export async function stagePhotos(): Promise<StagePhotos> {
  // Les socles de l'accueil seulement : les compositions des catégories sortent par /categories.
  const rows = await prisma.stageSlot.findMany({
    where: { stage: { in: ["hero", "deal"] } },
    select: { stage: true, slot: true, url: true, label: true, x: true, y: true, w: true, z: true },
  });
  const photo = (row: (typeof rows)[number]): StagePhoto | null =>
    row.url ? { url: row.url, label: row.label, x: row.x, y: row.y, w: row.w, z: row.z } : null;
  const photosOf = (stage: StageName) => {
    const named = STAGE_SLOTS[stage].map((slot) => {
      const row = rows.find((item) => item.stage === stage && item.slot === slot);
      return [slot, row ? photo(row) : null] as const;
    });
    const extras = rows
      .filter((row) => row.stage === stage && EXTRA_SLOT.test(row.slot) && row.url)
      .sort((a, b) => extraNumber(a.slot) - extraNumber(b.slot))
      .map((row) => [row.slot, photo(row)] as const);
    return Object.fromEntries([...named, ...extras]);
  };
  const labelsOf = (stage: StageName) =>
    Object.fromEntries(rows.filter((row) => row.stage === stage).map((row) => [row.slot, row.label]));
  return { hero: photosOf("hero"), deal: photosOf("deal"), labels: { hero: labelsOf("hero"), deal: labelsOf("deal") } };
}

// Une photo d'une composition (catégorie ou type d'accessoires) : son emplacement, son adresse et sa place (null : la
// place de départ, choisie par le front).
export type CompositionPhoto = { slot: string; url: string; x: number | null; y: number | null; w: number | null; z: number | null };

// Les compositions d'une sorte d'un coup, rangées par numéro (de catégorie ou de type) : les
// photos de chacune suivent l'ordre de leurs emplacements (extra-1, extra-2…).
export async function compositions(kind: CompositionKind): Promise<Map<number, CompositionPhoto[]>> {
  const rows = await prisma.stageSlot.findMany({
    where: { stage: { startsWith: `${kind}-` }, slot: { not: COVER_SLOT }, url: { not: null } },
    select: { stage: true, slot: true, url: true, x: true, y: true, w: true, z: true },
  });
  const byId = new Map<number, CompositionPhoto[]>();
  for (const { stage, url, ...row } of rows.sort((a, b) => extraNumber(a.slot) - extraNumber(b.slot))) {
    const id = compositionOf(stage)?.id;
    if (id !== undefined && url) {
      byId.set(id, [...(byId.get(id) ?? []), { ...row, url }]);
    }
  }
  return byId;
}

// L'affiche de chaque type d'accessoires qui en a une, par numéro de type.
export async function typeCovers(): Promise<Map<number, string>> {
  const rows = await prisma.stageSlot.findMany({ where: { slot: COVER_SLOT, url: { not: null } }, select: { stage: true, url: true } });
  return new Map(rows.flatMap(({ stage, url }) => (url ? [[compositionOf(stage)?.id ?? 0, url] as const] : [])));
}

// Les photos d'une catégorie ou d'un type supprimé : ses lignes, puis ses images sur Cloudinary.
export async function removeComposition(kind: CompositionKind, id: number) {
  const stage = compositionStageName(kind, id);
  const rows = await prisma.stageSlot.findMany({ where: { stage }, select: { publicId: true } });
  await prisma.stageSlot.deleteMany({ where: { stage } });
  await destroyPhotos(rows.map((row) => row.publicId));
}

// La disposition réglée dans l'éditeur du back-office, en une transaction. Un emplacement
// sans photo n'a pas de ligne : il est ignoré (rien à placer).
export async function setStageLayout(stage: string, layout: StageLayout) {
  await prisma.$transaction(
    layout.slots.map(({ slot, ...place }) => prisma.stageSlot.updateMany({ where: { stage, slot }, data: place })),
  );
}

// Une photo déjà sans fond (choix de Mehdi : il détoure lui-même) : envoyée telle quelle, en
// WebP, qui garde la transparence. L'ancienne photo de l'emplacement part de Cloudinary.
export async function setStagePhoto(stage: string, slot: string, file: Express.Multer.File | undefined) {
  if (!file) {
    throw new AppError(400, "Choisissez une image");
  }
  // Le socle d'une composition n'existe que tant que sa catégorie ou son type existe.
  const composition = compositionOf(stage);
  if (composition?.kind === "category" && !(await prisma.category.findUnique({ where: { id: composition.id }, select: { id: true } }))) {
    throw new AppError(404, "Catégorie introuvable");
  }
  // Un type est une marque d'une catégorie d'accessoires : une marque d'appareils n'a pas de composition.
  if (composition?.kind === "type" && !(await prisma.brand.findFirst({ where: { id: composition.id, category: { kind: "accessory" } }, select: { id: true } }))) {
    throw new AppError(404, "Type d'accessoires introuvable");
  }
  const previous = await prisma.stageSlot.findUnique({ where: { stage_slot: { stage, slot } } });
  // Un nouvel emplacement en plus : refusé au-delà de la limite (remplacer une photo reste permis).
  if (!previous && EXTRA_SLOT.test(slot)) {
    const extras = await prisma.stageSlot.findMany({ where: { stage }, select: { slot: true } });
    if (extras.filter((row) => EXTRA_SLOT.test(row.slot)).length >= MAX_EXTRA_SLOTS) {
      throw new AppError(409, `${MAX_EXTRA_SLOTS} emplacements en plus au maximum sur ce socle`);
    }
  }
  const uploaded = await uploadToCloudinary(file.buffer, "dropzone/stage");
  await prisma.stageSlot.upsert({
    where: { stage_slot: { stage, slot } },
    create: { stage, slot, url: uploaded.url, publicId: uploaded.publicId },
    update: { url: uploaded.url, publicId: uploaded.publicId },
  });
  await destroyPhotos([previous?.publicId]);
  return { url: uploaded.url };
}

export async function removeStagePhoto(stage: string, slot: string) {
  const previous = await prisma.stageSlot.findUnique({ where: { stage_slot: { stage, slot } } });
  if (!previous) {
    return;
  }
  if (previous.label) {
    await prisma.stageSlot.update({
      where: { id: previous.id },
      data: { url: null, publicId: null, x: null, y: null, w: null, z: null },
    });
  } else {
    await prisma.stageSlot.delete({ where: { id: previous.id } });
  }
  await destroyPhotos([previous.publicId]);
}

export async function updateStageLabel(stage: string, slot: string, label: string) {
  await prisma.stageSlot.upsert({
    where: { stage_slot: { stage, slot } },
    create: { stage, slot, url: null, label },
    update: { label },
  });
}
