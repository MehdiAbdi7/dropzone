import { existsSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { KIND_LABELS } from "@/config/catalog";
import type { ProductKind } from "@/types/api";
import { kindIcon } from "./colors";

describe("kindIcon", () => {
  it("désigne un fichier qui existe pour chaque sorte de produit", () => {
    const missing = (Object.keys(KIND_LABELS) as ProductKind[]).filter((kind) => !existsSync(`public${kindIcon(kind)}`));
    expect(missing).toEqual([]);
  });
});
