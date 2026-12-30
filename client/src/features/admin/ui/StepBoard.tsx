"use client";

import { useState, type ReactNode } from "react";
import { CheckIcon } from "@/components/ui/icons";
import { formatPrice } from "@/lib/format";
import Loading from "./Loading";
import type { Tone } from "./tone";

// Une colonne porte le nom de l'étape, le même que dans la fenêtre et dans le suivi du client ; ce qu'il reste à faire est
// écrit dessous.
export type BoardColumn<T> = {
  key: string;
  label: string;
  // Ce que le magasin fait à cette étape, en une ligne.
  todo: string;
  // Ce qui s'affiche quand la colonne est vide.
  empty: string;
  tone: Tone;
  items: T[];
};

// Le tableau par étapes (23/12), partagé par Livraisons, Réservations et Réparations (30/12) : une colonne par étape, une carte par client. On
// voit d'un coup où ça bloque, et une commande avance de gauche à droite. Toucher une carte ouvre sa fenêtre, qui porte les
// actions : rien ne se glisse, un geste raté changerait l'état d'une vraie commande.
// La place décide de la forme, pas l'appareil (requête de conteneur, styles/admin-board.css) : quand les colonnes ne tiennent
// pas côte à côte, les étapes deviennent une frise à toucher avec leur compteur, et on voit une étape à la fois.
export default function StepBoard<T extends { id: number }>({
  columns,
  first,
  busy,
  searching,
  hidden = 0,
  amount,
  card,
}: {
  columns: BoardColumn<T>[] | undefined;
  // L'étape demandée par un lien (« En préparation » du tableau de bord).
  first?: string | null;
  busy: boolean;
  searching: boolean;
  // Ce que la liste n'a pas reçu : le serveur limite le nombre de lignes.
  hidden?: number;
  // L'argent d'une carte, additionné en haut de la colonne ; absent pour qui ne voit pas l'argent.
  amount?: (item: T) => number;
  card: (item: T) => ReactNode;
}) {
  const [chosen, setChosen] = useState(first);
  if (!columns) return <Loading />;
  // Tant qu'on n'a rien choisi : la première étape où il y a quelque chose à faire.
  const shown = columns.find((column) => column.key === chosen) ?? columns.find((column) => column.items.length > 0) ?? columns[0];

  return (
    <div className="board" aria-busy={busy}>
      <div role="group" aria-label="Étape à voir" className="board-steps">
        {columns.map((column) => (
          <button key={column.key} type="button" data-tone={column.tone} aria-pressed={column === shown} onClick={() => setChosen(column.key)}>
            <span className="board-count">{column.items.length}</span>
            {column.label}
          </button>
        ))}
      </div>

      <div className="board-columns">
        {columns.map((column) => {
          const sum = amount && hidden === 0 ? column.items.reduce((total, item) => total + amount(item), 0) : 0;
          return (
          <section key={column.key} aria-label={column.label} className="board-column" data-tone={column.tone} data-shown={column === shown}>
            <header className="board-head">
              <span className="neon-tube board-tube" aria-hidden="true" />
              <h2>{column.label}</h2>
              <span className="board-count">{column.items.length}</span>
              <p>{column.todo}</p>
              {/* Une somme incomplète serait fausse : elle ne s'affiche que si toutes les cartes sont là. */}
              {sum > 0 ? <p className="board-sum">{formatPrice(sum)}</p> : null}
            </header>
            {column.items.length === 0 ? (
              <p className="board-empty">
                {searching ? null : <CheckIcon size={18} />}
                {searching ? "Aucun résultat à cette étape." : column.empty}
              </p>
            ) : (
              <ColumnCards items={column.items} card={card} />
            )}
          </section>
          );
        })}
      </div>

      {hidden > 0 ? (
        <p className="mt-3 text-sm text-ink-muted">
          Il y en a encore {hidden} : cherchez un numéro, un téléphone ou un nom pour les trouver.
        </p>
      ) : null}
    </div>
  );
}

// Trois cartes par étape, puis trois de plus à chaque clic (23/12, demande de Mehdi) : la page reste courte. Le nombre et la
// somme en haut de la colonne comptent toujours toute l'étape.
const STEP = 3;

function ColumnCards<T extends { id: number }>({ items, card }: { items: T[]; card: (item: T) => ReactNode }) {
  const [visible, setVisible] = useState(STEP);
  const left = items.length - visible;
  return (
    <>
      <ul className="board-cards">
        {items.slice(0, visible).map((item) => (
          <li key={item.id}>{card(item)}</li>
        ))}
      </ul>
      {left > 0 ? (
        <button type="button" className="board-more" onClick={() => setVisible(visible + STEP)}>
          Afficher plus
          <span className="font-normal text-ink-muted">
            {left} restante{left > 1 ? "s" : ""}
          </span>
        </button>
      ) : null}
    </>
  );
}
