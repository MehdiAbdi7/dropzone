import Image from "next/image";
import Link from "next/link";

// Le logo de DropZone, copié de celui du magasin (public/logo-dropzone.svg) : lettres en relief, du bleu au rouge.
// Le même partout, back-office compris. `size` fixe la hauteur, la largeur suit.
export default function Logo({ href = "/", size = "h-9 lg:h-11" }: { href?: string; size?: string }) {
  return (
    <Link href={href} className="logo-glow inline-flex shrink-0" aria-label="DropZone, accueil">
      {/* Un fichier plutôt qu'un SVG dans la page : le logo apparaît plusieurs fois, et les identifiants de ses
          dégradés se gêneraient. `alt` vide : le lien porte déjà le nom. */}
      <Image src="/logo-dropzone.svg" alt="" width={1480} height={420} loading="eager" className={`${size} w-auto`} />
    </Link>
  );
}
