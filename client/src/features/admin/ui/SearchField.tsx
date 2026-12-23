import { SearchIcon } from "@/components/ui/icons";

// Le champ de recherche des listes (23/12) : écrit une seule fois, donc à la même place et à la même taille partout.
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
  return (
    <label className="admin-search tools-search">
      <span className="sr-only">{label}</span>
      <SearchIcon size={18} />
      <input
        className="input"
        type="search"
        autoComplete="off"
        maxLength={60}
        placeholder={placeholder}
        value={value}
        onChange={(event) => onChange(event.target.value)}
      />
    </label>
  );
}
