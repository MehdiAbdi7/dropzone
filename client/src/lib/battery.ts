// La santé de la batterie en texte : exacte, ou « 86 à 94 % » pour un lot d'appareils identiques.
export const batteryText = (min: number, max?: number | null) => (max ? `${min} à ${max} %` : `${min} %`);
