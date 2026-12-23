// Ce qui rassure avant de commander, sous le bouton d'achat d'une fiche (23/12, demande de Mehdi) : sur téléphone et tablette,
// rien ne disait à cette étape qu'on paie à la livraison. Sur ordinateur, la fiche tient dans l'écran et n'a pas la place.
export default function BuyAssurances({ warrantyMonths }: { warrantyMonths?: number | null }) {
  const lines = ["Paiement à la livraison", "Livraison dans les 69 wilayas"];
  // Une garantie non renseignée (null, ou 0) ne se promet pas.
  if (warrantyMonths) lines.push(`Garantie ${warrantyMonths} mois`);
  return (
    <ul className="flex flex-wrap justify-center gap-x-4 gap-y-1 text-sm text-ink-muted lg:hidden">
      {lines.map((line) => (
        <li key={line}>
          <span aria-hidden="true" className="mr-1.5 font-bold text-blue-ink">
            ✓
          </span>
          {line}
        </li>
      ))}
    </ul>
  );
}
