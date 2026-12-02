import Link from "next/link";
import Logo from "@/components/ui/Logo";
import { InstagramIcon } from "@/components/ui/icons";
import { STORE_INFO } from "@/config/storeInfo";
import { telHref } from "@/lib/phone";

// Le pied de page, sombre dans les deux thèmes. Il porte le téléphone et les liens
// légaux (loi 18-05, article 11).
//
// Sous lg (02/12, là où la barre du bas est affichée), une version réduite : les mêmes liens et informations en quelques lignes
// fines, au lieu des trois colonnes qui prenaient presque un écran. Rien n'est retiré : les CGV, les mentions légales, les
// deux téléphones (qui s'appellent d'un toucher), l'adresse et Instagram y sont. À partir de lg, le pied de page complet.
export default function Footer() {
  return (
    <footer className="mt-8 border-t border-line bg-surface lg:mt-16">
      <div className="container-page flex flex-col items-center gap-3 py-5 text-center text-xs text-ink-muted lg:hidden">
        <ul className="flex flex-wrap justify-center gap-x-4 gap-y-1">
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
        <ul className="flex flex-wrap justify-center gap-x-4 gap-y-1">
          <li>
            <a href={telHref(STORE_INFO.phones.smartphones)} className="inline-block py-1.5 hover:text-blue-ink hover:underline">
              Smartphones <span className="font-semibold tabular-nums text-ink">{STORE_INFO.phones.smartphones}</span>
            </a>
          </li>
          <li>
            <a href={telHref(STORE_INFO.phones.laptops)} className="inline-block py-1.5 hover:text-blue-ink hover:underline">
              PC portables <span className="font-semibold tabular-nums text-ink">{STORE_INFO.phones.laptops}</span>
            </a>
          </li>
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
      </div>

      <div className="container-page hidden gap-8 py-12 text-sm sm:grid-cols-2 lg:grid lg:grid-cols-[1.4fr_1fr_1fr]">
        <div className="space-y-4">
          <Logo size="text-2xl" />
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
    </footer>
  );
}
