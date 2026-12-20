import Link from "next/link";
import Logo from "@/components/ui/Logo";
import { InstagramIcon, LaptopIcon, PhoneIcon } from "@/components/ui/icons";
import { STORE_INFO } from "@/config/storeInfo";
import { telHref } from "@/lib/phone";

// Le pied de page. Il porte le téléphone et les liens
// légaux (loi 18-05, article 11).
//
// Sous lg (là où la barre du bas est affichée), une version réduite au lieu des trois colonnes qui prenaient presque un
// écran : une carte à décor néon (03/12) avec le logo, les deux téléphones (qui s'appellent d'un toucher), Instagram,
// l'adresse et les liens légaux. À partir de lg, le pied de page complet.
const PHONES = [
  { label: "Smartphones", number: STORE_INFO.phones.smartphones, Icon: PhoneIcon },
  { label: "PC portables", number: STORE_INFO.phones.laptops, Icon: LaptopIcon },
];

export default function Footer() {
  // Jamais avant 2027, l'année du lancement (20/12) ; ensuite l'année en cours, toute seule.
  const copyright = `© ${Math.max(2027, new Date().getFullYear())} DropZone. Tous droits réservés.`;

  return (
    <footer data-restart className="mt-8 lg:mt-16 lg:border-t lg:border-line lg:bg-surface">
      <div className="container-page py-3 lg:hidden">
        <div className="card card-edge neon-deco space-y-3 p-4 text-center text-xs text-ink-muted">
          <div className="flex justify-center">
            <Logo size="h-8" />
          </div>
          <ul className="grid grid-cols-2 gap-2">
            {PHONES.map(({ label, number, Icon }) => (
              <li key={label}>
                <a href={telHref(number)} className="flex flex-col items-center gap-0.5 rounded-xl border border-line bg-surface/70 py-2">
                  <span className="flex items-center gap-1.5">
                    <Icon size={14} className="text-blue-ink" />
                    {label}
                  </span>
                  <span className="text-sm font-bold tabular-nums text-ink">{number}</span>
                </a>
              </li>
            ))}
          </ul>
          <p className="flex flex-wrap items-center justify-center gap-x-3 gap-y-1">
            <a
              href={STORE_INFO.instagram}
              className="inline-flex items-center gap-1.5 py-1.5 font-semibold text-blue-ink hover:underline"
              rel="noopener noreferrer"
              target="_blank"
            >
              <InstagramIcon size={16} />
              {STORE_INFO.instagramHandle}
            </a>
            <span>
              Magasin à {STORE_INFO.town}, {STORE_INFO.city}
            </span>
          </p>
          <ul className="flex flex-wrap justify-center gap-x-4 border-t border-line pt-2">
            <li>
              <Link href="/conditions-generales-de-vente" className="inline-block py-1.5 font-semibold hover:text-blue-ink hover:underline">
                Conditions générales de vente
              </Link>
            </li>
            <li>
              <Link href="/mentions-legales" className="inline-block py-1.5 font-semibold hover:text-blue-ink hover:underline">
                Mentions légales
              </Link>
            </li>
          </ul>
          <p>{copyright}</p>
        </div>
      </div>

      <div className="container-page hidden gap-8 py-12 text-sm sm:grid-cols-2 lg:grid lg:grid-cols-[1.4fr_1fr_1fr]">
        <div className="space-y-4">
          <Logo size="h-11" />
          <p className="max-w-xs text-ink-muted">{STORE_INFO.tagline}.</p>
          <a
            href={STORE_INFO.instagram}
            className="inline-flex items-center gap-2 font-semibold text-blue-ink hover:underline"
            rel="noopener noreferrer"
            target="_blank"
          >
            <InstagramIcon size={18} />
            {STORE_INFO.instagramHandle}
          </a>
        </div>
        <div className="space-y-3">
          <h2 className="text-base">Nous joindre</h2>
          <p className="text-ink-muted">Smartphones : {STORE_INFO.phones.smartphones}</p>
          <p className="text-ink-muted">PC portables : {STORE_INFO.phones.laptops}</p>
          <p className="text-ink-muted">Magasin à {STORE_INFO.town}, {STORE_INFO.city}</p>
        </div>
        <div className="space-y-3">
          <h2 className="text-base">Commander</h2>
          <p className="text-ink-muted">Paiement à la livraison, dans les 69 wilayas.</p>
          <ul className="space-y-2">
            <li>
              <Link href="/suivi" className="hover:text-blue-ink hover:underline">
                Suivre une commande
              </Link>
            </li>
            <li>
              <Link href="/conditions-generales-de-vente" className="hover:text-blue-ink hover:underline">
                Conditions générales de vente
              </Link>
            </li>
            <li>
              <Link href="/mentions-legales" className="hover:text-blue-ink hover:underline">
                Mentions légales
              </Link>
            </li>
          </ul>
        </div>
      </div>
      <p className="container-page border-t border-line py-4 text-center text-xs text-ink-muted max-lg:hidden">{copyright}</p>
    </footer>
  );
}
