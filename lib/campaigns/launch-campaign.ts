import type { SupabaseClient, User } from "@supabase/supabase-js";
import { getLobbyData } from "@/lib/campaigns/lobby-service";
import { getArmyBasePoints } from "@/lib/campaigns/turns";
import { generateManawarMap } from "@/lib/manawar/generate-manawar-map";
import { generateMap } from "@/lib/maps/generate-map";
import type { Database } from "@/types/database";

type CampaignTurnRow = Database["public"]["Tables"]["campaign_turns"]["Row"];

async function getOrCreateFirstTurn(
  supabase: SupabaseClient<Database>,
  campaignId: string,
  armyBasePoints: number,
) {
  const { data: existingTurn, error: selectError } = await supabase
    .from("campaign_turns")
    .select("*")
    .eq("campaign_id", campaignId)
    .eq("turn_number", 1)
    .maybeSingle();

  if (selectError) {
    return { turn: null, error: "Impossible de vérifier le tour initial." };
  }

  if (existingTurn) {
    return { turn: existingTurn, error: null };
  }

  const { data: insertedTurn, error: insertError } = await supabase
    .from("campaign_turns")
    .insert({
      campaign_id: campaignId,
      season_number: 1,
      turn_number: 1,
      phase: "orders",
      army_base_points: armyBasePoints,
    })
    .select("*")
    .single();

  if (insertError) {
    return { turn: null, error: "Impossible de créer le tour initial." };
  }

  return { turn: insertedTurn, error: null };
}

async function logCampaignLaunch(
  supabase: SupabaseClient<Database>,
  user: User,
  campaignId: string,
  turn: CampaignTurnRow,
  territoryCount: number,
  gameMode: string,
) {
  await supabase.from("campaign_logs").insert({
    campaign_id: campaignId,
    turn_id: turn.id,
    type: "campaign_launched",
    title: "Campagne lancée",
    description:
      gameMode === "manawar"
        ? `Les chroniques de Manawar s'ouvrent sur ${territoryCount} provinces.`
        : `La campagne commence avec ${territoryCount} territoires et ${turn.army_base_points} points d'armée.`,
    created_by_user_id: user.id,
  });
}

export async function launchCampaign(
  supabase: SupabaseClient<Database>,
  user: User,
  campaignId: string,
) {
  const { lobby, error: lobbyError } = await getLobbyData(
    supabase,
    campaignId,
    user.id,
  );

  if (lobbyError || !lobby) {
    return { error: lobbyError ?? "Lobby introuvable." };
  }

  if (!lobby.isGameMaster) {
    return { error: "Seul le maître de campagne peut lancer la campagne." };
  }

  if (!lobby.launchChecks.canLaunch) {
    return {
      error: `La campagne n'est pas prête : ${lobby.launchChecks.blockers.join(" ")}`,
    };
  }

  const isManawar = lobby.campaign.game_mode === "manawar";
  const mapResult = isManawar
    ? await generateManawarMap(supabase, campaignId)
    : await generateMap(supabase, campaignId);

  if (mapResult.error) {
    return { error: mapResult.error };
  }

  const { turn, error: turnError } = await getOrCreateFirstTurn(
    supabase,
    campaignId,
    isManawar ? 0 : getArmyBasePoints(1),
  );

  if (turnError || !turn) {
    return { error: turnError ?? "Impossible de préparer le tour initial." };
  }

  const { error: campaignError } = await supabase
    .from("campaigns")
    .update({
      status: "active",
      current_phase: "orders",
      season_number: 1,
      current_turn_number: 1,
    })
    .eq("id", campaignId);

  if (campaignError) {
    return { error: "Impossible d'activer la campagne." };
  }

  if (isManawar) {
    const { data: finalizeData, error: finalizeError } = await supabase.rpc(
      "mw_finalize_launch",
      { target_campaign_id: campaignId },
    );

    if (finalizeError) {
      return {
        error:
          "La fonction SQL du mode Manawar n'est pas encore installée dans Supabase.",
      };
    }

    const finalizeResult = finalizeData?.[0];

    if (!finalizeResult?.success) {
      return {
        error:
          finalizeResult?.error ?? "Impossible de finaliser le lancement Manawar.",
      };
    }
  }

  await logCampaignLaunch(
    supabase,
    user,
    campaignId,
    turn,
    mapResult.territoryCount,
    lobby.campaign.game_mode,
  );

  return { error: null };
}
