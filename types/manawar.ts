export type GameMode = "warhammer" | "manawar";

export type ManawarClass =
  | "roi"
  | "seigneur_brigand"
  | "conservateur"
  | "grand_pretre"
  | "necromancien"
  | "grand_cartographe"
  | "maitre_de_guilde";

export type ManawarTerritoryType =
  | "mw_free_city"
  | "mw_town"
  | "mw_wilds"
  | "mw_ruined_city"
  | "mw_rift";

export type ManawarRelicSpecialType =
  | "grimoire"
  | "diamant"
  | "gemme"
  | "innommable";

export type ManawarBannerSnapshot = {
  number: number;
  ownerPlayerId: string | null;
  soldats: number;
  caravanes: number;
};

export type ManawarRelicSnapshot = {
  number: number;
  name: string;
};

// Etat d'une province tel qu'un joueur l'a observee pour la derniere fois.
// C'est le contrat entre les snapshots jsonb de mw_knowledge (ecrits par les
// fonctions SQL) et l'affichage de la carte.
export type ManawarProvinceSnapshot = {
  code: string;
  name: string;
  type: ManawarTerritoryType;
  positionX: number;
  positionY: number;
  ownerPlayerId: string | null;
  possessionTours: number;
  gisement: number;
  ressources: number;
  habitants: number;
  habitantsMax: number;
  fideles: number;
  mortsVivants: number;
  ateliers: number;
  garnisons: number;
  milices: number;
  explorationCount: number;
  connections: string[];
  banners: ManawarBannerSnapshot[];
  relics: ManawarRelicSnapshot[];
};

export type ManawarKnownProvince = {
  territoryId: string;
  territoryCode: string;
  lastSeenTurn: number;
  snapshot: ManawarProvinceSnapshot;
};
