import type { Sheet, SheetTable } from "./historySheet";

// Les styles du papier : noir sur blanc, quel que soit le thème de l'écran (comme la facture).
const th = "border-b border-neutral-500 bg-neutral-100 px-1.5 py-1 text-left text-[9px] font-bold uppercase";
const td = "border-b border-neutral-200 px-1.5 py-1 align-top whitespace-pre-line";
const num = "whitespace-nowrap text-right tabular-nums";

// Un tableau du modèle (historySheet.ts) : les colonnes de chiffres à droite, la ligne de total en gras. `whitespace-pre-line`
// : une cellule à deux lignes (« n° 3 - 05/12 » puis « suivi 1042 ») passe à la ligne au « \n ».
function Table({ table }: { table: SheetTable }) {
  const cell = (index: number) => `${table.numeric.includes(index) ? num : ""} ${table.bold?.includes(index) ? "font-bold" : ""}`;
  return (
    <table className="w-full border-collapse">
      <thead>
        <tr>
          {table.head.map((label, index) => (
            <th key={index} className={`${th} ${cell(index)}`}>
              {label}
            </th>
          ))}
        </tr>
      </thead>
      <tbody>
        {table.rows.map((row, rowIndex) => (
          <tr key={rowIndex}>
            {row.map((value, index) => (
              <td key={index} className={`${td} ${cell(index)}`}>
                {value}
              </td>
            ))}
          </tr>
        ))}
      </tbody>
      {table.foot ? (
        <tfoot>
          <tr className="font-bold">
            {table.foot.map((value, index) => (
              <td key={index} className={`${td} ${cell(index)}`}>
                {value}
              </td>
            ))}
          </tr>
        </tfoot>
      ) : null}
    </table>
  );
}

// La feuille A4 de l'Historique, posée dans `PrintCopy` : seule visible à l'impression. Son contenu vient du modèle
// (historySheet), le même que celui du PDF téléchargé. Dans le Bilan, le premier tableau prend toute la largeur, les
// suivants (canaux, moyens de paiement) se rangent côte à côte.
export default function HistoryPrintSheet({ sheet }: { sheet: Sheet }) {
  return (
    <article className="history-sheet space-y-4 bg-white text-[10px] leading-snug text-black">
      <header className="flex items-end justify-between gap-4 border-b-2 border-black pb-2">
        <div>
          <p className="text-[18px] font-extrabold tracking-wide">DropZone</p>
          <h1 className="text-[14px] font-bold">{sheet.title}</h1>
          <p>{sheet.subtitle}</p>
          {sheet.filters ? <p className="text-neutral-700">Filtres : {sheet.filters}</p> : null}
        </div>
        <p className="text-right text-neutral-700">Imprimé le {sheet.printedAt}</p>
      </header>

      {sheet.notes.map((note) => (
        <p key={note} className="text-neutral-700">
          {note}
        </p>
      ))}

      {sheet.blocks.map((block) => {
        const [first, ...others] = block.tables;
        return (
          <section key={block.title} className="space-y-1.5">
            <h2 className="border-b-2 border-black pb-0.5 text-[13px] font-extrabold">{block.title}</h2>
            {block.empty ? (
              <p>{block.empty}</p>
            ) : (
              <>
                {first ? <Table table={first} /> : null}
                {block.notes.map((note) => (
                  <p key={note} className="text-neutral-700">
                    {note}
                  </p>
                ))}
                {others.length > 0 ? (
                  <div className="grid grid-cols-2 gap-4 pt-1">
                    {others.map((table) => (
                      <Table key={table.head.join("|")} table={table} />
                    ))}
                  </div>
                ) : null}
              </>
            )}
          </section>
        );
      })}
    </article>
  );
}
