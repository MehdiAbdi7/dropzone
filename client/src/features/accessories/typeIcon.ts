import { DotsIcon, HeadphonesIcon, KeyboardIcon, MouseIcon, PhoneIcon, PlugIcon, ScreenGuardIcon } from "@/components/ui/icons";

// L'icône d'une sous-catégorie d'accessoire (27/12, demande de Mehdi), d'après son nom : le gérant les crée lui-même.
const ICONS: [RegExp, typeof DotsIcon][] = [
  [/couteur|casque|enceinte/, HeadphonesIcon],
  [/chargeur|c[aâ]ble|batterie|power/, PlugIcon],
  [/incassable|verre|protection/, ScreenGuardIcon],
  [/coque|[eé]tui|pochette/, PhoneIcon],
  [/souris/, MouseIcon],
  [/clavier/, KeyboardIcon],
];

export const typeIcon = (name: string) => ICONS.find(([words]) => words.test(name.toLowerCase()))?.[1] ?? DotsIcon;
