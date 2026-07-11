import type { SupabaseClient } from "@supabase/supabase-js";
import type { Database } from "@/types/database";
import type {
  ManawarKnownProvince,
  ManawarProvinceSnapshot,
} from "@/types/manawar";

type CampaignRow = Database["public"]["Tables"]["campaigns"]["Row"];
type CampaignPlayerRow = Database["public"]["Tables"]["campaign_players"]["Row"];

export type ManawarCampaignView = {
  campaign: CampaignRow;
  players: CampaignPlayerRow[];
  currentPlayer: CampaignPlayerRow | null;
  isGameMaster: boolean;
  canDeleteCampaign: boolean;
  knownProvinces: ManawarKnownProvince[];
};

function parseSnapshot(value: unknown): ManawarProvinceSnapshot | null {
  if (!value || typeof value !== "object" || Array.isArray(value)) return null;

  const snapshot = value as Record<string, unknown>;

  if (typeof snapshot.code !== "string") return null;

  return snapshot as unknown as ManawarProvinceSnapshot;
}

// Vue d'une campagne Manawar pour un joueur : la carte n'est lue qu'a
// travers ses connaissances (mw_knowledge), jamais depuis l'etat brut.
export async function getManawarCampaignView(
  supabase: SupabaseClient<Database>,
  campaignId: string,
  userId: string,
): Promise<{ view: ManawarCampaignView | null; error: string | null }> {
  const { data: campaign, error: campaignError } = await supabase
    .from("campaigns")
    .select("*")
    .eq("id", campaignId)
    .maybeSingle();

  if (campaignError || !campaign) {
    return { view: null, error: "Campagne introuvable." };
  }

  if (campaign.game_mode !== "manawar") {
    return { view: null, error: "Cette campagne n'est pas une campagne Manawar." };
  }

  const { data: players, error: playersError } = await supabase
    .from("campaign_players")
    .select("*")
    .eq("campaign_id", campaignId)
    .in("status", ["pending", "active"])
    .order("created_at", { ascending: true });

  if (playersError) {
    return { view: null, error: "Impossible de charger les joueurs." };
  }

  const allPlayers = players ?? [];
  const currentPlayer =
    allPlayers.find((player) => player.user_id === userId) ?? null;
  const isGameMaster = Boolean(
    currentPlayer?.role === "game_master" && currentPlayer.status === "active",
  );

  let knownProvinces: ManawarKnownProvince[] = [];

  if (currentPlayer) {
    const { data: knowledgeRows, error: knowledgeError } = await supabase
      .from("mw_knowledge")
      .select("territory_id, territory_code, last_seen_turn, snapshot")
      .eq("campaign_player_id", currentPlayer.id)
      .order("territory_code", { ascending: true });

    if (knowledgeError) {
      return { view: null, error: "Impossible de charger tes chroniques." };
    }

    knownProvinces = (knowledgeRows ?? []).flatMap((row) => {
      const snapshot = parseSnapshot(row.snapshot);

      if (!snapshot) return [];

      return [
        {
          territoryId: row.territory_id,
          territoryCode: row.territory_code,
          lastSeenTurn: row.last_seen_turn,
          snapshot,
        },
      ];
    });
  }

  return {
    view: {
      campaign,
      players: allPlayers,
      currentPlayer,
      isGameMaster,
      canDeleteCampaign: campaign.owner_user_id === userId,
      knownProvinces,
    },
    error: null,
  };
}
