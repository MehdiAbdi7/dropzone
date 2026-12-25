// Un modèle à la fois (24/12, idée de Mehdi : « chaque modèle aura son propre moment de gloire »). Deux boutons à leur nom passent d'un
// modèle à l'autre, dans l'ordre du tri. La place dans le défilé est la page de l'adresse : `?page=3`, le troisième modèle. Sans React.
import type { Match, Search } from "./deviceSearch";

// Le neuf et l'occasion ensemble : la carte est double, il y a la place d'un modèle. Un seul état choisi : les cartes, 4 par 4.
export const isParade = ({ condition }: Pick<Search, "condition">) => condition === null;

// La place d'un modèle demandé par un lien (`?modele=iphone-15-plus`, links.ts). Écarté par un filtre, ou inconnu : le premier.
export const placeOf = (models: Pick<Match, "slug">[], slug: string) => Math.max(models.findIndex((model) => model.slug === slug), 0) + 1;

// Le nom d'un modèle voisin sur son bouton : sans la marque quand c'est celle du modèle affiché, et « 15 pouces » s'écrit 15″.
export const stepName = ({ name, maker }: Pick<Match, "name" | "maker">, here: Pick<Match, "maker">) =>
  (maker && maker === here.maker ? name.replace(`${maker} `, "") : name).replace(" pouces", "″");
