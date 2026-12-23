// Une couleur par sens, la même dans tout le back-office (23/12) :
// rouge = au magasin d'agir ; ambre = on attend quelqu'un d'autre (le client, le livreur) ; bleu = ça avance ;
// vert = c'est fini ; gris = sorti du circuit (annulé, expiré).
export type Tone = "red" | "amber" | "blue" | "green" | "muted";
