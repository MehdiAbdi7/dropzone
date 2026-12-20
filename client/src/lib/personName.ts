// Un nom de personne en deux champs, prénom et nom (21/12), alors que la base garde un seul « nom complet » (`fullName`) :
// pas de migration, le client et le magasin l'écrivent « Prénom Nom ». Le premier mot est le prénom, le reste le nom
// (« Amine Ben Ali » donne prénom « Amine », nom « Ben Ali »).
export type NameParts = { firstName: string; lastName: string };

const squash = (text: string) => text.trim().replace(/\s+/g, " ");

export function joinName({ firstName, lastName }: NameParts): string {
  return squash(`${firstName} ${lastName}`);
}

export function splitName(fullName: string): NameParts {
  const name = squash(fullName);
  const space = name.indexOf(" ");
  return space === -1 ? { firstName: name, lastName: "" } : { firstName: name.slice(0, space), lastName: name.slice(space + 1) };
}
