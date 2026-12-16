import type { Sheet, SheetTable } from "./historySheet";

// Les styles du papier : noir sur blanc, quel que soit le thème de l'écran (comme la facture).
const th = "border-b border-neutral-500 bg-neutral-100 px-1.5 py-1 text-left text-[9px] font-bold uppercase";
const td = "border-b border-neutral-200 px-1.5 py-1 align-top whitespace-pre-line";
const num = "whitespace-nowrap text-right tabular-nums";

// Un tableau du modèle (historySheet.ts) : les colonnes de chiffres à droite, la ligne de total en gras. `whitespace-pre-line`
// : une cellule à deux lignes (« n° 3 - 05/12 » puis « suivi 1042 ») passe à la ligne au « \n ».
function Table({ table }: { table: SheetTable }) {
  // Un tableau à titre (le catalogue) a des cellules plus aérées que ceux du Bilan.
  const pad = table.title ? "px-3 py-2.5" : "py-1";
  const cell = (index: number) => `${table.numeric.includes(index) ? num : ""} ${table.bold?.includes(index) ? "font-bold" : ""}`;
  return (
    <table className={`w-full border-collapse ${table.widths ? "table-fixed" : ""} ${table.dense ? "text-[7.5px] [&_th]:text-[6.5px] [&_th]:break-words [&_td]:break-words" : ""}`}>
      {table.title ? <caption className="pb-2 text-left text-[12px] font-bold">{table.title}</caption> : null}
      {table.widths ? (
        <colgroup>
          {table.widths.map((width, index) => (
            <col key={index} style={{ width: `${width}%` }} />
          ))}
        </colgroup>
      ) : null}
      <thead>
        <tr>
          {table.head.map((label, index) => (
            <th key={index} className={`${th} ${table.title ? "px-3 py-2" : ""} ${cell(index)}`}>
              {label}
            </th>
          ))}
        </tr>
      </thead>
      <tbody>
        {table.rows.map((row, rowIndex) => {
          // Une première case étalée (`spans`) couvre les cases suivantes de sa ligne : elles ne sont pas écrites.
          const span = table.spans?.[rowIndex] ?? 1;
          return (
            <tr key={rowIndex} className={`${table.boldRows?.includes(rowIndex) ? "font-bold" : ""} ${table.shadedRows?.includes(rowIndex) ? "bg-[#dce3ff]" : ""}`}>
              {row.map((value, index) =>
                index > 0 && index < span ? null : (
                  <td key={index} colSpan={index === 0 && span > 1 ? span : undefined} className={`${td} ${pad} ${cell(index)}`}>
                    {value}
                  </td>
                ),
              )}
            </tr>
          );
        })}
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
        // Des tableaux qui ont un titre (le catalogue) se suivent, chacun sur toute la largeur ; ceux du Bilan (sans titre) :
        // le premier en grand, les suivants côte à côte.
        const stacked = block.tables.some((table) => table.title);
        const first = stacked ? undefined : block.tables[0];
        const others = stacked ? block.tables : block.tables.slice(1);
        return (
          <section key={block.title} data-flow={stacked ? "" : undefined} className={stacked ? "space-y-3 pt-4" : "space-y-1.5"}>
            <h2 className="border-b-2 border-black pb-0.5 text-[13px] font-extrabold">{block.title}</h2>
            {block.empty ? (
              <p>{block.empty}</p>
            ) : (
              <>
                {first ? <Table table={first} /> : null}
                {stacked ? others.map((table, index) => (
                  <div key={index} className="pb-10">
                    <Table table={table} />
                  </div>
                )) : null}
                {block.notes.map((note) => (
                  <p key={note} className="text-neutral-700">
                    {note}
                  </p>
                ))}
                {!stacked && others.length > 0 ? (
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
