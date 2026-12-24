import type { ReactNode } from "react";

// Le grand bloc d'une catégorie (24/12, demandes de Mehdi) : son titre en haut, les filtres et ce qu'ils montrent.
export default function ShopLayout({ title, children }: { title: ReactNode; children: ReactNode }) {
  return (
    <div className="shop-layout shop-panel neon-deco space-y-5">
      {title}
      {children}
    </div>
  );
}
