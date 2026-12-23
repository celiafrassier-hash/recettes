-- Tickets de caisse : photo, magasin, total. Chacune ne voit que les siens.
-- À coller une fois dans Supabase : SQL Editor > New query > Run. Peut être collé deux fois sans risque.

create table if not exists ticket (
  id uuid primary key default gen_random_uuid(),
  proprietaire uuid not null references membre on delete cascade default moi(),
  magasin text not null check (char_length(trim(magasin)) between 1 and 40),
  total numeric(7, 2) not null check (total > 0),
  jour date not null,
  photo text not null,
  cree_le timestamptz not null default now()
);
alter table ticket enable row level security;
grant select, insert, delete on ticket to authenticated;
drop policy if exists "mes tickets" on ticket;
create policy "mes tickets" on ticket for all to authenticated using (proprietaire = moi()) with check (proprietaire = moi());

-- Dossier privé : une photo ne s'ouvre qu'avec un lien de quelques minutes, demandé par sa propriétaire.
-- Chaque photo est rangée dans un sous-dossier au nom de l'identifiant du membre.
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('tickets', 'tickets', false, 2000000, array['image/jpeg'])
on conflict (id) do nothing;

drop policy if exists "je vois mes tickets" on storage.objects;
create policy "je vois mes tickets" on storage.objects for select to authenticated
  using (bucket_id = 'tickets' and (storage.foldername(name))[1] = public.moi()::text);
drop policy if exists "j'envoie mes tickets" on storage.objects;
create policy "j'envoie mes tickets" on storage.objects for insert to authenticated
  with check (bucket_id = 'tickets' and (storage.foldername(name))[1] = public.moi()::text);
drop policy if exists "j'efface mes tickets" on storage.objects;
create policy "j'efface mes tickets" on storage.objects for delete to authenticated
  using (bucket_id = 'tickets' and (storage.foldername(name))[1] = public.moi()::text);
