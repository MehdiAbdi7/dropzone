// Le lien qui lance un appel depuis un numéro écrit pour être lu : « 07 95 13 19 17 » devient « tel:0795131917 ».
// Les espaces, points et tirets sont retirés ; un « +213 » reste tel quel (le « + » compte pour un appel international).
export function telHref(number: string): string {
  return `tel:${number.replace(/[\s.\-()]/g, "")}`;
}
