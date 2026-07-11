import Link from "next/link";
import { redirect } from "next/navigation";
import { createCampaignAction } from "@/app/campaigns/new/actions";
import {
  Badge,
  Button,
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
  Input,
  PageHeader,
  Select,
  buttonVariants,
} from "@/components/ui";
import { MANAWAR_MAP_CONFIGS } from "@/lib/manawar/manawar-config";
import { MAP_CONFIGS } from "@/lib/maps/map-configs";
import { createClient } from "@/lib/supabase/server";

type NewCampaignPageProps = {
  searchParams?: Promise<{
    error?: string;
  }>;
};

const playerOptions = Object.keys(MAP_CONFIGS).map((playerCount) => ({
  label: `${playerCount} joueurs`,
  value: playerCount,
}));

const gameModeOptions = [
  {
    label: "Warhammer Age of Sigmar — campagne de batailles sur table",
    value: "warhammer",
  },
  {
    label: "Manawar — conquête, gestion et diplomatie (jeu complet en ligne)",
    value: "manawar",
  },
];

function ModePreview() {
  return (
    <div className="grid gap-3">
      <div className="fantasy-stat p-4">
        <div className="flex items-center justify-between gap-3">
          <div>
            <p className="text-sm font-semibold text-[#f3ead7]">
              Warhammer Age of Sigmar
            </p>
            <p className="fantasy-muted mt-1 text-sm">
              La couche de campagne : carte visible de tous, un ordre secret
              par tour, batailles jouées sur table et saisies par le maître.
              Cartes de {MAP_CONFIGS[2].width * MAP_CONFIGS[2].height} à{" "}
              {MAP_CONFIGS[6].width * MAP_CONFIGS[6].height} territoires.
            </p>
          </div>
          <Badge variant="neutral">warhammer</Badge>
        </div>
      </div>
      <div className="fantasy-stat p-4">
        <div className="flex items-center justify-between gap-3">
          <div>
            <p className="text-sm font-semibold text-[#f3ead7]">Manawar</p>
            <p className="fantasy-muted mt-1 text-sm">
              Un royaume déchu à reconquérir : brouillard de guerre, sept
              classes de personnages, économie, diplomatie et résolution
              automatique des tours. Cartes de{" "}
              {MANAWAR_MAP_CONFIGS[2].width * MANAWAR_MAP_CONFIGS[2].height} à{" "}
              {MANAWAR_MAP_CONFIGS[6].width * MANAWAR_MAP_CONFIGS[6].height}{" "}
              provinces, dont des failles cachées.
            </p>
          </div>
          <Badge variant="neutral">manawar</Badge>
        </div>
      </div>
    </div>
  );
}

export default async function NewCampaignPage({
  searchParams,
}: NewCampaignPageProps) {
  const params = await searchParams;
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    redirect("/login?next=/campaigns/new");
  }

  return (
    <main className="campaign-fantasy-shell min-h-screen px-6 py-10 text-[#f3ead7]">
      <div className="campaign-fantasy-content mx-auto max-w-3xl">
        <PageHeader
          eyebrow="Campagne"
          title="Créer une campagne"
          description="Choisis le mode de jeu et le nombre de joueurs. La carte est générée automatiquement au lancement."
        />
        <Card className="mt-8">
          <CardHeader>
            <Badge variant="lobby" className="mb-4 w-fit">
              Nouvelle campagne
            </Badge>
            <CardTitle>Paramètres de départ</CardTitle>
            <CardDescription>
              Le mode de jeu ne pourra plus être changé après la création.
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-6">
            {params?.error ? (
              <p className="fantasy-alert fantasy-alert-danger p-3 text-sm">
                {params.error}
              </p>
            ) : null}
            <form action={createCampaignAction} className="space-y-5">
              <Input
                label="Nom de campagne"
                name="name"
                placeholder="Ex. La Marche d'HexRealm"
                required
              />
              <Select
                label="Mode de jeu"
                name="gameMode"
                defaultValue="warhammer"
                options={gameModeOptions}
                required
              />
              <Select
                label="Nombre de joueurs"
                name="playerCount"
                defaultValue="2"
                options={playerOptions}
                required
              />
              <ModePreview />
              <div className="flex flex-col gap-3 sm:flex-row">
                <Button type="submit">Créer la campagne</Button>
                <Link
                  href="/dashboard"
                  className={buttonVariants({ variant: "outline" })}
                >
                  Annuler
                </Link>
              </div>
            </form>
          </CardContent>
        </Card>
      </div>
    </main>
  );
}
