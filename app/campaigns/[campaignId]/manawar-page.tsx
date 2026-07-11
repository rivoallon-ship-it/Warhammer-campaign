import Link from "next/link";
import { notFound } from "next/navigation";
import type { User } from "@supabase/supabase-js";
import type { SupabaseClient } from "@supabase/supabase-js";
import { DeleteCampaignForm } from "@/components/campaign/delete-campaign-form";
import { ManawarMap, type ManawarMapPlayer } from "@/components/manawar/manawar-map";
import {
  Badge,
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
  PageHeader,
  buttonVariants,
} from "@/components/ui";
import { getManawarClassLabel } from "@/lib/manawar/manawar-config";
import { getManawarCampaignView } from "@/lib/manawar/map-service";
import type { Database } from "@/types/database";

type ManawarCampaignPageProps = {
  supabase: SupabaseClient<Database>;
  user: User;
  campaignId: string;
  errorMessage?: string;
};

// Page campagne du mode Manawar (lot 1) : carte en brouillard de guerre et
// tableau des dynasties. La saisie des ordres arrive au lot 2.
export async function ManawarCampaignPage({
  supabase,
  user,
  campaignId,
  errorMessage,
}: ManawarCampaignPageProps) {
  const { view, error } = await getManawarCampaignView(
    supabase,
    campaignId,
    user.id,
  );

  if (error || !view) {
    notFound();
  }

  const activePlayers = view.players.filter(
    (player) => player.status === "active",
  );
  const mapPlayers: ManawarMapPlayer[] = activePlayers.map((player) => ({
    id: player.id,
    displayName: player.display_name,
    dynasty: player.manawar_dynasty,
    manawarClass: player.manawar_class,
    color: player.color,
  }));

  return (
    <main className="campaign-fantasy-shell min-h-screen px-6 py-10 text-[#f3ead7]">
      <div className="campaign-fantasy-content mx-auto max-w-6xl">
        <PageHeader
          eyebrow={`Manawar — Tour ${view.campaign.current_turn_number}`}
          title={view.campaign.name}
          description="Le royaume déchu ne se dévoile qu'à ceux qui l'arpentent : chaque dynastie ne voit que ce que ses bannières ont observé."
        />

        {errorMessage ? (
          <p className="fantasy-alert fantasy-alert-danger mt-6 p-3 text-sm">
            {errorMessage}
          </p>
        ) : null}

        <div className="mt-8 grid gap-4 xl:grid-cols-[1.9fr_0.9fr]">
          <Card>
            <CardHeader>
              <Badge variant="info" className="mb-4 w-fit">
                Carte du royaume
              </Badge>
              <CardTitle>Tes chroniques</CardTitle>
              <CardDescription>
                {view.knownProvinces.length} province
                {view.knownProvinces.length > 1 ? "s" : ""} connue
                {view.knownProvinces.length > 1 ? "s" : ""} sur{" "}
                {view.campaign.map_width * view.campaign.map_height}.
              </CardDescription>
            </CardHeader>
            <CardContent>
              {view.currentPlayer ? (
                <ManawarMap
                  mapWidth={view.campaign.map_width}
                  mapHeight={view.campaign.map_height}
                  currentTurnNumber={view.campaign.current_turn_number}
                  knownProvinces={view.knownProvinces}
                  players={mapPlayers}
                />
              ) : (
                <p className="fantasy-muted text-sm">
                  Tu ne fais pas partie de cette campagne.
                </p>
              )}
            </CardContent>
          </Card>

          <div className="space-y-4">
            <Card>
              <CardHeader>
                <CardTitle>Les dynasties</CardTitle>
                <CardDescription>
                  Sept classes s&apos;affrontent aux points, jusqu&apos;à un
                  tour final connu de personne.
                </CardDescription>
              </CardHeader>
              <CardContent className="space-y-3">
                {activePlayers.map((player) => (
                  <div
                    key={player.id}
                    className="fantasy-stat flex items-center justify-between gap-3 p-3"
                  >
                    <div>
                      <p className="font-semibold text-[#f3ead7]">
                        {player.manawar_dynasty ?? player.display_name}
                      </p>
                      <p className="fantasy-muted text-sm">
                        {getManawarClassLabel(player.manawar_class)}
                        {player.id === view.currentPlayer?.id ? " — toi" : ""}
                      </p>
                    </div>
                    {player.color ? (
                      <span
                        className="inline-block size-4 rounded-sm border border-[#f1dfab]/70"
                        style={{ backgroundColor: player.color }}
                        aria-hidden="true"
                      />
                    ) : null}
                  </div>
                ))}
              </CardContent>
            </Card>

            <Card>
              <CardHeader>
                <CardTitle>Prochainement</CardTitle>
              </CardHeader>
              <CardContent>
                <p className="fantasy-muted text-sm">
                  La saisie des ordres (recrutement, mouvement, colonisation)
                  et la résolution automatique des tours arrivent au lot 2 du
                  mode Manawar.
                </p>
              </CardContent>
            </Card>

            <Link
              href="/dashboard"
              className={buttonVariants({ variant: "outline", className: "w-full" })}
            >
              Retour au dashboard
            </Link>

            {view.canDeleteCampaign ? (
              <DeleteCampaignForm
                campaignId={view.campaign.id}
                campaignName={view.campaign.name}
                returnTo="campaign"
                className="w-full"
              />
            ) : null}
          </div>
        </div>
      </div>
    </main>
  );
}
