import BrandName from "@/components/ui/BrandName";

// La marque d'un nouveau modèle (27/12) se choisit : tapée à la main, « Aple » aurait fait une marque à part, sans lien avec
// les autres. « + Nouvelle marque » reste là pour celle qu'on n'a pas encore ; l'API reprend l'orthographe connue.
export default function BrandField({
  brands,
  value,
  typing,
  onChange,
}: {
  brands: string[];
  value: string;
  // On écrit une marque nouvelle.
  typing: boolean;
  onChange: (brand: string, typing: boolean) => void;
}) {
  return (
    <div className="space-y-2">
      <span className="label mb-0">Marque</span>
      <div role="group" aria-label="Marque du nouveau modèle" className="flex flex-wrap gap-2">
        {brands.map((name) => (
          <button key={name} type="button" className="chip" aria-pressed={!typing && value === name} onClick={() => onChange(name, false)}>
            <BrandName name={name} />
          </button>
        ))}
        <button type="button" className="chip add-new" aria-pressed={typing} onClick={() => onChange("", true)}>
          + Nouvelle marque
        </button>
      </div>
      {typing ? <input autoFocus aria-label="Nom de la nouvelle marque" className="input" maxLength={40} value={value} onChange={(event) => onChange(event.target.value, true)} /> : null}
    </div>
  );
}
