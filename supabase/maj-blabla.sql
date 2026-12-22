-- Mise à jour du 2026-12-22. À coller une fois dans Supabase : SQL Editor > New query > Run.
-- Lignes effacées à la main dans les étapes : des exemples de blabla, relus à chaque mise à jour pour améliorer le filtre.
create table blabla_appris (
  id uuid primary key default gen_random_uuid(),
  texte text not null check (char_length(texte) between 1 and 500),
  recette uuid references recette (id) on delete set null,
  membre uuid default moi(),
  cree timestamptz not null default now()
);
alter table blabla_appris enable row level security;
grant select, insert on blabla_appris to authenticated;
create policy "membres lisent le blabla" on blabla_appris for select to authenticated using (moi() is not null);
create policy "membres ajoutent du blabla" on blabla_appris for insert to authenticated with check (moi() is not null and membre = moi());
