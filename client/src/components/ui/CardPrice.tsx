import { formatPrice } from "@/lib/format";

// Le prix au bas d'une carte, accessoires et appareils (19/12, demande de Mehdi) : le libellé et le montant côte à côte,
// au milieu. Tailles serrées sur téléphone pour que « À partir de 142 000 DA » tienne sur une ligne.
export default function CardPrice({ label, price }: { label: string; price: number }) {
  return (
    <span className="flex flex-wrap items-baseline justify-center gap-x-1.5 leading-tight">
      <span className="text-[0.65rem] font-semibold whitespace-nowrap text-ink-muted sm:text-xs">{label}</span>
      <span className="font-display text-base font-extrabold whitespace-nowrap text-ink tabular-nums sm:text-xl">{formatPrice(price)}</span>
    </span>
  );
}
