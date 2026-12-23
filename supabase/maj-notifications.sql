-- Notifications « Popote a changé ».
-- À coller une fois dans Supabase : SQL Editor > New query > Run. Peut être collé deux fois sans risque.

-- Qui a le droit de prévenir tout le monde (bouton dans Paramètres > Notifications).
alter table membre add column if not exists admin boolean not null default false;
update membre set admin = true where prenom ilike 'c_lia';

-- Un téléphone qui a dit oui. Seulement les adresses d'envoi de Google, Apple, Mozilla et Microsoft.
create table if not exists abonnement (
  endpoint text primary key check (char_length(endpoint) < 1000 and endpoint ~ '^https://([a-z0-9-]+\.)+(googleapis\.com|google\.com|apple\.com|mozilla\.com|windows\.com)/'),
  membre uuid not null references membre on delete cascade default moi()
);
alter table abonnement enable row level security;
grant select, insert, update, delete on abonnement to authenticated;
drop policy if exists "mes telephones" on abonnement;
create policy "mes telephones" on abonnement for all to authenticated using (membre = moi()) with check (membre = moi());

-- Clés d'envoi : une seule ligne, lue par la fonction « prevenir », jamais par l'appli.
create table if not exists cle_push (
  seule boolean primary key default true check (seule),
  publique text not null,
  privee jsonb not null
);
alter table cle_push enable row level security;
revoke all on cle_push from anon, authenticated;

grant select on membre to service_role;
grant select, delete on abonnement to service_role;
grant select, insert on cle_push to service_role;

-- Doit afficher « true » en face de Celia.
select prenom, admin from membre order by prenom;
