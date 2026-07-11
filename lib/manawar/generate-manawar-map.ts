import type { SupabaseClient } from "@supabase/supabase-js";
import {
  generateHexAdjacencies,
  generateTerritoryCoordinates,
  sortByStableSeed,
  stableHash,
} from "@/lib/maps/map-utils";
import {
  CLASS_MOST_WANTED_RELICS,
  FREE_CITY_SETUP,
  GRIMOIRE_COUNT,
  MANAWAR_EDGE_PRUNE_RATIO,
  PROVINCE_TEMPLATES,
  RELIC_ADJECTIVES,
  RELIC_BASE_NAMES,
  buildRelicDisplayName,
  getManawarMapConfig,
  isManawarClass,
  isManawarPlayerCount,
  type ManawarProvinceTemplateType,
} from "@/lib/manawar/manawar-config";
import { getProvinceName } from "@/lib/manawar/province-names";
import type { Database } from "@/types/database";
import type { ManawarTerritoryType } from "@/types/manawar";

type CampaignRow = Database["public"]["Tables"]["campaigns"]["Row"];
type CampaignPlayerRow = Database["public"]["Tables"]["campaign_players"]["Row"];
type TerritoryInsert = Database["public"]["Tables"]["territories"]["Insert"];
type AdjacencyInsert =
  Database["public"]["Tables"]["territory_adjacencies"]["Insert"];

type ManawarMapGenerationData = {
  campaign: CampaignRow;
  activePlayers: CampaignPlayerRow[];
};

export type ManawarProvinceSeed = {
  territoryCode: string;
  gisement: number;
  ressources: number;
  habitants: number;
  habitantsMax: number;
  ateliers: number;
  garnisons: number;
  milices: number;
};

export type ManawarBannerSeed = {
  bannerNumber: number;
  territoryCode: string;
  ownerCampaignPlayerId: string | null;
};

export type ManawarRelicSeed = {
  relicNumber: number;
  name: string;
  baseName: string | null;
  adjective: string | null;
  specialType: "grimoire" | null;
  territoryCode: string;
};

export type GeneratedManawarRows = {
  territories: TerritoryInsert[];
  adjacencies: AdjacencyInsert[];
  provinces: ManawarProvinceSeed[];
  banners: ManawarBannerSeed[];
  relics: ManawarRelicSeed[];
  freeCityCodeByPlayerId: Map<string, string>;
};

export type GenerateManawarMapResult = {
  territoryCount: number;
  error: string | null;
};

type Edge = { a: string; b: string };

const GRIMOIRE_NUMERALS = [
  "I",
  "II",
  "III",
  "IV",
  "V",
  "VI",
  "VII",
  "VIII",
  "IX",
];

function edgeKey(edge: Edge) {
  return edge.a < edge.b ? `${edge.a}|${edge.b}` : `${edge.b}|${edge.a}`;
}

// Valeur pseudo-aleatoire deterministe dans [0, 1).
function rand01(seed: string) {
  return stableHash(seed) / 0x100000000;
}

function seededInt(seed: string, min: number, max: number) {
  return min + Math.floor(rand01(seed) * (max - min + 1));
}

function buildUniqueEdges(width: number, height: number): Edge[] {
  const seen = new Set<string>();
  const edges: Edge[] = [];

  for (const adjacency of generateHexAdjacencies(width, height)) {
    const edge = {
      a: adjacency.territoryCode,
      b: adjacency.adjacentTerritoryCode,
    };
    const key = edgeKey(edge);

    if (seen.has(key)) continue;

    seen.add(key);
    edges.push(edge);
  }

  return edges;
}

function buildNeighborMap(nodes: string[], edges: Edge[]) {
  const neighbors = new Map<string, Set<string>>(
    nodes.map((node) => [node, new Set<string>()]),
  );

  for (const edge of edges) {
    neighbors.get(edge.a)?.add(edge.b);
    neighbors.get(edge.b)?.add(edge.a);
  }

  return neighbors;
}

function isConnected(
  nodes: string[],
  neighbors: Map<string, Set<string>>,
  excludedNode?: string,
) {
  const remaining = excludedNode
    ? nodes.filter((node) => node !== excludedNode)
    : nodes;

  if (!remaining.length) return true;

  const visited = new Set<string>([remaining[0]]);
  const queue = [remaining[0]];

  for (let index = 0; index < queue.length; index += 1) {
    for (const neighbor of neighbors.get(queue[index]) ?? []) {
      if (neighbor === excludedNode || visited.has(neighbor)) continue;

      visited.add(neighbor);
      queue.push(neighbor);
    }
  }

  return visited.size === remaining.length;
}

// Supprime une part des adjacences (montagnes infranchissables) en gardant
// le graphe connexe et au moins une connexion par province.
function pruneEdges(nodes: string[], edges: Edge[], seed: string) {
  const targetRemovals = Math.floor(edges.length * MANAWAR_EDGE_PRUNE_RATIO);
  const orderedEdges = sortByStableSeed(edges, `${seed}:prune`, edgeKey);
  const keptEdges = new Map(edges.map((edge) => [edgeKey(edge), edge]));
  const neighbors = buildNeighborMap(nodes, edges);
  let removals = 0;

  for (const edge of orderedEdges) {
    if (removals >= targetRemovals) break;

    const degreeA = neighbors.get(edge.a)?.size ?? 0;
    const degreeB = neighbors.get(edge.b)?.size ?? 0;

    if (degreeA <= 1 || degreeB <= 1) continue;

    neighbors.get(edge.a)?.delete(edge.b);
    neighbors.get(edge.b)?.delete(edge.a);

    if (!isConnected(nodes, neighbors)) {
      neighbors.get(edge.a)?.add(edge.b);
      neighbors.get(edge.b)?.add(edge.a);
      continue;
    }

    keptEdges.delete(edgeKey(edge));
    removals += 1;
  }

  return { edges: [...keptEdges.values()], neighbors };
}

function getDistancesFrom(start: string, neighbors: Map<string, Set<string>>) {
  const distances = new Map<string, number>([[start, 0]]);
  const queue = [start];

  for (let index = 0; index < queue.length; index += 1) {
    const current = queue[index];
    const currentDistance = distances.get(current) ?? 0;

    for (const neighbor of neighbors.get(current) ?? []) {
      if (distances.has(neighbor)) continue;

      distances.set(neighbor, currentDistance + 1);
      queue.push(neighbor);
    }
  }

  return distances;
}

// Choisit les cites franches en maximisant les distances entre elles.
function pickFreeCities(
  nodes: string[],
  neighbors: Map<string, Set<string>>,
  count: number,
  seed: string,
) {
  const candidates = nodes.filter((node) => (neighbors.get(node)?.size ?? 0) >= 2);
  const distancesByNode = new Map(
    candidates.map((node) => [node, getDistancesFrom(node, neighbors)]),
  );

  function distance(a: string, b: string) {
    return distancesByNode.get(a)?.get(b) ?? -1;
  }

  let bestPair: [string, string] | null = null;
  let bestScore = -1;
  let bestTiebreak = -1;

  for (const a of candidates) {
    for (const b of candidates) {
      if (a >= b) continue;

      const pairDistance = distance(a, b);
      const tiebreak = stableHash(`${seed}:pair:${a}:${b}`);

      if (
        pairDistance > bestScore ||
        (pairDistance === bestScore && tiebreak > bestTiebreak)
      ) {
        bestPair = [a, b];
        bestScore = pairDistance;
        bestTiebreak = tiebreak;
      }
    }
  }

  if (!bestPair) return [];

  const chosen: string[] = count === 1 ? [bestPair[0]] : [...bestPair];

  while (chosen.length < count) {
    let bestCandidate: string | null = null;
    let bestMinDistance = -1;
    let bestAverage = -1;
    let bestHash = -1;

    for (const candidate of candidates) {
      if (chosen.includes(candidate)) continue;

      const distances = chosen.map((city) => distance(candidate, city));

      if (distances.some((value) => value < 0)) continue;

      const minDistance = Math.min(...distances);
      const average =
        distances.reduce((sum, value) => sum + value, 0) / distances.length;
      const hash = stableHash(`${seed}:city:${candidate}`);

      if (
        minDistance > bestMinDistance ||
        (minDistance === bestMinDistance && average > bestAverage) ||
        (minDistance === bestMinDistance &&
          average === bestAverage &&
          hash > bestHash)
      ) {
        bestCandidate = candidate;
        bestMinDistance = minDistance;
        bestAverage = average;
        bestHash = hash;
      }
    }

    if (!bestCandidate) break;

    chosen.push(bestCandidate);
  }

  return chosen;
}

// Choisit les failles : loin des cites franches et, si possible, sans couper
// le graphe en deux (une faille reste traversable mais dangereuse).
function pickRifts(
  nodes: string[],
  neighbors: Map<string, Set<string>>,
  freeCities: string[],
  count: number,
  seed: string,
) {
  const freeCityDistances = freeCities.map((city) =>
    getDistancesFrom(city, neighbors),
  );

  function minDistanceToFreeCity(node: string) {
    const distances = freeCityDistances
      .map((byNode) => byNode.get(node))
      .filter((value): value is number => value !== undefined);

    return distances.length ? Math.min(...distances) : 0;
  }

  const orderedCandidates = sortByStableSeed(
    nodes.filter((node) => !freeCities.includes(node)),
    `${seed}:rifts`,
    (node) => node,
  );
  const rifts: string[] = [];

  for (const minimumDistance of [3, 2, 1]) {
    for (const candidate of orderedCandidates) {
      if (rifts.length >= count) return rifts;
      if (rifts.includes(candidate)) continue;
      if (minDistanceToFreeCity(candidate) < minimumDistance) continue;
      if (minimumDistance > 1 && !isConnected(nodes, neighbors, candidate)) {
        continue;
      }

      rifts.push(candidate);
    }
  }

  return rifts;
}

function assignTemplateTypes(codes: string[], seed: string) {
  const shuffled = sortByStableSeed(codes, `${seed}:templates`, (code) => code);
  const ruinedCount = Math.max(
    1,
    Math.round(codes.length * PROVINCE_TEMPLATES.mw_ruined_city.share),
  );
  const townCount = Math.round(codes.length * PROVINCE_TEMPLATES.mw_town.share);
  const typeByCode = new Map<string, ManawarProvinceTemplateType>();

  shuffled.forEach((code, index) => {
    if (index < ruinedCount) {
      typeByCode.set(code, "mw_ruined_city");
      return;
    }

    if (index < ruinedCount + townCount) {
      typeByCode.set(code, "mw_town");
      return;
    }

    typeByCode.set(code, "mw_wilds");
  });

  return typeByCode;
}

function buildNeutralProvinceSeed(
  code: string,
  type: ManawarProvinceTemplateType,
  seed: string,
): ManawarProvinceSeed {
  const template = PROVINCE_TEMPLATES[type];
  const habitants = seededInt(
    `${seed}:habitants:${code}`,
    template.habitants[0],
    template.habitants[1],
  );

  return {
    territoryCode: code,
    gisement: seededInt(
      `${seed}:gisement:${code}`,
      template.gisement[0],
      template.gisement[1],
    ),
    ressources: seededInt(`${seed}:ressources:${code}`, 0, 8),
    habitants,
    habitantsMax: habitants + seededInt(`${seed}:habitants-max:${code}`, 5, 30),
    ateliers: seededInt(
      `${seed}:ateliers:${code}`,
      template.ateliers[0],
      template.ateliers[1],
    ),
    garnisons:
      type === "mw_ruined_city" ? seededInt(`${seed}:garnisons:${code}`, 0, 3) : 0,
    milices:
      type === "mw_ruined_city" ? seededInt(`${seed}:milices:${code}`, 0, 2) : 0,
  };
}

function buildRelicSeeds(
  campaign: CampaignRow,
  activePlayers: CampaignPlayerRow[],
  eligibleCodes: string[],
  relicsTotal: number,
) {
  const seed = campaign.id;
  const relics: ManawarRelicSeed[] = [];
  const placementCodes = sortByStableSeed(
    eligibleCodes,
    `${seed}:relic-places`,
    (code) => code,
  );

  function placementCode(index: number) {
    return placementCodes[index % placementCodes.length];
  }

  for (let index = 0; index < GRIMOIRE_COUNT; index += 1) {
    relics.push({
      relicNumber: relics.length + 1,
      name: `Grimoire de Manawar ${GRIMOIRE_NUMERALS[index]}`,
      baseName: null,
      adjective: null,
      specialType: "grimoire",
      territoryCode: placementCode(relics.length),
    });
  }

  const usedCombos = new Set<string>();
  const playedClasses = [
    ...new Set(
      activePlayers
        .map((player) => player.manawar_class)
        .filter((value): value is string => Boolean(value))
        .filter(isManawarClass),
    ),
  ].sort();

  for (const playedClass of playedClasses) {
    if (relics.length >= relicsTotal) break;

    const mostWanted = CLASS_MOST_WANTED_RELICS[playedClass];

    usedCombos.add(`${mostWanted.baseName}|${mostWanted.adjective}`);
    relics.push({
      relicNumber: relics.length + 1,
      name: buildRelicDisplayName(mostWanted.baseName, mostWanted.adjective),
      baseName: mostWanted.baseName,
      adjective: mostWanted.adjective,
      specialType: null,
      territoryCode: placementCode(relics.length),
    });
  }

  const allCombos = RELIC_BASE_NAMES.flatMap((base) =>
    RELIC_ADJECTIVES.map((adjective) => ({
      baseName: base.name,
      adjective: adjective.m,
    })),
  );
  const shuffledCombos = sortByStableSeed(
    allCombos,
    `${seed}:relic-combos`,
    (combo) => `${combo.baseName}|${combo.adjective}`,
  );

  for (const combo of shuffledCombos) {
    if (relics.length >= relicsTotal) break;

    const comboKey = `${combo.baseName}|${combo.adjective}`;

    if (usedCombos.has(comboKey)) continue;

    usedCombos.add(comboKey);
    relics.push({
      relicNumber: relics.length + 1,
      name: buildRelicDisplayName(combo.baseName, combo.adjective),
      baseName: combo.baseName,
      adjective: combo.adjective,
      specialType: null,
      territoryCode: placementCode(relics.length),
    });
  }

  return relics;
}

function validateManawarGenerationData({
  campaign,
  activePlayers,
}: ManawarMapGenerationData) {
  if (campaign.game_mode !== "manawar") {
    return "Cette campagne n'est pas une campagne Manawar.";
  }

  if (campaign.status !== "lobby") {
    return "La carte ne peut etre generee que depuis le lobby.";
  }

  if (!isManawarPlayerCount(campaign.player_count)) {
    return "Une campagne doit avoir entre 2 et 6 joueurs.";
  }

  const config = getManawarMapConfig(campaign.player_count);

  if (
    campaign.map_width !== config.width ||
    campaign.map_height !== config.height ||
    campaign.map_template !== config.template
  ) {
    return "La configuration de carte de cette campagne est incoherente.";
  }

  if (activePlayers.length !== campaign.player_count) {
    return "Le nombre de joueurs actifs ne correspond pas aux places prevues.";
  }

  return null;
}

export function generateManawarMapRows(
  data: ManawarMapGenerationData,
): { rows: GeneratedManawarRows | null; error: string | null } {
  const validationError = validateManawarGenerationData(data);

  if (validationError) {
    return { rows: null, error: validationError };
  }

  const { campaign, activePlayers } = data;

  if (!isManawarPlayerCount(campaign.player_count)) {
    return { rows: null, error: "Nombre de joueurs non supporte." };
  }

  const config = getManawarMapConfig(campaign.player_count);
  const seed = campaign.id;
  const coordinates = generateTerritoryCoordinates(
    campaign.map_width,
    campaign.map_height,
  );
  const codes = coordinates.map((coordinate) => coordinate.code);
  const fullEdges = buildUniqueEdges(campaign.map_width, campaign.map_height);
  const { edges, neighbors } = pruneEdges(codes, fullEdges, seed);
  const freeCities = pickFreeCities(
    codes,
    neighbors,
    campaign.player_count,
    seed,
  );

  if (freeCities.length !== campaign.player_count) {
    return { rows: null, error: "Impossible de placer les cités franches." };
  }

  const rifts = pickRifts(codes, neighbors, freeCities, config.rifts, seed);

  if (rifts.length !== config.rifts) {
    return { rows: null, error: "Impossible de placer les failles." };
  }

  const neutralCodes = codes.filter(
    (code) => !freeCities.includes(code) && !rifts.includes(code),
  );
  const templateTypeByCode = assignTemplateTypes(neutralCodes, seed);
  const typeByCode = new Map<string, ManawarTerritoryType>();

  freeCities.forEach((code) => typeByCode.set(code, "mw_free_city"));
  rifts.forEach((code) => typeByCode.set(code, "mw_rift"));
  templateTypeByCode.forEach((type, code) => typeByCode.set(code, type));

  // Attribution deterministe des cites franches aux joueurs.
  const orderedPlayers = sortByStableSeed(
    activePlayers,
    `${seed}:players`,
    (player) => player.id,
  );
  const freeCityCodeByPlayerId = new Map(
    orderedPlayers.map((player, index) => [player.id, freeCities[index]]),
  );
  const ownerByCode = new Map(
    orderedPlayers.map((player, index) => [freeCities[index], player.id]),
  );

  const nameIndexByType = new Map<ManawarTerritoryType, number>();
  const territories: TerritoryInsert[] = coordinates.map((coordinate) => {
    const type = typeByCode.get(coordinate.code) ?? "mw_wilds";
    const nameIndex = nameIndexByType.get(type) ?? 0;

    nameIndexByType.set(type, nameIndex + 1);

    return {
      campaign_id: campaign.id,
      code: coordinate.code,
      name: getProvinceName(type, nameIndex),
      type,
      position_x: coordinate.positionX,
      position_y: coordinate.positionY,
      owner_campaign_player_id: ownerByCode.get(coordinate.code) ?? null,
      is_fortified: false,
      has_garrison: false,
      local_faction: null,
    };
  });

  const adjacencies: AdjacencyInsert[] = edges.flatMap((edge) => [
    {
      campaign_id: campaign.id,
      territory_code: edge.a,
      adjacent_territory_code: edge.b,
    },
    {
      campaign_id: campaign.id,
      territory_code: edge.b,
      adjacent_territory_code: edge.a,
    },
  ]);

  const provinces: ManawarProvinceSeed[] = [];

  freeCities.forEach((code) => {
    provinces.push({
      territoryCode: code,
      gisement: FREE_CITY_SETUP.gisement,
      ressources: FREE_CITY_SETUP.ressources,
      habitants: FREE_CITY_SETUP.habitants,
      habitantsMax: FREE_CITY_SETUP.habitantsMax,
      ateliers: FREE_CITY_SETUP.ateliers,
      garnisons: FREE_CITY_SETUP.garnisons,
      milices: FREE_CITY_SETUP.milices,
    });
  });

  neutralCodes.forEach((code) => {
    const templateType = templateTypeByCode.get(code) ?? "mw_wilds";

    provinces.push(buildNeutralProvinceSeed(code, templateType, seed));
  });

  // Numeros de bannieres : un tirage deterministe sans doublon.
  const bannerNumberPool = sortByStableSeed(
    Array.from({ length: 899 }, (_, index) => index + 101),
    `${seed}:banner-numbers`,
    (value) => `${value}`,
  );
  const banners: ManawarBannerSeed[] = [];

  orderedPlayers.forEach((player) => {
    const freeCityCode = freeCityCodeByPlayerId.get(player.id);

    if (!freeCityCode) return;

    for (let index = 0; index < FREE_CITY_SETUP.banners; index += 1) {
      banners.push({
        bannerNumber: bannerNumberPool[banners.length],
        territoryCode: freeCityCode,
        ownerCampaignPlayerId: player.id,
      });
    }
  });

  const neutralBannerCodes = sortByStableSeed(
    neutralCodes,
    `${seed}:neutral-banners`,
    (code) => code,
  );

  for (let index = 0; index < config.neutralBanners; index += 1) {
    banners.push({
      bannerNumber: bannerNumberPool[banners.length],
      territoryCode: neutralBannerCodes[index % neutralBannerCodes.length],
      ownerCampaignPlayerId: null,
    });
  }

  const relics = buildRelicSeeds(
    campaign,
    activePlayers,
    neutralCodes,
    config.relicsTotal,
  );

  return {
    rows: {
      territories,
      adjacencies,
      provinces,
      banners,
      relics,
      freeCityCodeByPlayerId,
    },
    error: null,
  };
}

async function getManawarGenerationData(
  supabase: SupabaseClient<Database>,
  campaignId: string,
) {
  const { data: campaign, error: campaignError } = await supabase
    .from("campaigns")
    .select("*")
    .eq("id", campaignId)
    .maybeSingle();

  if (campaignError || !campaign) {
    return { data: null, error: "Campagne introuvable." };
  }

  const { data: activePlayers, error: playersError } = await supabase
    .from("campaign_players")
    .select("*")
    .eq("campaign_id", campaign.id)
    .eq("status", "active")
    .order("created_at", { ascending: true });

  if (playersError) {
    return { data: null, error: "Impossible de charger les joueurs actifs." };
  }

  return {
    data: { campaign, activePlayers: activePlayers ?? [] },
    error: null,
  };
}

export async function generateManawarMap(
  supabase: SupabaseClient<Database>,
  campaignId: string,
): Promise<GenerateManawarMapResult> {
  const { data, error: dataError } = await getManawarGenerationData(
    supabase,
    campaignId,
  );

  if (dataError || !data) {
    return { territoryCount: 0, error: dataError ?? "Campagne introuvable." };
  }

  const { data: existingTerritories, error: existingError } = await supabase
    .from("territories")
    .select("id")
    .eq("campaign_id", data.campaign.id);

  if (existingError) {
    return {
      territoryCount: 0,
      error: "Impossible de verifier la carte existante.",
    };
  }

  const expectedTerritoryCount =
    data.campaign.map_width * data.campaign.map_height;

  if (existingTerritories.length) {
    if (existingTerritories.length !== expectedTerritoryCount) {
      return { territoryCount: 0, error: "La carte existante est incomplete." };
    }

    return { territoryCount: existingTerritories.length, error: null };
  }

  const { rows, error: generationError } = generateManawarMapRows(data);

  if (generationError || !rows) {
    return {
      territoryCount: 0,
      error: generationError ?? "Impossible de generer la carte.",
    };
  }

  async function cleanupAfterFailure() {
    await supabase.from("mw_relics").delete().eq("campaign_id", campaignId);
    await supabase.from("mw_banners").delete().eq("campaign_id", campaignId);
    await supabase.from("mw_provinces").delete().eq("campaign_id", campaignId);
    await supabase
      .from("territory_adjacencies")
      .delete()
      .eq("campaign_id", campaignId);
    await supabase.from("territories").delete().eq("campaign_id", campaignId);
  }

  const { data: insertedTerritories, error: territoriesError } = await supabase
    .from("territories")
    .insert(rows.territories)
    .select("id, code");

  if (territoriesError || !insertedTerritories) {
    return {
      territoryCount: 0,
      error: "Impossible d'enregistrer les provinces.",
    };
  }

  const territoryIdByCode = new Map(
    insertedTerritories.map((territory) => [territory.code, territory.id]),
  );

  const { error: adjacenciesError } = await supabase
    .from("territory_adjacencies")
    .insert(rows.adjacencies);

  if (adjacenciesError) {
    await cleanupAfterFailure();

    return {
      territoryCount: 0,
      error: "Impossible d'enregistrer les adjacences.",
    };
  }

  const { error: provincesError } = await supabase.from("mw_provinces").insert(
    rows.provinces.map((province) => ({
      campaign_id: campaignId,
      territory_id: territoryIdByCode.get(province.territoryCode) ?? "",
      gisement: province.gisement,
      ressources: province.ressources,
      habitants: province.habitants,
      habitants_max: province.habitantsMax,
      ateliers: province.ateliers,
      garnisons: province.garnisons,
      milices: province.milices,
    })),
  );

  if (provincesError) {
    await cleanupAfterFailure();

    return {
      territoryCount: 0,
      error: "Impossible d'enregistrer l'etat des provinces.",
    };
  }

  const { error: bannersError } = await supabase.from("mw_banners").insert(
    rows.banners.map((banner) => ({
      campaign_id: campaignId,
      banner_number: banner.bannerNumber,
      territory_id: territoryIdByCode.get(banner.territoryCode) ?? "",
      owner_campaign_player_id: banner.ownerCampaignPlayerId,
    })),
  );

  if (bannersError) {
    await cleanupAfterFailure();

    return {
      territoryCount: 0,
      error: "Impossible d'enregistrer les bannieres.",
    };
  }

  const { error: relicsError } = await supabase.from("mw_relics").insert(
    rows.relics.map((relic) => ({
      campaign_id: campaignId,
      relic_number: relic.relicNumber,
      name: relic.name,
      base_name: relic.baseName,
      adjective: relic.adjective,
      special_type: relic.specialType,
      territory_id: territoryIdByCode.get(relic.territoryCode) ?? "",
    })),
  );

  if (relicsError) {
    await cleanupAfterFailure();

    return {
      territoryCount: 0,
      error: "Impossible d'enregistrer les reliques.",
    };
  }

  for (const [playerId, freeCityCode] of rows.freeCityCodeByPlayerId) {
    const { error: playerError } = await supabase
      .from("campaign_players")
      .update({ starting_capital_code: freeCityCode })
      .eq("id", playerId);

    if (playerError) {
      await cleanupAfterFailure();

      return {
        territoryCount: 0,
        error: "Impossible d'attribuer les cités franches.",
      };
    }
  }

  return { territoryCount: rows.territories.length, error: null };
}
