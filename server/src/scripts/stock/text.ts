// Un texte de la liste sans accent, sans majuscule et sans apostrophe courbe, pour comparer ce que le magasin écrit.
export const plain = (text: string) =>
  text
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[’`]/g, "'")
    .replace(/\s+/g, " ")
    .trim()
    .toLowerCase();
