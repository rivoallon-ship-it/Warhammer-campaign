import type { ManawarTerritoryType } from "@/types/manawar";

const FREE_CITY_NAMES = [
  "Aldemarch",
  "Bramevive",
  "Corvelande",
  "Drakenfort",
  "Ébremont",
  "Falconnier",
];

const TOWN_NAMES = [
  "Bourg-aux-Saules",
  "Clairval",
  "Ferchamp",
  "Granmoulin",
  "Hautpont",
  "Lorgeval",
  "Merlebourg",
  "Noirpuits",
  "Ombreval",
  "Pierrefeu",
  "Rougebarre",
  "Saulnoy",
  "Tornebride",
  "Valmeunier",
  "Vieux-Gué",
  "Aubemesnil",
  "Boissarde",
  "Charmelieu",
  "Dornebec",
  "Estregnac",
];

const WILDS_NAMES = [
  "Lande des Corbeaux",
  "Bois des Murmures",
  "Marais Blafard",
  "Combe aux Loups",
  "Plateau des Vents",
  "Friche d'Argile",
  "Tourbière Grise",
  "Coteaux Brûlés",
  "Vallon des Épines",
  "Steppe des Ossements",
  "Forêt de Bruyne",
  "Garrigue Pâle",
  "Halliers Sombres",
  "Prairie des Menhirs",
  "Ravin du Trépas",
  "Clairière aux Fées",
  "Causse des Orages",
  "Taillis Rouillé",
  "Fondrière Noire",
  "Crête du Bouc",
  "Val d'Absinthe",
  "Sente des Pendus",
  "Terres Écorchées",
  "Bocage Dormant",
  "Maquis des Cendres",
  "Défilé des Aigles",
  "Plaine des Chardons",
  "Butte aux Corneilles",
  "Gorge du Silence",
  "Chaume des Errants",
];

const RUINED_CITY_NAMES = [
  "Ruines d'Orvath",
  "Vestiges de Calderme",
  "Nécropole de Sarn",
  "Colonnades d'Ithel",
  "Remparts de Vorgane",
  "Arches de Mélisande",
  "Cryptes de Durnholde",
  "Palais effondré de Rhun",
  "Amphithéâtre de Vesse",
  "Citadelle morte d'Ankarie",
];

const RIFT_NAMES = [
  "Faille Hurlante",
  "Déchirure du Voile",
  "Gouffre d'Outremonde",
  "Brèche des Étoiles",
  "Abîme Chantant",
  "Œil de la Déchirure",
  "Puits des Échos",
];

const NAMES_BY_TYPE: Record<ManawarTerritoryType, string[]> = {
  mw_free_city: FREE_CITY_NAMES,
  mw_town: TOWN_NAMES,
  mw_wilds: WILDS_NAMES,
  mw_ruined_city: RUINED_CITY_NAMES,
  mw_rift: RIFT_NAMES,
};

const ROMAN_NUMERALS = [
  "II",
  "III",
  "IV",
  "V",
  "VI",
  "VII",
  "VIII",
  "IX",
  "X",
];

export function getProvinceName(type: ManawarTerritoryType, index: number) {
  const names = NAMES_BY_TYPE[type];
  const baseName = names[index % names.length];
  const cycle = Math.floor(index / names.length);

  if (cycle === 0) {
    return baseName;
  }

  const suffix = ROMAN_NUMERALS[cycle - 1] ?? `${cycle + 1}`;

  return `${baseName} ${suffix}`;
}
