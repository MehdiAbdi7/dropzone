import { STORE_INFO } from "@/config/storeInfo";
import { telHref } from "@/lib/phone";

// Les appareils trop anciens (03/12 : un iPad mini 2, bloqué à iOS 12, n'affichait rien). Le site demande un navigateur
// récent (Next.js 16, Tailwind 4) ; au lieu d'un écran cassé, ces appareils sont envoyés vers une page toute simple qui
// donne les contacts du magasin.
export const OLD_DEVICE_PATH = "/appareil-ancien";

// Le signe retenu : `CSSLayerBlockRule` n'existe que si le navigateur comprend `@layer`, où est rangé presque tout notre
// CSS (Safari 15.4, Chrome 99). On teste la capacité plutôt que le nom de l'appareil : une liste d'appareils vieillit.
// Écrit à l'ancienne, en texte brut : il doit se lire sur les navigateurs qu'il vise.
export const OLD_DEVICE_SCRIPT = `if(!window.CSSLayerBlockRule)location.replace("${OLD_DEVICE_PATH}")`;

const call = (label: string, number: string) => `<a class="button" href="${telHref(number)}"><small>${label}</small>${number}</a>`;

// Une page complète écrite à la main, hors de React et de Tailwind : seulement du HTML et du CSS que Safari 12 comprend.
export function oldDevicePage(): string {
  return `<!doctype html>
<html lang="fr">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<meta name="robots" content="noindex">
<title>Appareil trop ancien · ${STORE_INFO.name}</title>
<style>
body { margin: 0; padding: 32px 20px; background: #05060d; color: #f2f3f8; font: 17px/1.5 -apple-system, Helvetica, Arial, sans-serif; text-align: center; }
main { max-width: 420px; margin: 0 auto; }
img { width: 220px; max-width: 100%; }
h1 { font-size: 23px; line-height: 1.3; margin: 28px 0 12px; }
p { color: #b9bdd0; margin: 0 0 24px; }
.button { display: block; margin: 0 0 12px; padding: 14px; border: 1px solid #2f45d8; border-radius: 14px; color: #fff; font-size: 20px; font-weight: bold; text-decoration: none; }
small { display: block; color: #b9bdd0; font-size: 14px; font-weight: normal; }
.instagram { color: #8ea2ff; }
</style>
</head>
<body>
<main>
<img src="/logo-dropzone.svg" alt="${STORE_INFO.name}">
<h1>Cet appareil est trop ancien pour notre site</h1>
<p>Ouvrez le site sur un téléphone ou un ordinateur plus récent. Si une mise à jour vous est proposée, installez-la. Le magasin reste joignable :</p>
${call("Smartphones", STORE_INFO.phones.smartphones)}
${call("PC portables", STORE_INFO.phones.laptops)}
<p><a class="instagram" href="${STORE_INFO.instagram}">${STORE_INFO.instagramHandle}</a><br>Magasin à ${STORE_INFO.town}, ${STORE_INFO.city}</p>
</main>
</body>
</html>`;
}
