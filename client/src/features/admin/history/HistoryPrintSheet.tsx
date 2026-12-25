import { Paper, PaperBanner } from "@/features/admin/export/Paper";
import type { Sheet, SheetTable } from "./historySheet";


// Un tableau du modèle (historySheet.ts) : les colonnes de chiffres à droite, la ligne de total en gras. `whitespace-pre-line`
// : une cellule à deux lignes (« n° 3 - 05/12 » puis « suivi 1042 ») passe à la ligne au « \n ».
function Table({ table }: { table: SheetTable }) {
  const cell = (index: number) => `${table.numeric.includes(index) ? "paper-number" : ""} ${table.bold?.includes(index) ? "font-bold" : ""}`;
  return (
    <table className={`paper-grid ${table.widths ? "table-fixed" : ""} ${table.dense ? "paper-dense" : ""}`}>
      {table.title ? <caption>{table.title}</caption> : null}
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
            <th key={index} className={cell(index)}>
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
            <tr key={rowIndex} className={table.totalRows?.includes(rowIndex) ? "paper-total" : table.shadedRows?.includes(rowIndex) ? "paper-band" : table.boldRows?.includes(rowIndex) ? "font-bold" : ""}>
              {row.map((value, index) =>
                index > 0 && index < span ? null : (
                  <td key={index} colSpan={index === 0 && span > 1 ? span : undefined} className={`${cell(index)} ${table.alertColumns?.includes(index) ? "paper-alert" : ""}`}>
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
          <tr className="paper-total">
            {table.foot.map((value, index) => (
              <td key={index} className={cell(index)}>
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
    <Paper>
      <PaperBanner title={sheet.title} aside={`Imprimé le ${sheet.printedAt}`}>
        <p>{sheet.subtitle}</p>
        {sheet.filters ? <p>Filtres : {sheet.filters}</p> : null}
      </PaperBanner>

      {sheet.notes.map((note) => (
        <p key={note} className="paper-note">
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
          <section key={block.title} data-accent={block.accent} className="paper-block">
            <h2 className="paper-title">{block.title}</h2>
            {block.empty ? (
              <p>{block.empty}</p>
            ) : (
              <>
                {first ? <Table table={first} /> : null}
                {stacked ? others.map((table, index) => (
                  <div key={index} data-accent={table.accent} className="pb-5">
                    <Table table={table} />
                  </div>
                )) : null}
                {block.notes.map((note) => (
                  <p key={note} className="paper-note">
                    {note}
                  </p>
                ))}
                {!stacked && others.length > 0 ? (
                  <div className="grid grid-cols-2 items-start gap-4 pt-1">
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
    </Paper>
  );
}
