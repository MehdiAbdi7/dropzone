// Ce qui ne change d'aucune configuration d'un PC (27/12) : son poids et ses prises, lus sous le modèle dans la Boutique.
// Source : les fiches des constructeurs, de mémoire, PAS revérifiées une par une : poids de la version la plus légère, à
// corriger dans le back-office si le magasin constate autre chose. Les noms trop vagues (« ExpertBook », « Zenbook »,
// « Surface Laptop 6 » en deux tailles) restent sans valeur. `fill:sheets` n'ajoute que ce qui manque à une fiche.
const WEIGHTS = `
250 G10=1,9|Aspire 17 A5=2,1|Aspire A515-58P=1,8|E510KA=1,6|Elite Dragonfly Chromebook=1,3|Elite Dragonfly G2=1,0
EliteBook 630 G11=1,3|EliteBook 640 G11=1,4|EliteBook 645 G11=1,4|EliteBook 830 G11=1,3|EliteBook 840 G10=1,4|EliteBook 840 G11=1,4
EliteBook 840 G7=1,3|EliteBook 840 G9=1,4|EliteBook 845 G10=1,4|EliteBook 845 G9=1,4|EliteBook 850 G8=1,7|EliteBook X Flip G1i 14=1,4
EliteBook x360 1040 G10=1,4|EliteBook x360 830 G10=1,3|ENVY 15-ep1xx=2,0|ExpertBook 14=1,3|ExpertBook 15=1,7|ExpertBook BM1403CDA=1,4
G15 5511=2,4|G5=1,9|Galaxy Book3=1,6|GF63 Thin=1,9|HP Elitebook 860 G11=1,7|IdeaPad Duet 5i=1,2|IdeaPad Gaming 3=2,3
Inspiron 14 7420 2-in-1=1,6|Latitude 3540=1,8|Latitude 5350 2-in-1=1,3|Latitude 5420=1,4|Latitude 5430=1,4|Latitude 5440=1,4
Latitude 5540=1,6|Latitude 7350=1,1|Latitude 7400=1,4|Latitude 7420=1,2|Latitude 7430=1,2|Latitude 7440=1,2|Legion 5 15ACH6H=2,4
Legion 5 15IRX10=1,9|Legion 5 Gen 7=2,4|LOQ 15AHP10=2,4|LOQ 15IAX9E=2,4|MacBook Air 13 pouces Intel (2018)=1,25
MacBook Air 13 pouces Intel (2020)=1,29|MacBook Air 13 pouces M1=1,29|MacBook Air 13 pouces M3=1,24|MacBook Air 13 pouces M4=1,24
MacBook Air 15 pouces M2=1,51|MacBook Air 15 pouces M3=1,51|MacBook Air 15 pouces M4=1,51|MacBook Pro 13 pouces Intel (2017)=1,37
MacBook Pro 13 pouces Intel (2020)=1,4|MacBook Pro 13 pouces M1=1,4|MacBook Pro 13 pouces M2=1,38|MacBook Pro 14 pouces M1 Pro=1,6
MacBook Pro 14 pouces M2 Pro=1,6|MacBook Pro 14 pouces M3=1,55|MacBook Pro 14 pouces M3 Pro=1,61|MacBook Pro 14 pouces M4=1,55
MacBook Pro 14 pouces M4 Pro=1,6|MacBook Pro 15 pouces Intel (2018)=1,83|MacBook Pro 16 pouces M1 Pro=2,1|MacBook Pro 16 pouces M2 Pro=2,15
MacBook Pro 16 pouces M3 Pro=2,14|MacBook Pro 16 pouces M4 Max=2,15|MacBook Pro 16 pouces M4 Pro=2,14|MagicBook 14=1,4|Modern 14=1,4
Nitro V 15=2,1|Nitro V 16=2,5|OMEN 15=2,3|OMEN 16=2,3|OmniBook X Flip 14=1,4|Pavilion Gaming 15=2,0|Pavilion x360=1,5|Precision 3490=1,4
Precision 3561=1,8|Precision 3571=1,8|Precision 3581=1,8|Precision 5560=1,8|Precision 5570=1,8|Precision 5680=1,9|Precision 5690=2,0
Precision 7560=2,5|Pro 13 Plus 2-in-1=1,2|Pro 13 Premium=1,1|Pro 14 Plus=1,4|Pro 16=1,9|Pro 16 Plus=1,8|Pro Max 16=2,4
ProBook 440 G10=1,4|ProBook 450 G10=1,8|ProBook 450 G9=1,7|ProBook 455 G10=1,8|ROG G17=2,5|ROG Strix G15 G513RW=2,3|ROG Strix G16=2,5
ROG Strix GL503V=2,3|ROG Strix SCAR 15 G533QS=2,3|ROG Zephyrus G14=1,65|Surface Laptop 4=1,27|Surface Laptop 5=1,27|Surface Laptop 7=1,34
Surface Laptop for Business 7=1,34|Surface Pro 11 for Business=0,9|Surface Pro 12 pouces=0,69|Surface Pro 6=0,77|Surface Pro 7+=0,77
Surface Pro 8=0,89|Surface Pro 9 5G=0,88|Swift SF514-56T=1,2|Tecra A40=1,5|ThinkBook 15=1,7|ThinkPad E14 Gen 4=1,6|ThinkPad E16 Gen 3=1,8
ThinkPad L13 2-in-1=1,4|ThinkPad L13 Yoga Gen 4=1,4|ThinkPad P15 Gen 1=2,7|ThinkPad P17 Gen 1=3,5|ThinkPad T14 Gen 2=1,5
ThinkPad T14 Gen 3=1,4|ThinkPad T14 Gen 4=1,4|ThinkPad T14 Gen 5=1,4|ThinkPad T14s Gen 3=1,2|ThinkPad T14s Gen 5=1,24
ThinkPad T14s Gen 6=1,24|ThinkPad T15g Gen 2=2,9|ThinkPad X1 Carbon Gen 10=1,12|ThinkPad X1 Carbon Gen 11=1,12
ThinkPad X1 Carbon Gen 12=1,09|ThinkPad X1 Carbon Gen 9=1,13|ThinkPad X1 Yoga Gen 6=1,4|ThinkPad X13 Gen 4=1,1|TUF Gaming F15=2,2
TUF Gaming F17=2,6|Victus 15=2,3|Victus 16=2,4|Vivobook 14=1,6|Vivobook 15=1,7|Vivobook OLED=1,7|XPS 13=1,2|XPS 13 9310=1,2
XPS 15=1,86|XPS 15 9500=1,8|XPS 15 9510=1,8|Yoga Slim 7 Pro OLED=1,4|Yoga Slim 7x=1,28|ZBook Firefly 14 G9=1,45|ZBook Fury 15 G7=2,35
ZBook Fury 15 G8=2,35|ZBook Power G10=2,0|ZBook Power G7=1,8|ZBook Power G8=1,8|ZBook X G1i 16=2,0|ZenBook 14 OLED=1,39
Zenbook 15 OLED=1,5
`;

// Les prises des modèles qui n'en avaient pas : les noms séparés par « | » ont les mêmes.
const JACK = "prise casque/micro";
const AIR_OLD = `2 Thunderbolt, ${JACK}`;
const PORTS: [string, string][] = [
  ["MacBook Air 13 pouces Intel (2018)|MacBook Air 13 pouces Intel (2020)|MacBook Air 13 pouces M1|MacBook Pro 13 pouces M1|MacBook Pro 13 pouces M2", AIR_OLD],
  ["MacBook Pro 13 pouces Intel (2017)|MacBook Pro 13 pouces Intel (2020)", `Thunderbolt 3 (2 ou 4 selon la version), ${JACK}`],
  ["MacBook Pro 15 pouces Intel (2018)", `4 Thunderbolt 3, ${JACK}`],
  ["MacBook Air 13 pouces M2|MacBook Air 13 pouces M3|MacBook Air 13 pouces M4|MacBook Air 15 pouces M2|MacBook Air 15 pouces M3|MacBook Air 15 pouces M4", `2 Thunderbolt, MagSafe, ${JACK}`],
  ["MacBook Pro 14 pouces M1 Pro|MacBook Pro 14 pouces M2 Pro|MacBook Pro 14 pouces M4 Pro|MacBook Pro 14 pouces M4|MacBook Pro 16 pouces M1 Pro|MacBook Pro 16 pouces M2 Pro|MacBook Pro 16 pouces M3 Pro|MacBook Pro 16 pouces M4 Max|MacBook Pro 16 pouces M4 Pro", `3 Thunderbolt, HDMI, MagSafe, lecteur SD, ${JACK}`],
  ["MacBook Pro 14 pouces M3", `2 Thunderbolt, HDMI, MagSafe, lecteur SD, ${JACK}`],
  ["Surface Pro 6", `USB-A, Mini DisplayPort, lecteur microSD, ${JACK}`],
  ["Surface Pro 7+", `USB-C, USB-A, lecteur microSD, ${JACK}`],
  ["Surface Pro 8|Surface Pro 9 5G|Surface Pro 11 for Business", "2 USB-C, Surface Connect"],
  ["Surface Pro 12 pouces", "2 USB-C"],
  ["Latitude 3540|Latitude 5420|Latitude 5430|Latitude 5440|Latitude 5540", `USB-C, USB-A, HDMI, Ethernet, ${JACK}`],
  ["Latitude 5350 2-in-1|Latitude 7350|Latitude 7420|Latitude 7430|Latitude 7440", `2 USB-C Thunderbolt, USB-A, HDMI, ${JACK}`],
  ["Latitude 7400", `2 USB-C Thunderbolt, 2 USB-A, HDMI, ${JACK}`],
  ["Precision 3490|Precision 3561|Precision 3571|Precision 3581|Precision 7560", `USB-C Thunderbolt, USB-A, HDMI, Ethernet, ${JACK}`],
  ["Precision 5560|Precision 5570", `3 USB-C, lecteur SD, ${JACK}`],
  ["Precision 5680|Precision 5690", `3 USB-C, HDMI, lecteur microSD, ${JACK}`],
  ["XPS 13", "2 USB-C Thunderbolt"],
  ["XPS 13 9310", `2 USB-C Thunderbolt, lecteur microSD, ${JACK}`],
  ["XPS 15|XPS 15 9500|XPS 15 9510", `3 USB-C, lecteur SD, ${JACK}`],
  ["Pro 13 Premium|Pro 13 Plus 2-in-1|Pro 14 Plus|Pro 16|Pro 16 Plus|Pro Max 16", `USB-C Thunderbolt, USB-A, HDMI, ${JACK}`],
  ["G5", `USB-C, USB-A, HDMI, Ethernet, ${JACK}`],
  ["HP Elitebook 860 G11", `2 USB-C Thunderbolt, 2 USB-A, HDMI, ${JACK}`],
];

const sheets = new Map<string, Record<string, string>>();
for (const [name, kilos] of WEIGHTS.trim().split(/[|\n]/).map((one) => one.split("="))) {
  sheets.set(name, { Poids: `${kilos} kg` });
}
for (const [names, ports] of PORTS) {
  for (const name of names.split("|")) {
    sheets.set(name, { ...sheets.get(name), Ports: ports });
  }
}
export const FIXED = [...sheets].map(([name, specs]) => ({ name, specs }));
