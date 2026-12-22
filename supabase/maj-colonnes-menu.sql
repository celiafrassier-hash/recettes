-- Mise à jour du 2026-12-22. À coller une fois dans Supabase : SQL Editor > New query > Run.

-- Menu : d'autres colonnes que midi et soir (petit déj, collation, goûter, apéro, ou un nom à soi). Les repas déjà posés ne changent pas.
alter table case_menu drop constraint if exists case_menu_moment_check;
alter table case_menu add constraint case_menu_moment_check check (char_length(trim(moment)) between 1 and 20);
