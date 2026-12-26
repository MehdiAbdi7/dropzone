import { CheckIcon } from "@/components/ui/icons";

// « Fourni avec » (26/12) : ce que le client reçoit avec l'appareil, coché par le magasin sur cette variante. Rien de coché :
// rien ne s'affiche, on ne dit pas ce qu'on ne sait pas.
export default function IncludedList({ items = [] }: { items?: string[] }) {
  if (items.length === 0) return null;
  return (
    <section className="included" aria-label="Fourni avec">
      <h4>Fourni avec</h4>
      <ul>
        {items.map((item) => (
          <li key={item}>
            <CheckIcon size={14} aria-hidden />
            {item}
          </li>
        ))}
      </ul>
    </section>
  );
}
