"use client";

import { useMemo, useState } from "react";
import { getManawarClassLabel } from "@/lib/manawar/manawar-config";
import { getTerritoryCode } from "@/lib/maps/map-utils";
import type { ManawarKnownProvince } from "@/types/manawar";

const hexClipPath =
  "polygon(50% 0%, 100% 25%, 100% 75%, 50% 100%, 0% 75%, 0% 25%)";
const hexTileWidth = 136;
const hexTileHeight = 144;
const hexRowOffset = hexTileWidth / 2;
const hexVerticalOverlap = hexTileHeight / 4;

export type ManawarMapPlayer = {
  id: string;
  displayName: string;
  dynasty: string | null;
  manawarClass: string | null;
  color: string | null;
};

type ManawarMapProps = {
  mapWidth: number;
  mapHeight: number;
  currentTurnNumber: number;
  knownProvinces: ManawarKnownProvince[];
  players: ManawarMapPlayer[];
};

const PROVINCE_TYPE_LABELS: Record<string, string> = {
  mw_free_city: "Cité franche",
  mw_town: "Bourg",
  mw_wilds: "Terres sauvages",
  mw_ruined_city: "Cité en ruine",
  mw_rift: "Faille",
};

function getProvinceTypeLabel(type: string) {
  return PROVINCE_TYPE_LABELS[type] ?? "Province";
}

export function ManawarMap({
  mapWidth,
  mapHeight,
  currentTurnNumber,
  knownProvinces,
  players,
}: ManawarMapProps) {
  const [selectedCode, setSelectedCode] = useState<string | null>(null);

  const knownByCode = useMemo(
    () =>
      new Map(knownProvinces.map((known) => [known.territoryCode, known])),
    [knownProvinces],
  );
  const playersById = useMemo(
    () => new Map(players.map((player) => [player.id, player])),
    [players],
  );

  const selectedProvince = selectedCode
    ? (knownByCode.get(selectedCode) ?? null)
    : null;

  function getOwner(ownerPlayerId: string | null) {
    return ownerPlayerId ? (playersById.get(ownerPlayerId) ?? null) : null;
  }

  const rows = Array.from({ length: mapHeight }, (_, rowIndex) => rowIndex + 1);
  const columns = Array.from(
    { length: mapWidth },
    (_, columnIndex) => columnIndex + 1,
  );

  return (
    <div className="space-y-4">
      <div className="overflow-x-auto pb-2">
        <div
          className="relative"
          style={{ minWidth: `${mapWidth * hexTileWidth + hexRowOffset}px` }}
        >
          {rows.map((positionY, index) => (
            <div
              key={positionY}
              className="flex"
              style={{
                paddingLeft: positionY % 2 === 0 ? `${hexRowOffset}px` : 0,
                marginTop: index > 0 ? `-${hexVerticalOverlap}px` : 0,
              }}
            >
              {columns.map((positionX) => {
                const code = getTerritoryCode(positionX, positionY);
                const known = knownByCode.get(code);
                const snapshot = known?.snapshot;
                const owner = snapshot ? getOwner(snapshot.ownerPlayerId) : null;
                const isSelected = selectedCode === code;
                const isStale = Boolean(
                  known && known.lastSeenTurn < currentTurnNumber,
                );

                return (
                  <button
                    key={code}
                    type="button"
                    onClick={() => setSelectedCode(isSelected ? null : code)}
                    className="relative shrink-0 focus:outline-none"
                    style={{
                      width: `${hexTileWidth}px`,
                      height: `${hexTileHeight}px`,
                    }}
                    aria-label={
                      snapshot
                        ? `${snapshot.name} (${code})`
                        : `Province inconnue ${code}`
                    }
                  >
                    <span
                      className="absolute inset-1 flex flex-col items-center justify-center gap-1 px-3 text-center transition"
                      style={{
                        clipPath: hexClipPath,
                        backgroundColor: snapshot
                          ? owner?.color
                            ? `${owner.color}55`
                            : "#4a3c2c"
                          : "#151009",
                        border: "none",
                        boxShadow: isSelected
                          ? "inset 0 0 0 3px #f1dfab"
                          : "inset 0 0 0 1px rgba(200, 154, 83, 0.35)",
                        opacity: isStale ? 0.75 : 1,
                      }}
                    >
                      {snapshot ? (
                        <>
                          <span className="text-[11px] font-semibold uppercase tracking-wide text-[#c9b48a]">
                            {code}
                          </span>
                          <span className="text-sm font-semibold leading-tight text-[#f3ead7]">
                            {snapshot.name}
                          </span>
                          <span className="text-[11px] text-[#c9b48a]">
                            {getProvinceTypeLabel(snapshot.type)}
                          </span>
                          {isStale ? (
                            <span className="text-[10px] italic text-[#a08a5f]">
                              vue au tour {known?.lastSeenTurn}
                            </span>
                          ) : null}
                        </>
                      ) : (
                        <>
                          <span className="text-lg text-[#5d4c33]">?</span>
                          <span className="text-[10px] uppercase tracking-wide text-[#4a3b26]">
                            Inconnue
                          </span>
                        </>
                      )}
                    </span>
                  </button>
                );
              })}
            </div>
          ))}
        </div>
      </div>

      {selectedProvince ? (
        <div className="fantasy-stat space-y-3 p-4">
          <div className="flex flex-wrap items-baseline justify-between gap-2">
            <p className="text-lg font-semibold text-[#f3ead7]">
              {selectedProvince.snapshot.name}{" "}
              <span className="fantasy-muted text-sm">
                ({selectedProvince.territoryCode} —{" "}
                {getProvinceTypeLabel(selectedProvince.snapshot.type)})
              </span>
            </p>
            <p className="fantasy-muted text-sm">
              {selectedProvince.lastSeenTurn < currentTurnNumber
                ? `Dernière observation : tour ${selectedProvince.lastSeenTurn}`
                : "Observée ce tour"}
            </p>
          </div>

          <p className="text-sm text-[#f3ead7]">
            {(() => {
              const owner = getOwner(selectedProvince.snapshot.ownerPlayerId);

              if (!owner) return "Province des Sans-Bannière.";

              return `Fief de la dynastie ${owner.dynasty ?? owner.displayName} (${getManawarClassLabel(owner.manawarClass)}).`;
            })()}
          </p>

          <dl className="grid grid-cols-2 gap-2 text-sm sm:grid-cols-4">
            <div>
              <dt className="fantasy-muted">Habitants</dt>
              <dd className="font-semibold text-[#f3ead7]">
                {selectedProvince.snapshot.habitants} /{" "}
                {selectedProvince.snapshot.habitantsMax}
                {selectedProvince.snapshot.fideles > 0
                  ? ` (dont ${selectedProvince.snapshot.fideles} fidèles)`
                  : ""}
                {selectedProvince.snapshot.mortsVivants > 0
                  ? ` + ${selectedProvince.snapshot.mortsVivants} morts-vivants`
                  : ""}
              </dd>
            </div>
            <div>
              <dt className="fantasy-muted">Ateliers</dt>
              <dd className="font-semibold text-[#f3ead7]">
                {selectedProvince.snapshot.ateliers}
                {selectedProvince.snapshot.garnisons > 0
                  ? ` (${selectedProvince.snapshot.garnisons} garnisons)`
                  : ""}
              </dd>
            </div>
            <div>
              <dt className="fantasy-muted">Ressources</dt>
              <dd className="font-semibold text-[#f3ead7]">
                {selectedProvince.snapshot.ressources} (+
                {selectedProvince.snapshot.gisement})
              </dd>
            </div>
            <div>
              <dt className="fantasy-muted">Milices</dt>
              <dd className="font-semibold text-[#f3ead7]">
                {selectedProvince.snapshot.milices}
              </dd>
            </div>
          </dl>

          {selectedProvince.snapshot.banners.length ? (
            <div className="text-sm">
              <p className="fantasy-muted mb-1">Bannières présentes</p>
              <ul className="space-y-1">
                {selectedProvince.snapshot.banners.map((banner) => {
                  const owner = getOwner(banner.ownerPlayerId);

                  return (
                    <li key={banner.number} className="text-[#f3ead7]">
                      Bannière {banner.number} —{" "}
                      {owner
                        ? `dynastie ${owner.dynasty ?? owner.displayName}`
                        : "Sans-Bannière"}{" "}
                      : {banner.soldats} soldat{banner.soldats > 1 ? "s" : ""},{" "}
                      {banner.caravanes} caravane
                      {banner.caravanes > 1 ? "s" : ""}
                    </li>
                  );
                })}
              </ul>
            </div>
          ) : null}

          {selectedProvince.snapshot.relics.length ? (
            <div className="text-sm">
              <p className="fantasy-muted mb-1">Reliques</p>
              <ul className="space-y-1">
                {selectedProvince.snapshot.relics.map((relic) => (
                  <li key={relic.number} className="text-[#f3ead7]">
                    {relic.name}
                  </li>
                ))}
              </ul>
            </div>
          ) : null}

          <div className="text-sm">
            <p className="fantasy-muted mb-1">Routes praticables</p>
            <p className="text-[#f3ead7]">
              {selectedProvince.snapshot.connections.length
                ? selectedProvince.snapshot.connections.join(", ")
                : "Aucune route connue."}
            </p>
          </div>
        </div>
      ) : (
        <p className="fantasy-muted text-sm">
          Sélectionne une province connue pour consulter son dernier état
          observé. Les hexagones sombres n&apos;ont jamais été explorés.
        </p>
      )}
    </div>
  );
}
