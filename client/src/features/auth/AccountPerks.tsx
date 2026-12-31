import { CartIcon, ClipboardCheckIcon, PackageIcon } from "@/components/ui/icons";

const PERKS = [
  { icon: <PackageIcon />, title: "Vos commandes", text: "Au même endroit" },
  { icon: <ClipboardCheckIcon />, title: "Vos infos", text: "Déjà remplies" },
  { icon: <CartIcon />, title: "Sans compte", text: "Commande possible" },
];

// Ce que le compte apporte, sous la carte de connexion, sur téléphone et tablette debout (31/12, demande de Mehdi).
export default function AccountPerks() {
  return (
    <ul className="mt-5 grid grid-cols-3 gap-2 landscape:hidden">
      {PERKS.map(({ icon, title, text }) => (
        <li key={title} className="card flex flex-col items-center gap-1 px-1 py-4 text-center">
          <span className="mb-1 grid size-11 place-items-center rounded-full bg-blue-soft text-blue-ink">{icon}</span>
          <p className="font-display text-xs font-bold">{title}</p>
          <p className="text-xs text-balance text-ink-muted">{text}</p>
        </li>
      ))}
    </ul>
  );
}
