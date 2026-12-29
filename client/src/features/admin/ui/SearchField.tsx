import { useRef } from "react";
import { CloseIcon, SearchIcon } from "@/components/ui/icons";

// Le champ de recherche des listes (23/12) : écrit une seule fois, donc à la même place et à la même taille partout.
// La croix (29/12, demande de Mehdi) : le navigateur d'un téléphone n'en montre pas toujours une. La nôtre efface tout, et celle du
// navigateur est cachée pour qu'un ordinateur n'en ait pas deux.
export default function SearchField({
  label,
  placeholder,
  value,
  onChange,
}: {
  // Lu par les lecteurs d'écran : « Chercher une réparation ».
  label: string;
  placeholder: string;
  value: string;
  onChange: (value: string) => void;
}) {
  const inputRef = useRef<HTMLInputElement>(null);
  return (
    <div className="admin-search tools-search">
      <SearchIcon size={18} />
      <input
        ref={inputRef}
        className="input [&::-webkit-search-cancel-button]:appearance-none"
        type="search"
        aria-label={label}
        autoComplete="off"
        maxLength={60}
        placeholder={placeholder}
        value={value}
        onChange={(event) => onChange(event.target.value)}
      />
      {value ? (
        <button
          type="button"
          className="admin-search-clear"
          aria-label="Effacer la recherche"
          onClick={() => {
            onChange("");
            // Le clavier reste ouvert : on retape tout de suite.
            inputRef.current?.focus();
          }}
        >
          <CloseIcon size={16} />
        </button>
      ) : null}
    </div>
  );
}
