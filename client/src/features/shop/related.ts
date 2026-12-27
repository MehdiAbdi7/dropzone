import type { FoundDevice } from "./deviceSearch";
import { pickedUsages } from "./usage";

// Les appareils proposés sous une fiche (27/12, demande de Mehdi : « des produits adaptés »), sans React. Ceux de la même série
// d'abord, puis les plus proches de celui qu'on regarde : même usage, même gamme, même marque, prix voisin. Seulement ce qui est
// en stock.

const price = (device: FoundDevice) => Math.min(...device.offers.map((offer) => offer.price));
const usages = (device: FoundDevice) => device.offers.flatMap((offer) => pickedUsages(offer.usage));

// Plus le nombre est petit, plus l'appareil est proche.
function distance(device: FoundDevice, seen: FoundDevice): number {
  const mine = usages(seen);
  const theirs = usages(device);
  const sameUsage = theirs.some((one) => mine.some((other) => other.label === one.label));
  const sameTier = theirs.some((one) => mine.some((other) => other.label === one.label && other.tier === one.tier));
  const gap = Math.abs(price(device) - price(seen)) / price(seen);
  return (sameUsage ? 0 : 0.6) + (sameTier ? 0 : 0.3) + (device.brand === seen.brand ? 0 : 0.1) + gap;
}

const inSeries = (device: FoundDevice, seen: FoundDevice) => device.series !== null && device.series === seen.series && device.brand === seen.brand;

// `sameSeries` : tout ce qui est proposé vient de la série, le titre peut la nommer.
export function relatedDevices(devices: FoundDevice[], slug: string, count = 9): { devices: FoundDevice[]; sameSeries: boolean } {
  const seen = devices.find((device) => device.slug === slug);
  const others = devices.filter((device) => device.slug !== slug && device.offers.length > 0);
  // La fiche d'un appareil épuisé n'a pas de prix à comparer : sa série seulement, puis rien à deviner.
  const rank = (device: FoundDevice) => (seen && seen.offers.length > 0 ? distance(device, seen) : 0);
  const series = seen ? others.filter((device) => inSeries(device, seen)) : [];
  const rest = others.filter((device) => !series.includes(device)).sort((a, b) => rank(a) - rank(b));
  const picked = [...series, ...rest].slice(0, count);
  return { devices: picked, sameSeries: picked.length > 0 && picked.every((device) => series.includes(device)) };
}
