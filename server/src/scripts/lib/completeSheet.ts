// Complète la fiche d'un produit et corrige ce que ses appareils en vente contredisent (01/01). Sans base de données : testable.
import type { DeviceKind } from "../stock/parseList.js";
import { withDeviceRam } from "../../utils/deviceRam.js";
import { isFullRam, laptopRam } from "../../utils/laptopRam.js";
import { processorFacts } from "../fill-new/laptopSheets.js";

type Lines = Record<string, string>;
type Product = { kind: DeviceKind; model: string; specs: Lines; variants: { id: number; stock: number; options: Lines }[] };
export type Completed = { specs: Lines; added: string[]; corrected: string[]; ram: { id: number; options: Lines; from: string | null }[] };

const MEMORY = "Type de mémoire";
const PROCESSOR = "Détail du processeur";
const INTEGRATED = "Graphique intégré";

// Le cache avant ou après la fréquence : la même chose.
const sameParts = (a = "", b: string) => a.split(", ").sort().join() === b.split(", ").sort().join();

export function completeSheet({ kind, model, specs, variants }: Product, sheet: Lines = {}): Completed {
  const next = { ...specs };
  const added: string[] = [];
  const corrected: string[] = [];
  const put = (key: string, value: string) => {
    if (next[key] === value) return;
    (key in next ? corrected : added).push(key in next ? `${key} : ${next[key]} → ${value}` : key);
    next[key] = value;
  };
  for (const [key, value] of Object.entries(sheet)) {
    // Une valeur déjà écrite reste, sauf le type de RAM sans sa vitesse : « DDR4 » devient « DDR4 3200 MHz ».
    if (!(key in specs) || (key === MEMORY && value.toLowerCase().startsWith(`${specs[key].toLowerCase()} `))) put(key, value);
  }

  if (kind === "laptop") {
    // La fiche décrivait parfois le processeur d'une autre version que celle en vente.
    const sold = variants.filter(({ stock }) => stock > 0).flatMap(({ options }) => options.Processeur ?? []);
    const facts = processorFacts([...new Set(sold)]);
    if (facts) {
      if (!sameParts(next[PROCESSOR], facts.detail)) put(PROCESSOR, facts.detail);
      if (INTEGRATED in specs) put(INTEGRATED, facts.igpu);
    }
  }
  // La RAM en entier sur chaque appareil : « 16 Go » et le « DDR5 5600 MHz » de la fiche deviennent « 16 Go DDR5 5600 MHz ».
  const full = (options: Lines) => {
    if (kind !== "laptop") return withDeviceRam(kind, model, options);
    const written = laptopRam(options.RAM ?? "");
    const value = isFullRam(written) ? written : laptopRam(`${written} ${next[MEMORY] ?? ""}`);
    return isFullRam(value) ? { ...options, RAM: value } : options;
  };
  const filled = variants.map(({ id, options }) => ({ id, options: full(options), from: options.RAM ?? null }));
  // Écrit sur chaque appareil, le type n'a plus sa ligne à part sur la fiche.
  if (kind === "laptop" && filled.length > 0 && filled.every(({ options }) => isFullRam(options.RAM))) {
    delete next[MEMORY];
    added.splice(0, added.length, ...added.filter((key) => key !== MEMORY));
    corrected.splice(0, corrected.length, ...corrected.filter((line) => !line.startsWith(MEMORY)));
    if (MEMORY in specs) corrected.push(`${MEMORY} : passe dans la RAM de chaque appareil`);
  }
  return { specs: next, added, corrected, ram: filled.filter(({ options, from }) => options.RAM !== undefined && options.RAM !== from) };
}
