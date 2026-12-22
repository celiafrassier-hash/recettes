-- Page Paramètres : profil, régime et goûts, signalements, suppression du compte.
-- À coller une fois dans Supabase : SQL Editor > New query > Run. Peut être collé deux fois sans risque.

alter table membre add column if not exists couleur text;

-- Régime, aliments évités, nombre de personnes : chacune ne voit que les siens.
create table if not exists reglage (
  membre uuid primary key references membre on delete cascade default moi(),
  valeur jsonb not null default '{}' check (length(valeur::text) < 20000)
);
alter table reglage enable row level security;
grant select, insert, update on reglage to authenticated;
drop policy if exists "mes reglages" on reglage;
create policy "mes reglages" on reglage for all to authenticated using (membre = moi()) with check (membre = moi());

-- « Signaler un problème » : on écrit, personne ne relit par l'appli (à lire dans Supabase > Table Editor).
create table if not exists signalement (
  id uuid primary key default gen_random_uuid(),
  membre uuid references membre on delete set null default moi(),
  texte text not null check (char_length(texte) between 1 and 2000),
  appareil text check (char_length(appareil) <= 400),
  cree_le timestamptz not null default now()
);
alter table signalement enable row level security;
grant insert on signalement to authenticated;
drop policy if exists "membres signalent" on signalement;
create policy "membres signalent" on signalement for insert to authenticated with check (moi() is not null and membre = moi());

-- Chacune change son prénom et sa couleur, jamais son adresse ni la ligne d'une autre.
create or replace function mon_profil(p_prenom text, p_couleur text) returns void
language plpgsql security definer set search_path = public as $$
begin
  if char_length(trim(p_prenom)) not between 1 and 30 or p_couleur !~ '^#[0-9a-f]{6}$' then raise exception 'profil refusé'; end if;
  update membre set prenom = trim(p_prenom), initiale = upper(left(trim(p_prenom), 1)), couleur = p_couleur where id = moi();
end $$;

-- Efface le compte : menu, courses, réglages, statuts. Les recettes restent dans le carnet commun, sans prénom.
create or replace function supprimer_mon_compte() returns void
language plpgsql security definer set search_path = public as $$
begin
  if moi() is null then raise exception 'pas membre'; end if;
  delete from membre where id = moi();
  delete from auth.users where id = auth.uid();
end $$;

revoke execute on function mon_profil(text, text), supprimer_mon_compte() from public, anon;
grant execute on function mon_profil(text, text), supprimer_mon_compte() to authenticated;
