-- Mise à jour du 2026-12-22. À coller une fois dans Supabase : SQL Editor > New query > Run.

-- Repas sans recette : « haricots patates » écrit à la main dans le menu.
-- C'est un repas « plaisir » avec un nom ; sans nom, il reste « Plaisir · on improvise ».
alter table case_menu add column if not exists nom text check (nom is null or char_length(trim(nom)) between 1 and 60);
