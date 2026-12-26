// Le plus grand zoom « de qualité optique » d'un iPhone (26/12, demande de Mehdi : du 14 au 18, on ne lisait que « 48 Mpx » alors que
// la caméra change). Un seul chiffre : la liste des paliers ne se comprenait pas. Le Catalogue ne le dit pas. Sans zoom, ou sur un
// autre téléphone, rien. Sans React.
const ZOOMS: [zoom: string, models: string[]][] = [
  ["2", ["8 Plus", "X", "XS", "XS Max", "11 Pro", "11 Pro Max", "12 Pro", "15", "15 Plus", "16", "16 Plus", "16e", "17", "17e", "Air"]],
  ["2,5", ["12 Pro Max"]],
  ["3", ["13 Pro", "13 Pro Max", "14 Pro", "14 Pro Max", "15 Pro"]],
  ["5", ["15 Pro Max", "16 Pro", "16 Pro Max"]],
  ["8", ["17 Pro", "17 Pro Max", "18 Pro", "18 Pro Max"]],
];

export const cameraZoom = (name: string): string | undefined => {
  const zoom = ZOOMS.find(([, models]) => models.some((model) => name === `iPhone ${model}`))?.[0];
  return zoom && `Zoom ×${zoom}`;
};
