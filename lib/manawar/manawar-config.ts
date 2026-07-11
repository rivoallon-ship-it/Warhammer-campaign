import type { ManawarClass, ManawarTerritoryType } from "@/types/manawar";

// Configuration des cartes Manawar par nombre de joueurs.
// Valeurs issues de docs/MANAWAR_MODE_SPEC.md (section 4.2), a equilibrer en test.
export const MANAWAR_MAP_CONFIGS = {
  2: {
    width: 8,
    height: 6,
    template: "mw_v1_2p",
    rifts: 3,
    neutralBanners: 6,
    relicsTotal: 24,
  },
  3: {
    width: 9,
    height: 7,
    template: "mw_v1_3p",
    rifts: 4,
    neutralBanners: 8,
    relicsTotal: 28,
  },
  4: {
    width: 10,
    height: 8,
    template: "mw_v1_4p",
    rifts: 5,
    neutralBanners: 10,
    relicsTotal: 32,
  },
  5: {
    width: 11,
    height: 9,
    template: "mw_v1_5p",
    rifts: 6,
    neutralBanners: 12,
    relicsTotal: 36,
  },
  6: {
    width: 12,
    height: 10,
    template: "mw_v1_6p",
    rifts: 7,
    neutralBanners: 15,
    relicsTotal: 40,
  },
} as const;

export type ManawarPlayerCount = keyof typeof MANAWAR_MAP_CONFIGS;

export function isManawarPlayerCount(
  value: number,
): value is ManawarPlayerCount {
  return value >= 2 && value <= 6 && Number.isInteger(value);
}

export function getManawarMapConfig(playerCount: ManawarPlayerCount) {
  return MANAWAR_MAP_CONFIGS[playerCount];
}

export function isManawarTemplate(template: string) {
  return template.startsWith("mw_");
}

// Part des adjacences hexagonales supprimees a la generation
// (montagnes, forets impenetrables), en conservant un graphe connexe.
export const MANAWAR_EDGE_PRUNE_RATIO = 0.3;

// Dotation de depart d'une cite franche (spec section 4.4).
export const FREE_CITY_SETUP = {
  ateliers: 30,
  garnisons: 1,
  habitants: 50,
  habitantsMax: 100,
  milices: 1,
  ressources: 30,
  gisement: 2,
  banners: 5,
} as const;

// Gabarits des provinces neutres (spec section 4.4). Les parts sont
// appliquees sur les provinces qui ne sont ni cites franches ni failles.
export const PROVINCE_TEMPLATES = {
  mw_wilds: {
    share: 0.6,
    habitants: [2, 15],
    gisement: [0, 3],
    ateliers: [0, 0],
  },
  mw_town: {
    share: 0.3,
    habitants: [15, 40],
    gisement: [1, 4],
    ateliers: [0, 3],
  },
  mw_ruined_city: {
    share: 0.1,
    habitants: [10, 30],
    gisement: [2, 5],
    ateliers: [3, 8],
  },
} as const satisfies Partial<
  Record<
    ManawarTerritoryType,
    {
      share: number;
      habitants: readonly [number, number];
      gisement: readonly [number, number];
      ateliers: readonly [number, number];
    }
  >
>;

export type ManawarProvinceTemplateType = keyof typeof PROVINCE_TEMPLATES;

export const MANAWAR_CLASSES: {
  value: ManawarClass;
  label: string;
  description: string;
}[] = [
  {
    value: "roi",
    label: "Roi",
    description: "Bâtir et conquérir : provinces, ateliers et gisements.",
  },
  {
    value: "seigneur_brigand",
    label: "Seigneur brigand",
    description: "Piller les provinces et détrousser les bannières.",
  },
  {
    value: "conservateur",
    label: "Conservateur",
    description: "Rassembler les reliques de l'ancien royaume.",
  },
  {
    value: "grand_pretre",
    label: "Grand Prêtre",
    description: "Convertir les habitants et mener la Croisade.",
  },
  {
    value: "necromancien",
    label: "Nécromancien",
    description: "Éteindre la vie et relever des légions de morts-vivants.",
  },
  {
    value: "grand_cartographe",
    label: "Grand Cartographe",
    description: "Explorer chaque recoin et mettre les terres en valeur.",
  },
  {
    value: "maitre_de_guilde",
    label: "Maître de guilde",
    description: "Faire circuler les ressources et prélever sa dîme.",
  },
];

export function isManawarClass(value: string): value is ManawarClass {
  return MANAWAR_CLASSES.some((option) => option.value === value);
}

export function getManawarClassLabel(value: string | null | undefined) {
  return (
    MANAWAR_CLASSES.find((option) => option.value === value)?.label ??
    "Classe à choisir"
  );
}

export const FINAL_TURN_WISH_MIN = 10;
export const FINAL_TURN_WISH_MAX = 30;
export const FINAL_TURN_WISH_DEFAULT = 20;

type RelicGender = "m" | "f";

// 13 noms de reliques (spec section 5.4).
export const RELIC_BASE_NAMES: {
  name: string;
  gender: RelicGender;
  elision: boolean;
}[] = [
  { name: "couronne", gender: "f", elision: false },
  { name: "épée", gender: "f", elision: true },
  { name: "croix", gender: "f", elision: false },
  { name: "statue", gender: "f", elision: false },
  { name: "crâne", gender: "m", elision: false },
  { name: "carte", gender: "f", elision: false },
  { name: "monnaie", gender: "f", elision: false },
  { name: "calice", gender: "m", elision: false },
  { name: "heaume", gender: "m", elision: false },
  { name: "anneau", gender: "m", elision: true },
  { name: "sceptre", gender: "m", elision: false },
  { name: "harpe", gender: "f", elision: false },
  { name: "miroir", gender: "m", elision: false },
];

// 14 adjectifs de reliques (spec section 5.4), accordes en genre.
export const RELIC_ADJECTIVES: { m: string; f: string }[] = [
  { m: "royal", f: "royale" },
  { m: "brillant", f: "brillante" },
  { m: "sacré", f: "sacrée" },
  { m: "ancien", f: "ancienne" },
  { m: "noir", f: "noire" },
  { m: "perdu", f: "perdue" },
  { m: "doré", f: "dorée" },
  { m: "maudit", f: "maudite" },
  { m: "brisé", f: "brisée" },
  { m: "pâle", f: "pâle" },
  { m: "éternel", f: "éternelle" },
  { m: "oublié", f: "oubliée" },
  { m: "sanglant", f: "sanglante" },
  { m: "hurlant", f: "hurlante" },
];

// Relique la plus recherchee par classe (spec section 5.4).
export const CLASS_MOST_WANTED_RELICS: Record<
  ManawarClass,
  { baseName: string; adjective: string }
> = {
  roi: { baseName: "couronne", adjective: "royal" },
  seigneur_brigand: { baseName: "épée", adjective: "brillant" },
  grand_pretre: { baseName: "croix", adjective: "sacré" },
  conservateur: { baseName: "statue", adjective: "ancien" },
  necromancien: { baseName: "crâne", adjective: "noir" },
  grand_cartographe: { baseName: "carte", adjective: "perdu" },
  maitre_de_guilde: { baseName: "monnaie", adjective: "doré" },
};

export const GRIMOIRE_COUNT = 9;

export function buildRelicDisplayName(baseName: string, adjective: string) {
  const base = RELIC_BASE_NAMES.find((entry) => entry.name === baseName);
  const adjectivePair = RELIC_ADJECTIVES.find(
    (entry) => entry.m === adjective || entry.f === adjective,
  );

  if (!base || !adjectivePair) {
    return `${baseName} ${adjective}`.trim();
  }

  const agreedAdjective =
    base.gender === "f" ? adjectivePair.f : adjectivePair.m;
  const article = base.elision ? "L'" : base.gender === "f" ? "La " : "Le ";

  return `${article}${base.name} ${agreedAdjective}`;
}
