// Le navigateur n'annonce « on peut installer l'application » qu'UNE fois, dès le chargement de la page, souvent avant que le
// code du site soit prêt. Ce petit script, lancé avant React comme ThemeScript, garde l'annonce pour le bouton « Installer
// l'application » du back-office (lib/offline/install.ts). Sur la boutique, le manifeste n'est pas lié : l'événement ne part jamais.
const script = `window.addEventListener("beforeinstallprompt",function(e){e.preventDefault();window.__installEvent=e})`;

export default function InstallEventScript() {
  return <script dangerouslySetInnerHTML={{ __html: script }} />;
}
