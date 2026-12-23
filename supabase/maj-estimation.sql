-- Tickets : l'estimation de la liste au moment du ticket, pour régler les prix sur le magasin habituel.
-- Vide = le ticket n'était pas pour toute la liste. À coller une fois dans Supabase : SQL Editor > New query > Run. Peut être collé deux fois sans risque.
alter table ticket add column if not exists estime numeric(7, 2) check (estime > 0);
