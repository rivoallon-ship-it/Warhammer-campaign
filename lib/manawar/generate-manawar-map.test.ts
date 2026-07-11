import { describe, expect, it } from "vitest";
import {
  generateManawarMapRows,
  type GeneratedManawarRows,
} from "@/lib/manawar/generate-manawar-map";
import {
  CLASS_MOST_WANTED_RELICS,
  FREE_CITY_SETUP,
  GRIMOIRE_COUNT,
  MANAWAR_EDGE_PRUNE_RATIO,
  buildRelicDisplayName,
  getManawarMapConfig,
  type ManawarPlayerCount,
} from "@/lib/manawar/manawar-config";
import { generateHexAdjacencies } from "@/lib/maps/map-utils";
import type { Database } from "@/types/database";

type CampaignRow = Database["public"]["Tables"]["campaigns"]["Row"];
type CampaignPlayerRow = Database["public"]["Tables"]["campaign_players"]["Row"];

const MANAWAR_CLASS_VALUES = [
  "roi",
  "seigneur_brigand",
  "conservateur",
  "grand_pretre",
  "necromancien",
  "grand_cartographe",
  "maitre_de_guilde",
] as const;

function makeCampaign(playerCount: ManawarPlayerCount): CampaignRow {
  const config = getManawarMapConfig(playerCount);

  return {
    id: `manawar-test-campaign-${playerCount}`,
    name: "Campagne de test",
    invite_code: "TEST42",
    owner_user_id: "user-1",
    status: "lobby",
    current_phase: "lobby",
    season_number: 1,
    current_turn_number: 0,
    player_count: playerCount,
    map_width: config.width,
    map_height: config.height,
    map_template: config.template,
    game_mode: "manawar",
    created_at: "2026-01-01T00:00:00Z",
    updated_at: "2026-01-01T00:00:00Z",
  };
}

function makePlayers(playerCount: ManawarPlayerCount): CampaignPlayerRow[] {
  return Array.from({ length: playerCount }, (_, index) => ({
    id: `player-${index + 1}`,
    campaign_id: `manawar-test-campaign-${playerCount}`,
    user_id: `user-${index + 1}`,
    display_name: `Joueur ${index + 1}`,
    aos_faction: null,
    color: "#b84b35",
    role: index === 0 ? "game_master" : "player",
    status: "active",
    starting_capital_code: null,
    glory: 0,
    dragon_recruits: 0,
    giant_recruits: 0,
    manawar_class: MANAWAR_CLASS_VALUES[index % MANAWAR_CLASS_VALUES.length],
    manawar_dynasty: `Dynastie ${index + 1}`,
    is_ready: true,
    created_at: "2026-01-01T00:00:00Z",
    updated_at: "2026-01-01T00:00:00Z",
  }));
}

function generateRowsOrThrow(playerCount: ManawarPlayerCount) {
  const { rows, error } = generateManawarMapRows({
    campaign: makeCampaign(playerCount),
    activePlayers: makePlayers(playerCount),
  });

  expect(error).toBeNull();
  expect(rows).not.toBeNull();

  return rows as GeneratedManawarRows;
}

function buildNeighborMap(rows: GeneratedManawarRows) {
  const neighbors = new Map<string, Set<string>>();

  for (const adjacency of rows.adjacencies) {
    const existing = neighbors.get(adjacency.territory_code) ?? new Set();

    existing.add(adjacency.adjacent_territory_code);
    neighbors.set(adjacency.territory_code, existing);
  }

  return neighbors;
}

function serializeRows(rows: GeneratedManawarRows) {
  return JSON.stringify({
    territories: rows.territories,
    adjacencies: rows.adjacencies,
    provinces: rows.provinces,
    banners: rows.banners,
    relics: rows.relics,
    freeCities: Object.fromEntries(rows.freeCityCodeByPlayerId),
  });
}

describe("generateManawarMapRows", () => {
  ([2, 3, 4, 5, 6] as const).forEach((playerCount) => {
    describe(`${playerCount} joueurs`, () => {
      const config = getManawarMapConfig(playerCount);
      const rows = generateRowsOrThrow(playerCount);
      const expectedTerritoryCount = config.width * config.height;

      it("genere une province par hexagone", () => {
        expect(rows.territories).toHaveLength(expectedTerritoryCount);
      });

      it("place une cite franche par joueur, chacune a un proprietaire distinct", () => {
        const freeCities = rows.territories.filter(
          (territory) => territory.type === "mw_free_city",
        );

        expect(freeCities).toHaveLength(playerCount);

        const owners = freeCities.map(
          (territory) => territory.owner_campaign_player_id,
        );

        expect(new Set(owners).size).toBe(playerCount);
        expect(owners.every(Boolean)).toBe(true);
        expect(rows.freeCityCodeByPlayerId.size).toBe(playerCount);
      });

      it("place le bon nombre de failles, sans proprietaire ni etat de province", () => {
        const rifts = rows.territories.filter(
          (territory) => territory.type === "mw_rift",
        );

        expect(rifts).toHaveLength(config.rifts);
        expect(
          rifts.every((territory) => !territory.owner_campaign_player_id),
        ).toBe(true);

        const provinceCodes = new Set(
          rows.provinces.map((province) => province.territoryCode),
        );

        expect(
          rifts.every((territory) => !provinceCodes.has(territory.code)),
        ).toBe(true);
        expect(rows.provinces).toHaveLength(
          expectedTerritoryCount - config.rifts,
        );
      });

      it("dote chaque cite franche selon la spec", () => {
        for (const code of rows.freeCityCodeByPlayerId.values()) {
          const province = rows.provinces.find(
            (candidate) => candidate.territoryCode === code,
          );

          expect(province).toMatchObject({
            ateliers: FREE_CITY_SETUP.ateliers,
            garnisons: FREE_CITY_SETUP.garnisons,
            habitants: FREE_CITY_SETUP.habitants,
            habitantsMax: FREE_CITY_SETUP.habitantsMax,
            milices: FREE_CITY_SETUP.milices,
            ressources: FREE_CITY_SETUP.ressources,
            gisement: FREE_CITY_SETUP.gisement,
          });
        }
      });

      it("elague le graphe en le gardant connexe et symetrique", () => {
        const fullEdgeCount =
          new Set(
            generateHexAdjacencies(config.width, config.height).map(
              (adjacency) =>
                [adjacency.territoryCode, adjacency.adjacentTerritoryCode]
                  .sort()
                  .join("|"),
            ),
          ).size;
        const uniqueEdges = new Set(
          rows.adjacencies.map((adjacency) =>
            [adjacency.territory_code, adjacency.adjacent_territory_code]
              .sort()
              .join("|"),
          ),
        );

        expect(rows.adjacencies.length).toBe(uniqueEdges.size * 2);
        expect(uniqueEdges.size).toBeLessThan(fullEdgeCount);
        expect(uniqueEdges.size).toBeGreaterThanOrEqual(
          fullEdgeCount - Math.floor(fullEdgeCount * MANAWAR_EDGE_PRUNE_RATIO),
        );

        const neighbors = buildNeighborMap(rows);
        const allCodes = rows.territories.map((territory) => territory.code);
        const visited = new Set<string>([allCodes[0]]);
        const queue = [allCodes[0]];

        for (let index = 0; index < queue.length; index += 1) {
          for (const neighbor of neighbors.get(queue[index]) ?? []) {
            if (visited.has(neighbor)) continue;

            visited.add(neighbor);
            queue.push(neighbor);
          }
        }

        expect(visited.size).toBe(allCodes.length);
      });

      it("place les reliques prevues, dont les 9 grimoires", () => {
        expect(rows.relics).toHaveLength(config.relicsTotal);

        const grimoires = rows.relics.filter(
          (relic) => relic.specialType === "grimoire",
        );

        expect(grimoires).toHaveLength(GRIMOIRE_COUNT);

        const numbers = rows.relics.map((relic) => relic.relicNumber);

        expect(new Set(numbers).size).toBe(rows.relics.length);

        const freeCityCodes = new Set(rows.freeCityCodeByPlayerId.values());
        const riftCodes = new Set(
          rows.territories
            .filter((territory) => territory.type === "mw_rift")
            .map((territory) => territory.code),
        );

        expect(
          rows.relics.every(
            (relic) =>
              !freeCityCodes.has(relic.territoryCode) &&
              !riftCodes.has(relic.territoryCode),
          ),
        ).toBe(true);
      });

      it("place la relique la plus recherchee de chaque classe jouee", () => {
        const players = makePlayers(playerCount);
        const relicNames = new Set(rows.relics.map((relic) => relic.name));

        for (const player of players) {
          const mostWanted =
            CLASS_MOST_WANTED_RELICS[
              player.manawar_class as keyof typeof CLASS_MOST_WANTED_RELICS
            ];

          expect(
            relicNames.has(
              buildRelicDisplayName(mostWanted.baseName, mostWanted.adjective),
            ),
          ).toBe(true);
        }
      });

      it("cree 5 bannieres par joueur sur sa cite franche et les bannieres neutres", () => {
        expect(rows.banners).toHaveLength(
          playerCount * FREE_CITY_SETUP.banners + config.neutralBanners,
        );

        const numbers = rows.banners.map((banner) => banner.bannerNumber);

        expect(new Set(numbers).size).toBe(rows.banners.length);

        for (const [playerId, code] of rows.freeCityCodeByPlayerId) {
          const playerBanners = rows.banners.filter(
            (banner) => banner.ownerCampaignPlayerId === playerId,
          );

          expect(playerBanners).toHaveLength(FREE_CITY_SETUP.banners);
          expect(
            playerBanners.every((banner) => banner.territoryCode === code),
          ).toBe(true);
        }

        const neutralBanners = rows.banners.filter(
          (banner) => !banner.ownerCampaignPlayerId,
        );

        expect(neutralBanners).toHaveLength(config.neutralBanners);
      });
    });
  });

  it("est deterministe pour une meme campagne", () => {
    const first = generateRowsOrThrow(4);
    const second = generateRowsOrThrow(4);

    expect(serializeRows(first)).toBe(serializeRows(second));
  });

  it("refuse une campagne qui n'est pas en mode manawar", () => {
    const campaign = { ...makeCampaign(2), game_mode: "warhammer" };
    const { rows, error } = generateManawarMapRows({
      campaign,
      activePlayers: makePlayers(2),
    });

    expect(rows).toBeNull();
    expect(error).toBeTruthy();
  });

  it("refuse un nombre de joueurs actifs incoherent", () => {
    const { rows, error } = generateManawarMapRows({
      campaign: makeCampaign(3),
      activePlayers: makePlayers(3).slice(0, 2),
    });

    expect(rows).toBeNull();
    expect(error).toBeTruthy();
  });
});
