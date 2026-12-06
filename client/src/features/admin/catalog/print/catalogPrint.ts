import type { SheetProduct } from "@/features/admin/api/catalogSheetApi";

// La logique de la fenêtre « Imprimer le catalogue » (07/12), sans écran : écarter les brouillons, ranger les produits en arbre
// (catégorie, marque, série, produit) et gérer les cases à cocher. Testée dans catalogPrint.test.ts.

// Sans les brouillons (un produit en brouillon, une variante en brouillon), sauf si le patron les demande.
export function visibleProducts(products: SheetProduct[], includeDrafts: boolean): SheetProduct[] {
  if (includeDrafts) return products;
  return products.filter((product) => product.status === "published").map((product) => ({ ...product, variants: product.variants.filter((variant) => variant.status === "published") }));
}

export type TreeNode = { key: string; label: string; productIds: number[]; children: TreeNode[] };

const byLabel = (a: TreeNode, b: TreeNode) => a.label.localeCompare(b.label, "fr", { numeric: true });

// Le troisième niveau : la série d'un appareil, ou la marque d'un accessoire dans son type (Anker dans Chargeurs).
export const thirdLevel = (product: SheetProduct): string => product.series?.name ?? product.maker ?? "Sans série";
export const secondLevel = (product: SheetProduct): string => product.brand?.name ?? "Sans marque";

// L'arbre à cocher : catégories, puis marques, puis séries, puis produits. Chaque nœud garde la liste de TOUS les produits qu'il
// contient : cocher un niveau coche tout ce qu'il y a dessous, sans parcourir l'arbre.
export function buildTree(products: SheetProduct[]): TreeNode[] {
  const roots: TreeNode[] = [];
  const child = (parent: TreeNode[], key: string, label: string, productId: number) => {
    let node = parent.find((candidate) => candidate.key === key);
    if (!node) {
      node = { key, label, productIds: [], children: [] };
      parent.push(node);
    }
    node.productIds.push(productId);
    return node;
  };
  for (const product of products) {
    const category = child(roots, `c${product.category.id}`, product.category.name, product.id);
    const brand = child(category.children, `${category.key}b${product.brand?.id ?? 0}`, secondLevel(product), product.id);
    const series = child(brand.children, `${brand.key}s${product.series?.id ?? thirdLevel(product)}`, thirdLevel(product), product.id);
    series.children.push({ key: `p${product.id}`, label: product.name, productIds: [product.id], children: [] });
  }
  const sort = (nodes: TreeNode[]) => {
    nodes.sort(byLabel);
    for (const node of nodes) sort(node.children);
  };
  sort(roots);
  return roots;
}

export type CheckState = "all" | "some" | "none";

export function nodeState(node: TreeNode, selected: ReadonlySet<number>): CheckState {
  const count = node.productIds.filter((id) => selected.has(id)).length;
  return count === 0 ? "none" : count === node.productIds.length ? "all" : "some";
}

// Un clic sur un nœud : entièrement coché, il se vide ; sinon (à moitié ou vide) il se coche en entier. Les produits choisis
// ailleurs ne bougent pas.
export function toggleNode(node: TreeNode, selected: ReadonlySet<number>): Set<number> {
  const next = new Set(selected);
  const all = nodeState(node, selected) === "all";
  for (const id of node.productIds) {
    if (all) next.delete(id);
    else next.add(id);
  }
  return next;
}

// Ce que la page du catalogue qui ouvre la fenêtre regardait : une catégorie, une marque ou une série (rien : tout le catalogue).
export type PrintScope = { categoryId?: number; brandId?: number; seriesId?: number };

export function preselect(products: SheetProduct[], scope: PrintScope): number[] {
  return products
    .filter(
      (product) =>
        (scope.categoryId === undefined || product.category.id === scope.categoryId) &&
        (scope.brandId === undefined || product.brand?.id === scope.brandId) &&
        (scope.seriesId === undefined || product.series?.id === scope.seriesId),
    )
    .map((product) => product.id);
}

// Les produits choisis, dans l'ordre de la liste.
export const productsOf = (products: SheetProduct[], selected: ReadonlySet<number>): SheetProduct[] => products.filter((product) => selected.has(product.id));
