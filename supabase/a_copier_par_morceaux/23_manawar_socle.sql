-- Mode de jeu Manawar - lot 1 (socle).
-- Ajoute le discriminant de mode sur les campagnes, les tables mw_*,
-- les regles RLS (brouillard de guerre) et les fonctions du lancement.

-- 1. Discriminant de mode de jeu.
alter table public.campaigns
  add column if not exists game_mode text not null default 'warhammer';

alter table public.campaigns drop constraint if exists campaigns_game_mode_check;
alter table public.campaigns add constraint campaigns_game_mode_check
  check (game_mode in ('warhammer', 'manawar'));

-- 2. Types de provinces Manawar sur les territoires existants.
alter table public.territories drop constraint if exists territories_type_check;
alter table public.territories add constraint territories_type_check
  check (type in (
    'capital', 'village', 'mine', 'ruins', 'fort', 'magic_tower', 'dragon', 'giant', 'wild',
    'mw_free_city', 'mw_town', 'mw_wilds', 'mw_ruined_city', 'mw_rift'
  ));

-- 3. Identite Manawar publique du joueur (classe et dynastie, affichees au lobby).
alter table public.campaign_players
  add column if not exists manawar_class text,
  add column if not exists manawar_dynasty text;

alter table public.campaign_players drop constraint if exists campaign_players_manawar_class_check;
alter table public.campaign_players add constraint campaign_players_manawar_class_check
  check (
    manawar_class is null
    or manawar_class in (
      'roi', 'seigneur_brigand', 'conservateur', 'grand_pretre',
      'necromancien', 'grand_cartographe', 'maitre_de_guilde'
    )
  );

-- 4. Helper : mode de jeu d'une campagne (utilise dans les policies RLS).
create or replace function public.campaign_game_mode(target_campaign_id uuid)
returns text
language sql
stable
security definer
set search_path = public
as $$
  select c.game_mode from public.campaigns c where c.id = target_campaign_id;
$$;

grant execute on function public.campaign_game_mode(uuid) to authenticated;

-- 5. Tables Manawar.

-- Etat de campagne Manawar. Le tour final est secret : aucune policy de
-- lecture n'est creee, seules les fonctions SECURITY DEFINER y accedent.
create table if not exists public.mw_campaigns (
  campaign_id uuid primary key references public.campaigns(id) on delete cascade,
  final_turn int check (final_turn is null or final_turn between 10 and 30),
  options jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- Etat prive du joueur Manawar (voeu de tour final, savoirs, points).
create table if not exists public.mw_players (
  campaign_player_id uuid primary key references public.campaign_players(id) on delete cascade,
  campaign_id uuid not null references public.campaigns(id) on delete cascade,
  final_turn_wish int not null default 20 check (final_turn_wish between 10 and 30),
  marche int not null default 3 check (marche between 3 and 7),
  art_de_la_guerre int not null default 1 check (art_de_la_guerre between 1 and 14),
  fortification int not null default 1 check (fortification between 1 and 12),
  vigies int not null default 0 check (vigies between 0 and 3),
  charrois int not null default 1 check (charrois >= 1),
  renseignement int not null default 0 check (renseignement >= 0),
  points int not null default 0,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- Etat d'une province Manawar (extension 1:1 d'un territoire non-faille).
create table if not exists public.mw_provinces (
  id uuid primary key default gen_random_uuid(),
  campaign_id uuid not null references public.campaigns(id) on delete cascade,
  territory_id uuid not null unique references public.territories(id) on delete cascade,
  gisement int not null default 0 check (gisement between 0 and 10),
  ressources int not null default 0 check (ressources >= 0),
  habitants int not null default 0 check (habitants >= 0),
  habitants_max int not null default 0 check (habitants_max >= 0),
  fideles int not null default 0 check (fideles >= 0),
  fideles_owner_campaign_player_id uuid references public.campaign_players(id) on delete set null,
  morts_vivants int not null default 0 check (morts_vivants >= 0),
  ateliers int not null default 0 check (ateliers >= 0),
  garnisons int not null default 0 check (garnisons >= 0),
  milices int not null default 0 check (milices >= 0),
  possession_tours int not null default 0 check (possession_tours >= 0),
  exploration_count int not null default 0 check (exploration_count between 0 and 8),
  growth_bonus numeric not null default 0,
  pillage_recovery int not null default 0 check (pillage_recovery >= 0),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- Bannieres (indestructibles, proprietaire null = les Sans-Banniere).
create table if not exists public.mw_banners (
  id uuid primary key default gen_random_uuid(),
  campaign_id uuid not null references public.campaigns(id) on delete cascade,
  banner_number int not null check (banner_number > 0),
  territory_id uuid not null references public.territories(id) on delete cascade,
  owner_campaign_player_id uuid references public.campaign_players(id) on delete set null,
  soldats int not null default 0 check (soldats >= 0),
  caravanes int not null default 0 check (caravanes >= 0),
  at_peace boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (campaign_id, banner_number)
);

-- Reliques (posees sur une province ou portees par une banniere).
-- FK en cascade : une relique ne survit pas a son emplacement, sans quoi la
-- contrainte "toujours quelque part" bloquerait les suppressions en cascade.
create table if not exists public.mw_relics (
  id uuid primary key default gen_random_uuid(),
  campaign_id uuid not null references public.campaigns(id) on delete cascade,
  relic_number int not null check (relic_number > 0),
  name text not null check (length(trim(name)) > 0),
  base_name text,
  adjective text,
  special_type text check (
    special_type is null
    or special_type in ('grimoire', 'diamant', 'gemme', 'innommable')
  ),
  territory_id uuid references public.territories(id) on delete cascade,
  banner_id uuid references public.mw_banners(id) on delete cascade,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (campaign_id, relic_number),
  check (territory_id is not null or banner_id is not null)
);

-- Brouillard de guerre : ce que chaque joueur sait de chaque province.
-- Le snapshot est fige au moment de la derniere observation ; c'est la seule
-- source de lecture de la carte pour un joueur Manawar.
create table if not exists public.mw_knowledge (
  id uuid primary key default gen_random_uuid(),
  campaign_id uuid not null references public.campaigns(id) on delete cascade,
  campaign_player_id uuid not null references public.campaign_players(id) on delete cascade,
  territory_id uuid not null references public.territories(id) on delete cascade,
  territory_code text not null,
  last_seen_turn int not null default 0 check (last_seen_turn >= 0),
  snapshot jsonb not null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (campaign_player_id, territory_id)
);

create index if not exists mw_players_campaign_idx on public.mw_players(campaign_id);
create index if not exists mw_provinces_campaign_idx on public.mw_provinces(campaign_id);
create index if not exists mw_banners_campaign_idx on public.mw_banners(campaign_id);
create index if not exists mw_banners_territory_idx on public.mw_banners(territory_id);
create index if not exists mw_relics_campaign_idx on public.mw_relics(campaign_id);
create index if not exists mw_relics_territory_idx on public.mw_relics(territory_id);
create index if not exists mw_knowledge_campaign_idx on public.mw_knowledge(campaign_id);
create index if not exists mw_knowledge_player_idx on public.mw_knowledge(campaign_player_id);

drop trigger if exists mw_campaigns_set_updated_at on public.mw_campaigns;
create trigger mw_campaigns_set_updated_at before update on public.mw_campaigns
for each row execute function public.set_updated_at();

drop trigger if exists mw_players_set_updated_at on public.mw_players;
create trigger mw_players_set_updated_at before update on public.mw_players
for each row execute function public.set_updated_at();

drop trigger if exists mw_provinces_set_updated_at on public.mw_provinces;
create trigger mw_provinces_set_updated_at before update on public.mw_provinces
for each row execute function public.set_updated_at();

drop trigger if exists mw_banners_set_updated_at on public.mw_banners;
create trigger mw_banners_set_updated_at before update on public.mw_banners
for each row execute function public.set_updated_at();

drop trigger if exists mw_relics_set_updated_at on public.mw_relics;
create trigger mw_relics_set_updated_at before update on public.mw_relics
for each row execute function public.set_updated_at();

drop trigger if exists mw_knowledge_set_updated_at on public.mw_knowledge;
create trigger mw_knowledge_set_updated_at before update on public.mw_knowledge
for each row execute function public.set_updated_at();

-- 6. RLS.

alter table public.mw_campaigns enable row level security;
alter table public.mw_players enable row level security;
alter table public.mw_provinces enable row level security;
alter table public.mw_banners enable row level security;
alter table public.mw_relics enable row level security;
alter table public.mw_knowledge enable row level security;

-- mw_players : chaque joueur gere sa propre ligne (voeu secret inclus).
drop policy if exists "Players read own manawar state" on public.mw_players;
create policy "Players read own manawar state"
on public.mw_players for select
to authenticated
using (public.owns_campaign_player(campaign_player_id));

drop policy if exists "Players insert own manawar state" on public.mw_players;
create policy "Players insert own manawar state"
on public.mw_players for insert
to authenticated
with check (
  public.owns_campaign_player(campaign_player_id)
  and public.is_campaign_member(campaign_id)
);

drop policy if exists "Players update own manawar state" on public.mw_players;
create policy "Players update own manawar state"
on public.mw_players for update
to authenticated
using (public.owns_campaign_player(campaign_player_id))
with check (public.owns_campaign_player(campaign_player_id));

-- mw_provinces / mw_banners / mw_relics : reservees au maitre (generation de
-- la carte au lancement). Les joueurs lisent la carte via mw_knowledge.
drop policy if exists "Masters manage manawar provinces" on public.mw_provinces;
create policy "Masters manage manawar provinces"
on public.mw_provinces for all
to authenticated
using (public.is_campaign_master(campaign_id))
with check (public.is_campaign_master(campaign_id));

drop policy if exists "Masters manage manawar banners" on public.mw_banners;
create policy "Masters manage manawar banners"
on public.mw_banners for all
to authenticated
using (public.is_campaign_master(campaign_id))
with check (public.is_campaign_master(campaign_id));

drop policy if exists "Masters manage manawar relics" on public.mw_relics;
create policy "Masters manage manawar relics"
on public.mw_relics for all
to authenticated
using (public.is_campaign_master(campaign_id))
with check (public.is_campaign_master(campaign_id));

-- mw_knowledge : chaque joueur lit uniquement ses propres connaissances.
-- Les ecritures passent par les fonctions SECURITY DEFINER.
drop policy if exists "Players read own knowledge" on public.mw_knowledge;
create policy "Players read own knowledge"
on public.mw_knowledge for select
to authenticated
using (public.owns_campaign_player(campaign_player_id));

-- Brouillard de guerre : dans une campagne Manawar, les territoires et les
-- adjacences bruts ne sont plus lisibles par les joueurs (seul le maitre les
-- lit, pour generer la carte au lancement). Les joueurs passent par
-- mw_knowledge.
drop policy if exists "Territories readable by campaign members" on public.territories;
create policy "Territories readable by campaign members"
on public.territories for select
to authenticated
using (
  public.is_campaign_member(campaign_id)
  and (
    public.campaign_game_mode(campaign_id) <> 'manawar'
    or public.is_campaign_master(campaign_id)
  )
);

drop policy if exists "Adjacencies readable by campaign members" on public.territory_adjacencies;
create policy "Adjacencies readable by campaign members"
on public.territory_adjacencies for select
to authenticated
using (
  public.is_campaign_member(campaign_id)
  and (
    public.campaign_game_mode(campaign_id) <> 'manawar'
    or public.is_campaign_master(campaign_id)
  )
);

-- 7. Demande d'adhesion : la faction et la capitale ne concernent que le mode
-- Warhammer. En mode Manawar, la classe et la dynastie se choisissent au lobby.
create or replace function public.request_join_campaign(
  target_invite_code text,
  submitted_display_name text,
  submitted_aos_faction text,
  submitted_color text,
  submitted_starting_capital_code text
)
returns table (success boolean, error text, campaign_id uuid)
language plpgsql volatile security definer set search_path = public
as $$
declare
  v_code text := public.normalize_invite_code(target_invite_code);
  v_name text := regexp_replace(trim(coalesce(submitted_display_name, '')), '[[:space:]]+', ' ', 'g');
  v_faction text := regexp_replace(trim(coalesce(submitted_aos_faction, '')), '[[:space:]]+', ' ', 'g');
  v_color text := trim(coalesce(submitted_color, ''));
  v_color_key text := lower(trim(coalesce(submitted_color, '')));
  v_capital text := upper(trim(coalesce(submitted_starting_capital_code, '')));
  v_campaign public.campaigns%rowtype;
  v_existing public.campaign_players%rowtype;
  v_reserved_count int := 0;
  v_is_manawar boolean := false;
begin
  if auth.uid() is null then return query select false, 'Connexion requise.', null::uuid; return; end if;
  if v_code = '' then return query select false, 'Le code invitation est obligatoire.', null::uuid; return; end if;
  if v_name = '' then return query select false, 'Le pseudo est obligatoire.', null::uuid; return; end if;
  if v_color = '' then return query select false, 'Choisis une couleur.', null::uuid; return; end if;
  if v_color_key not in ('#b84b35','#2f6f9f','#3f7d4b','#7251a5','#a77b24','#302720') then
    return query select false, 'Cette couleur n''est pas disponible.', null::uuid;
    return;
  end if;

  select * into v_campaign from public.campaigns c where c.invite_code = v_code for update;
  if not found then return query select false, 'Aucune campagne ne correspond à ce code.', null::uuid; return; end if;
  if v_campaign.status <> 'lobby' then return query select false, 'Cette campagne n''est plus en lobby.', null::uuid; return; end if;

  v_is_manawar := v_campaign.game_mode = 'manawar';

  if not v_is_manawar then
    if v_faction = '' then return query select false, 'La faction est obligatoire.', null::uuid; return; end if;
    if v_capital = '' then return query select false, 'Choisis une capitale.', null::uuid; return; end if;
  end if;

  select * into v_existing
  from public.campaign_players cp
  where cp.campaign_id = v_campaign.id and cp.user_id = auth.uid()
  limit 1;
  if found then
    if v_existing.status in ('pending', 'active') then
      return query select true, null::text, v_campaign.id;
      return;
    end if;
    return query select false, 'Tu as déjà une entrée dans cette campagne.', null::uuid;
    return;
  end if;

  select count(*) into v_reserved_count
  from public.campaign_players cp
  where cp.campaign_id = v_campaign.id and cp.status in ('pending', 'active');
  if v_reserved_count >= v_campaign.player_count then
    return query select false, 'Cette campagne est pleine ou toutes les places sont demandées.', null::uuid;
    return;
  end if;
  if not v_is_manawar then
    if not (v_capital = any(public.campaign_capital_slots(v_campaign.player_count))) then
      return query select false, 'Cette capitale n''est pas autorisée pour cette carte.', null::uuid;
      return;
    end if;
    if exists (select 1 from public.campaign_players cp where cp.campaign_id = v_campaign.id and cp.status in ('pending', 'active') and upper(cp.starting_capital_code) = v_capital) then
      return query select false, 'Cette capitale est déjà prise.', null::uuid;
      return;
    end if;
  end if;
  if exists (select 1 from public.campaign_players cp where cp.campaign_id = v_campaign.id and cp.status in ('pending', 'active') and lower(cp.color) = v_color_key) then
    return query select false, 'Cette couleur est déjà prise.', null::uuid;
    return;
  end if;

  insert into public.campaign_players (campaign_id, user_id, display_name, aos_faction, color, role, status, starting_capital_code, glory, is_ready)
  values (
    v_campaign.id,
    auth.uid(),
    v_name,
    case when v_is_manawar then null else v_faction end,
    v_color,
    'player',
    'pending',
    case when v_is_manawar then null else v_capital end,
    0,
    false
  );
  insert into public.campaign_logs (campaign_id, type, title, description, created_by_user_id)
  values (v_campaign.id, 'player_joined', 'Demande envoyée', v_name || ' a demandé à rejoindre la campagne.', auth.uid());
  return query select true, null::text, v_campaign.id;
end;
$$;

grant execute on function public.request_join_campaign(text, text, text, text, text) to authenticated;

-- Le detail d'invitation expose le mode de jeu pour adapter le formulaire.
create or replace function public.get_join_campaign_details(target_invite_code text)
returns table (success boolean, error text, campaign jsonb, players jsonb)
language plpgsql stable security definer set search_path = public
as $$
declare
  v_invite_code text;
  v_campaign public.campaigns%rowtype;
  v_players jsonb := '[]'::jsonb;
begin
  if auth.uid() is null then
    return query select false, 'Connexion requise.', null::jsonb, '[]'::jsonb;
    return;
  end if;
  v_invite_code := public.normalize_invite_code(target_invite_code);
  if v_invite_code = '' then
    return query select false, 'Saisis un code invitation.', null::jsonb, '[]'::jsonb;
    return;
  end if;

  select * into v_campaign
  from public.campaigns c
  where c.invite_code = v_invite_code;
  if not found then
    return query select false, 'Aucune campagne ne correspond à ce code.', null::jsonb, '[]'::jsonb;
    return;
  end if;
  if v_campaign.status <> 'lobby' and not public.is_campaign_member(v_campaign.id) then
    return query select false, 'Cette campagne n''est plus en lobby.', null::jsonb, '[]'::jsonb;
    return;
  end if;

  select coalesce(jsonb_agg(jsonb_build_object(
    'id', cp.id,
    'display_name', cp.display_name,
    'aos_faction', cp.aos_faction,
    'color', cp.color,
    'status', cp.status,
    'starting_capital_code', cp.starting_capital_code,
    'is_current_user', cp.user_id = auth.uid()
  ) order by cp.created_at), '[]'::jsonb)
  into v_players
  from public.campaign_players cp
  where cp.campaign_id = v_campaign.id
    and cp.status in ('pending', 'active');

  return query select true, null::text, jsonb_build_object(
    'id', v_campaign.id,
    'name', v_campaign.name,
    'invite_code', v_campaign.invite_code,
    'status', v_campaign.status,
    'current_phase', v_campaign.current_phase,
    'season_number', v_campaign.season_number,
    'current_turn_number', v_campaign.current_turn_number,
    'player_count', v_campaign.player_count,
    'map_width', v_campaign.map_width,
    'map_height', v_campaign.map_height,
    'map_template', v_campaign.map_template,
    'game_mode', v_campaign.game_mode,
    'created_at', v_campaign.created_at,
    'updated_at', v_campaign.updated_at
  ), v_players;
end;
$$;

-- 8. Finalisation du lancement Manawar : calcule le tour final secret et
-- seme le brouillard de guerre initial (chaque joueur observe sa cite franche).
create or replace function public.mw_finalize_launch(target_campaign_id uuid)
returns table (success boolean, error text)
language plpgsql volatile security definer set search_path = public
as $$
declare
  v_campaign public.campaigns%rowtype;
  v_final_turn int;
  v_turn_number int;
  v_player record;
  v_territory public.territories%rowtype;
  v_province public.mw_provinces%rowtype;
  v_connections jsonb;
  v_banners jsonb;
  v_relics jsonb;
  v_snapshot jsonb;
begin
  if auth.uid() is null then
    return query select false, 'Connexion requise.';
    return;
  end if;

  if not public.is_campaign_master(target_campaign_id) then
    return query select false, 'Seul le maître de campagne peut finaliser le lancement.';
    return;
  end if;

  select * into v_campaign from public.campaigns c where c.id = target_campaign_id for update;
  if not found then
    return query select false, 'Campagne introuvable.';
    return;
  end if;

  if v_campaign.game_mode <> 'manawar' then
    return query select false, 'Cette campagne n''est pas une campagne Manawar.';
    return;
  end if;

  v_turn_number := greatest(v_campaign.current_turn_number, 1);

  -- Les joueurs sans ligne mw_players recoivent les valeurs par defaut
  -- (voeu de tour final 20, savoirs initiaux).
  insert into public.mw_players (campaign_player_id, campaign_id)
  select cp.id, cp.campaign_id
  from public.campaign_players cp
  where cp.campaign_id = target_campaign_id
    and cp.status = 'active'
  on conflict (campaign_player_id) do nothing;

  select round(avg(mp.final_turn_wish))::int into v_final_turn
  from public.mw_players mp
  join public.campaign_players cp on cp.id = mp.campaign_player_id
  where mp.campaign_id = target_campaign_id
    and cp.status = 'active';

  v_final_turn := least(greatest(coalesce(v_final_turn, 20), 10), 30);

  insert into public.mw_campaigns (campaign_id, final_turn)
  values (target_campaign_id, v_final_turn)
  on conflict (campaign_id) do update
    set final_turn = coalesce(public.mw_campaigns.final_turn, excluded.final_turn);

  -- Connaissance initiale : chaque joueur actif observe sa cite franche.
  for v_player in
    select cp.*
    from public.campaign_players cp
    where cp.campaign_id = target_campaign_id
      and cp.status = 'active'
  loop
    if v_player.starting_capital_code is null then
      return query select false, 'Un joueur actif n''a pas de cité franche attribuée.';
      return;
    end if;

    select t.* into v_territory
    from public.territories t
    where t.campaign_id = target_campaign_id
      and t.code = v_player.starting_capital_code;
    if not found then
      return query select false, 'La cité franche d''un joueur est introuvable sur la carte.';
      return;
    end if;

    select p.* into v_province
    from public.mw_provinces p
    where p.territory_id = v_territory.id;
    if not found then
      return query select false, 'L''état de la cité franche d''un joueur est introuvable.';
      return;
    end if;

    select coalesce(jsonb_agg(a.adjacent_territory_code order by a.adjacent_territory_code), '[]'::jsonb)
    into v_connections
    from public.territory_adjacencies a
    where a.campaign_id = target_campaign_id
      and a.territory_code = v_territory.code;

    select coalesce(jsonb_agg(jsonb_build_object(
      'number', b.banner_number,
      'ownerPlayerId', b.owner_campaign_player_id,
      'soldats', b.soldats,
      'caravanes', b.caravanes
    ) order by b.banner_number), '[]'::jsonb)
    into v_banners
    from public.mw_banners b
    where b.territory_id = v_territory.id;

    select coalesce(jsonb_agg(jsonb_build_object(
      'number', r.relic_number,
      'name', r.name
    ) order by r.relic_number), '[]'::jsonb)
    into v_relics
    from public.mw_relics r
    where r.territory_id = v_territory.id;

    v_snapshot := jsonb_build_object(
      'code', v_territory.code,
      'name', v_territory.name,
      'type', v_territory.type,
      'positionX', v_territory.position_x,
      'positionY', v_territory.position_y,
      'ownerPlayerId', v_territory.owner_campaign_player_id,
      'possessionTours', v_province.possession_tours,
      'gisement', v_province.gisement,
      'ressources', v_province.ressources,
      'habitants', v_province.habitants,
      'habitantsMax', v_province.habitants_max,
      'fideles', v_province.fideles,
      'mortsVivants', v_province.morts_vivants,
      'ateliers', v_province.ateliers,
      'garnisons', v_province.garnisons,
      'milices', v_province.milices,
      'explorationCount', v_province.exploration_count,
      'connections', v_connections,
      'banners', v_banners,
      'relics', v_relics
    );

    insert into public.mw_knowledge (
      campaign_id,
      campaign_player_id,
      territory_id,
      territory_code,
      last_seen_turn,
      snapshot
    )
    values (
      target_campaign_id,
      v_player.id,
      v_territory.id,
      v_territory.code,
      v_turn_number,
      v_snapshot
    )
    on conflict (campaign_player_id, territory_id) do update
      set snapshot = excluded.snapshot,
          last_seen_turn = excluded.last_seen_turn;
  end loop;

  return query select true, null::text;
end;
$$;

grant execute on function public.mw_finalize_launch(uuid) to authenticated;
