import type { ReactNode } from "react";
import type { Accent } from "@/features/admin/export/excelTheme";
import { Paper, PaperBanner } from "@/features/admin/export/Paper";
import { formatPrice } from "@/lib/format";
import { paperTable, type PaperText } from "./salesPaper";
import type { SalesDocument, SalesPage, Share } from "./salesTables";

const toneClass = ({ tone, loss }: PaperText) => (tone === "gain" ? `font-bold ${loss ? "paper-loss" : "paper-gain"}` : tone === "strong" ? "font-bold" : "");

// Une partie du document, sur sa propre feuille : le bandeau du logo, puis son contenu.
function Part({ accent, title, sub, children }: { accent: Accent; title: string; sub: string; children: ReactNode }) {
  return (
    <section className="paper-part" data-accent={accent}>
      <PaperBanner title={title}>
        <p>{sub}</p>
      </PaperBanner>
      {children}
    </section>
  );
}

const Notes = ({ notes }: { notes: string[] }) => notes.map((note) => <p key={note} className="paper-note">{note}</p>);

function Shares({ title, rows, total }: { title: string; rows: Share[]; total: number }) {
  if (rows.length === 0) return null;
  const profit = rows.some((row) => row.profit !== null);
  return (
    <div className="paper-shares">
      <h3>{title}</h3>
      <table>
        <thead>
          <tr>
            <th>Nom</th>
            <th className="text-right">Qté</th>
            <th className="text-right">Total</th>
            {profit ? <th className="text-right">Bénéfice</th> : null}
            <th className="text-right">Part</th>
          </tr>
        </thead>
        <tbody>
          {rows.map((row) => (
            <tr key={row.label}>
              <td className="font-bold">{row.label}</td>
              <td className="paper-number">{row.units}</td>
              <td className="paper-number font-bold">{formatPrice(row.revenue)}</td>
              {profit ? <td className={`paper-number font-bold ${(row.profit ?? 0) < 0 ? "paper-loss" : "paper-gain"}`}>{formatPrice(row.profit ?? 0)}</td> : null}
              <td className="paper-number">{total > 0 ? `${Math.round((row.revenue / total) * 100)} %` : ""}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

function Lines({ page }: { page: SalesPage }) {
  const { columns, rows, total } = paperTable(page);
  return (
    <table className="paper-table">
      <colgroup>
        {columns.map(({ head, width }) => (
          <col key={head} style={{ width: `${width}%` }} />
        ))}
      </colgroup>
      <thead>
        <tr>
          {columns.map(({ head, end }) => (
            <th key={head} className={end ? "text-right" : ""}>
              {head}
            </th>
          ))}
        </tr>
      </thead>
      {/* Un <tbody> par vente : la ligne et sa fiche ne se séparent jamais entre deux feuilles. */}
      {rows.map((row, index) => (
        <tbody key={index}>
          <tr>
            {row.cells.map((cell, place) => (
              <td key={columns[place].head} className={columns[place].end ? "paper-number" : ""}>
                {cell.map((line, at) => (
                  <span key={at} className={`block ${toneClass(line)}`}>
                    {line.text}
                  </span>
                ))}
              </td>
            ))}
          </tr>
          {row.details.length > 0 ? (
            <tr>
              <td colSpan={columns.length} className="paper-details">
                {row.details.map(({ label, text, alert }) => (
                  <span key={label} data-alert={alert || undefined}>
                    <b>{label}</b> {text}
                  </span>
                ))}
              </td>
            </tr>
          ) : null}
        </tbody>
      ))}
      {total ? (
        <tbody>
          <tr className="paper-total">
            {total.map((text, index) => (
              <td key={columns[index].head} className={columns[index].end ? "paper-number" : ""}>
                {text}
              </td>
            ))}
          </tr>
        </tbody>
      ) : null}
    </table>
  );
}

// Les ventes sur feuilles A4 (25/12) : le bilan, puis les occasions, les neufs, les réparations et les fiches techniques, chacun
// sur sa feuille. À poser dans `PrintCopy`. Le dessin : styles/paper.css.
export default function SalesPrintSheet({ sales }: { sales: SalesDocument }) {
  const { overview } = sales;
  const cards: [string, string][] = [
    ["Ventes", String(overview.sales)],
    ["Articles vendus", String(overview.units)],
    ["Chiffre d'affaires", formatPrice(overview.revenue)],
    ...(overview.profit === null ? [] : [["Bénéfice", formatPrice(overview.profit)] as [string, string]]),
  ];
  return (
    <Paper>
      <Part accent="new" title={`Bilan des ventes · ${sales.period}`} sub={sales.choices}>
        <dl className="paper-cards">
          {cards.map(([label, value]) => (
            <div key={label}>
              <dt>{label}</dt>
              <dd>{value}</dd>
            </div>
          ))}
        </dl>
        <div className="paper-columns">
          <div>
            <Shares title="Ce qu'on a vendu" rows={overview.kinds} total={overview.revenue} />
            <Shares title="Où on a vendu" rows={overview.channels} total={overview.revenue} />
          </div>
          <Shares title="Les meilleures ventes" rows={overview.best} total={overview.revenue} />
        </div>
        <Notes notes={overview.notes} />
      </Part>
      {sales.pages.map((page) => (
        <Part key={page.name} accent={page.accent} title={`${page.name} · ${sales.period}`} sub={`${page.headline} · ${sales.choices}`}>
          <Lines page={page} />
          <Notes notes={page.notes} />
        </Part>
      ))}
    </Paper>
  );
}
