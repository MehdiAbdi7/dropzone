import { brandLook } from "@/config/brandLogos";
import BrandLogo from "./BrandLogo";

// Le nom d'une marque, avec son vrai logo (26/12, demande de Mehdi : partout où il est écrit). Un logo écrit en toutes lettres prend la
// place du nom, qui reste pour les lecteurs d'écran. Un nom qui n'est pas une marque s'écrit tout seul.
// `beside` : ce qui s'écrit à côté du logo quand ce n'est pas la marque (« Galaxy S26 » derrière SAMSUNG).
export default function BrandName({ name, url = null, beside = name }: { name: string; url?: string | null; beside?: string }) {
  const look = brandLook(name, url);
  if (!look && !url) return beside;
  return (
    <span className="brand-name">
      <BrandLogo name={name} url={url} />
      <span className={look?.named && beside === name ? "sr-only" : "min-w-0 truncate"}>{beside}</span>
    </span>
  );
}
